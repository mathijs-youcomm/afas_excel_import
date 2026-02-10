import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import multer, { FileFilterCallback } from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { Redis } from 'ioredis';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { validateKeywords } from './keywordValidator.js';

// Validate keyword configuration on startup
validateKeywords();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Redis client
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
});

redis.on('connect', () => console.log('✅ Connected to Redis'));
redis.on('error', (err: Error) => console.error('❌ Redis error:', err));

// Middleware
app.use(cors());
app.use(express.json());

// Configure multer for file uploads
const scriptsDir = path.resolve(__dirname, '../scripts');
const uploadsDir = path.join(scriptsDir, 'uploads');

// Ensure uploads directory exists
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  fileFilter: (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.xlsx' || ext === '.xls') {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files (.xlsx, .xls) are allowed'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

interface UploadResponse {
  success: boolean;
  id: string;
  url: string;
  recordCount: number;
}

interface ErrorResponse {
  error: string;
  details?: string;
}

/**
 * POST /api/upload
 * Upload an Excel file, process with Python, store result in Redis
 */
app.post('/api/upload', upload.single('file'), (req: Request, res: Response<UploadResponse | ErrorResponse>) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }

  const inputPath = req.file.path;
  const outputId = uuidv4();
  const outputPath = path.join(uploadsDir, `${outputId}.json`);
  const pythonScript = path.join(scriptsDir, 'ConvertExcelToJsonPayload.py');

  console.log(`📁 Processing file: ${req.file.originalname}`);
  console.log(`   Input: ${inputPath}`);
  console.log(`   Output: ${outputPath}`);

  // Spawn Python process
  const pythonProcess = spawn('python', [
    pythonScript,
    '--input', inputPath,
    '--output', outputPath,
    '--non-interactive'
  ]);

  let stdout = '';
  let stderr = '';

  pythonProcess.stdout.on('data', (data: Buffer) => {
    stdout += data.toString();
    console.log(`[Python] ${data.toString().trim()}`);
  });

  pythonProcess.stderr.on('data', (data: Buffer) => {
    stderr += data.toString();
    console.error(`[Python Error] ${data.toString().trim()}`);
  });

  pythonProcess.on('close', async (code: number | null) => {
    if (code !== 0) {
      console.error(`Python process exited with code ${code}`);
      // Cleanup uploaded file
      fs.unlink(inputPath, () => {});
      res.status(500).json({ 
        error: 'Failed to process Excel file',
        details: stderr || stdout
      });
      return;
    }

    // Read the generated JSON file
    try {
      const jsonContent = fs.readFileSync(outputPath, 'utf-8');
      const payload = JSON.parse(jsonContent) as unknown[];

      // Store in Redis with 24-hour TTL
      await redis.set(
        `payload:${outputId}`,
        JSON.stringify(payload),
        'EX',
        86400 // 24 hours
      );

      console.log(`✅ Stored payload in Redis with ID: ${outputId}`);

      // Cleanup files
      fs.unlink(inputPath, () => {});
      fs.unlink(outputPath, () => {});

      res.json({
        success: true,
        id: outputId,
        url: `/overview/${outputId}`,
        recordCount: payload.length
      });
    } catch (parseError) {
      console.error('Failed to read/parse JSON output:', parseError);
      res.status(500).json({ error: 'Failed to parse generated JSON' });
    }
  });
});

/**
 * POST /api/process-mapping
 * Process mapped Excel data and generate AFAS payloads
 * 
 * TODO: AFAS User Validation (Plaatsing Lookup)
 * Before generating payloads, we need to validate each employee name against AFAS:
 * 1. For each unique employee name in the data:
 *    - Query AFAS "Plaatsing" (Placement) connector to find matches
 *    - If no match found: return error to frontend with unmatched names
 *    - If multiple matches found: return all matches to frontend for user selection
 *    - If exactly one match: use the PcId from that record
 * 2. See: docs/AFAS_USER_LOOKUP.md for detailed implementation spec
 */
app.post('/api/process-mapping', async (req: Request, res: Response) => {
  try {
    const { data, pcidMap: clientPcidMap } = req.body;
    
    if (!data || !Array.isArray(data)) {
      res.status(400).json({ error: 'Invalid data format' });
      return;
    }
    
    // TODO: AFAS User Validation Step
    // 1. Extract unique employee names from data
    // const uniqueNames = [...new Set(data.map(row => row.name).filter(Boolean))];
    // 
    // 2. For each name, query AFAS Plaatsing connector
    // const validationResults = await validateEmployeesInAfas(uniqueNames);
    // 
    // 3. Check for errors or multiple matches
    // if (validationResults.errors.length > 0) {
    //   return res.status(400).json({ 
    //     error: 'user_validation_required',
    //     unmatchedNames: validationResults.errors,
    //     multipleMatches: validationResults.multipleMatches
    //   });
    // }
    // 
    // 4. Use validated PcIds from AFAS response in the generatePayloads function
    // const afasPcidMap = validationResults.resolvedPcIds;
    
    // Dynamic import of payload generator
    const { generatePayloads } = await import('./payloadGenerator.ts');
    
    // For now, afasPcIds is empty - will be populated once AFAS Plaatsing validation is implemented
    // See docs/AFAS_USER_LOOKUP.md for implementation details
    const afasPcIds: Record<string, string> = {};
    
    // Generate payloads - afasPcIds takes priority over clientPcidMap
    const { payloads, pcidMap } = generatePayloads(data, afasPcIds, clientPcidMap || {});
    
    if (payloads.length === 0) {
      res.status(400).json({ error: 'No valid records found in data' });
      return;
    }
    
    // Store in Redis with unique ID
    const outputId = uuidv4();
    await redis.set(
      `payload:${outputId}`,
      JSON.stringify(payloads),
      'EX',
      86400 * 7 // 7 days
    );
    
    // Also save to file system for persistence
    const outputPath = path.join(uploadsDir, `payload_${outputId}.json`);
    fs.writeFileSync(outputPath, JSON.stringify(payloads, null, 2));
    
    console.log(`✅ Generated ${payloads.length} payloads with ID: ${outputId}`);
    
    res.json({
      success: true,
      id: outputId,
      url: `/overview/${outputId}`,
      recordCount: payloads.length,
      pcidMap // Return updated PcId map so client can display
    });
  } catch (error) {
    console.error('Error processing mapping:', error);
    res.status(500).json({ error: 'Failed to process data' });
  }
});

/**
 * GET /api/payloads/:id
 * Retrieve payload from Redis by ID
 */
app.get('/api/payloads/:id', async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    let data = await redis.get(`payload:${id}`);
    
    // Fallback to file if not in Redis
    if (!data) {
      const filePath = path.join(uploadsDir, `payload_${id}.json`);
      if (fs.existsSync(filePath)) {
        data = fs.readFileSync(filePath, 'utf-8');
        // Re-cache in Redis
        await redis.set(`payload:${id}`, data, 'EX', 86400);
      }
    }
    
    if (!data) {
      res.status(404).json({ error: 'Payload not found or expired' });
      return;
    }

    res.json(JSON.parse(data));
  } catch (error) {
    console.error('Error retrieving payload:', error);
    res.status(500).json({ error: 'Failed to retrieve payload' });
  }
});

/**
 * GET /api/health
 * Health check endpoint
 */
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await redis.ping();
    res.json({ status: 'ok', redis: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', redis: 'disconnected' });
  }
});

// Error handling middleware
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: err.message });
    return;
  }
  if (err) {
    res.status(500).json({ error: err.message });
    return;
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
