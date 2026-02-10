/**
 * AFAS Payload Generator
 * Generates AFAS-compatible JSON payloads from mapped Excel data
 * 
 * PcId Resolution Priority:
 * 1. afasPcIds (from AFAS Plaatsing validation - future implementation)
 * 2. existingPcidMap (passed from client/previous runs)
 * 3. JSON config file (temporary fallback)
 * 4. Auto-assigned (development fallback only)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// AFAS Item Codes
const CODES = {
  HOURS: 'F001-01',
  OVERTIME: 'F017-02',
  KM: 'FK12-01',
  DINNER_15: 'FK13-01',
  DINNER_10_50: 'FK13-02'
};

// Dutch day abbreviations to weekday number (ISO: 1=Monday, 7=Sunday)
const DUTCH_DAYS: Record<string, number> = {
  'ma': 1, 'di': 2, 'wo': 3, 'do': 4, 'vr': 5, 'za': 6, 'zo': 7,
  'maa': 1, 'din': 2, 'woe': 3, 'don': 4, 'vri': 5, 'zat': 6, 'zon': 7
};

interface MappedRow {
  project: string | null;
  name: string | null;
  date: string | null;
  hours: string | null;
  overtime: string | null;
  km: string | null;
  dinner: string | null;
}

interface AfasPayload {
  PtRealization: {
    Element: {
      Fields: {
        CreateDeclarations: boolean;
        DaTi: string;
        VaIt: string;
        ItCd: string;
        Qu: string;
        PcId: string;
        Pay: boolean;
        Purc: boolean;
        RfCs: string;
      };
    };
  };
}

/**
 * Load PcId mapping from config file
 * This is a TEMPORARY fallback - in production, PcIds should come from AFAS validation
 */
function loadPcIdMappingFromFile(): Record<string, string> {
  const configPath = path.resolve(__dirname, '../scripts/name_to_pcid.json');
  try {
    if (fs.existsSync(configPath)) {
      const content = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.warn('Could not load PcId mapping from file:', err);
  }
  return {};
}

/**
 * Get PcId for an employee name
 * Priority: afasPcIds > pcidMap > autoAssigned
 */
function getPcId(
  name: string,
  afasPcIds: Record<string, string>,
  pcidMap: Record<string, string>,
  autoAssigned: Map<string, string>
): string {
  const cleanName = name.trim();
  
  // 1. Check AFAS-validated PcIds first (from Plaatsing API)
  if (afasPcIds[cleanName]) {
    return afasPcIds[cleanName];
  }
  
  // 2. Check explicit mapping (from client or config)
  if (pcidMap[cleanName]) {
    return pcidMap[cleanName];
  }
  
  // 3. Check auto-assigned (from this run)
  if (autoAssigned.has(cleanName)) {
    return autoAssigned.get(cleanName)!;
  }
  
  // 4. Auto-assign next available ID (development fallback)
  console.warn(`⚠️ No AFAS PcId for "${cleanName}" - auto-assigning (temporary)`);
  const existingIds = new Set([
    ...Object.values(afasPcIds),
    ...Object.values(pcidMap),
    ...Array.from(autoAssigned.values())
  ]);
  
  let nextId = 1;
  while (existingIds.has(String(nextId))) {
    nextId++;
  }
  
  autoAssigned.set(cleanName, String(nextId));
  return String(nextId);
}

/**
 * Create an AFAS payload element
 */
function createAfasElement(
  date: string,
  itemCode: string,
  quantity: number,
  pcid: string,
  project: string,
  vaIt: string = '1'
): AfasPayload {
  return {
    PtRealization: {
      Element: {
        Fields: {
          CreateDeclarations: true,
          DaTi: date,
          VaIt: vaIt,
          ItCd: itemCode,
          Qu: String(Math.round(quantity * 100) / 100),
          PcId: pcid,
          Pay: true,
          Purc: false,
          RfCs: project
        }
      }
    }
  };
}

/**
 * Get the date of a specific day in a given ISO week
 * 
 * ISO 8601 week numbering:
 * - Week 1 is the week containing January 4th
 * - Weeks start on Monday
 * - This logic works for ALL years, past and future
 */
function getDateFromWeekDay(year: number, week: number, dayOfWeek: number): string {
  // January 4th is always in ISO week 1
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dayOfJan4 = jan4.getUTCDay() || 7; // Convert Sunday (0) to 7 for ISO
  
  // Find the Monday of week 1
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - dayOfJan4 + 1);
  
  // Calculate the target date
  // Week 1 + (week-1) weeks + (dayOfWeek-1) days
  const targetDate = new Date(week1Monday);
  targetDate.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7 + (dayOfWeek - 1));
  
  return targetDate.toISOString().split('T')[0];
}

/**
 * Infer the year for a given week number based on current date
 * Handles edge cases like week 52/53 in early January or week 1 in late December
 */
function inferYearForWeek(week: number, referenceDate: Date = new Date()): number {
  const currentMonth = referenceDate.getMonth(); // 0-indexed
  const currentYear = referenceDate.getFullYear();
  
  // If it's January and we're looking at week 52 or 53, it's probably last year
  if (currentMonth === 0 && week >= 52) {
    return currentYear - 1;
  }
  
  // If it's December and we're looking at week 1, it's probably next year
  if (currentMonth === 11 && week === 1) {
    return currentYear + 1;
  }
  
  return currentYear;
}

/**
 * Parse date string to YYYY-MM-DD format
 * Supports: YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, "Week XX Day" format
 * 
 * The "Week XX Day" format intelligently infers the year based on context
 */
function parseDate(dateStr: string | null, referenceDate: Date = new Date()): string | null {
  if (!dateStr) return null;
  
  const trimmed = dateStr.trim();
  
  // Already in correct format YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  
  // DD-MM-YYYY or DD/MM/YYYY format (common in Netherlands)
  const ddmmyyyy = trimmed.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
  if (ddmmyyyy) {
    const [, day, month, year] = ddmmyyyy;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  
  // "Week XX Day" format (e.g., "Week 05 Ma", "Week 52 Vr")
  const weekDayMatch = trimmed.toLowerCase().match(/week\s*(\d{1,2})\s*([a-z]+)/i);
  if (weekDayMatch) {
    const [, weekStr, dayAbbrev] = weekDayMatch;
    const week = parseInt(weekStr, 10);
    const dayOfWeek = DUTCH_DAYS[dayAbbrev.toLowerCase()];
    
    if (dayOfWeek !== undefined && week >= 1 && week <= 53) {
      const year = inferYearForWeek(week, referenceDate);
      return getDateFromWeekDay(year, week, dayOfWeek);
    }
  }
  
  // Try JavaScript's native Date parsing as last resort
  const date = new Date(trimmed);
  if (!isNaN(date.getTime())) {
    return date.toISOString().split('T')[0];
  }
  
  return null;
}

/**
 * Parse a numeric value from a string (handles currency, whitespace, etc.)
 */
function parseNumericValue(value: string | null): number {
  if (!value) return 0;
  
  // Remove currency symbols, whitespace, and handle European decimal comma
  let cleaned = value
    .replace(/[€$£]/g, '')  // Remove currency symbols
    .replace(/\s/g, '')     // Remove whitespace
    .replace(/-\s*$/g, '0') // Replace trailing dash (meaning zero) with 0
    .replace(/,/g, '.');     // Convert comma to period for decimals
  
  // Handle "1.234,56" European format if point appears before comma
  if (cleaned.includes('.') && cleaned.lastIndexOf('.') < cleaned.lastIndexOf(',')) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  }
  
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

/**
 * Generate AFAS payloads from mapped data
 * 
 * @param data - Mapped rows from Excel
 * @param afasPcIds - PcIds from AFAS Plaatsing validation (preferred source)
 * @param existingPcidMap - Additional PcId mappings (fallback)
 */
export function generatePayloads(
  data: MappedRow[],
  afasPcIds: Record<string, string> = {},
  existingPcidMap: Record<string, string> = {}
): { payloads: AfasPayload[]; pcidMap: Record<string, string> } {
  // Merge fallback mappings - AFAS PcIds take priority
  const filePcidMap = loadPcIdMappingFromFile();
  const pcidMap = { ...filePcidMap, ...existingPcidMap };
  
  const autoAssigned = new Map<string, string>();
  const payloads: AfasPayload[] = [];
  const seenKeys = new Set<string>();
  
  for (const row of data) {
    const { project, name, date, hours, overtime, km, dinner } = row;
    
    // Skip rows without required fields
    if (!project || !name || !date) {
      continue;
    }
    
    const parsedDate = parseDate(date);
    if (!parsedDate) {
      console.warn(`Skipping row with invalid date: ${date}`);
      continue;
    }
    
    const pcid = getPcId(name, afasPcIds, pcidMap, autoAssigned);
    
    // Parse numeric values
    const hoursValue = parseNumericValue(hours);
    const overtimeValue = parseNumericValue(overtime);
    const kmValue = parseNumericValue(km);
    const dinnerValue = parseNumericValue(dinner);
    
    // Process each field type
    const fieldsToProcess: { value: number; code: string; vaIt: string }[] = [
      { value: hoursValue, code: CODES.HOURS, vaIt: '1' },
      { value: overtimeValue, code: CODES.OVERTIME, vaIt: '1' },
      { value: kmValue, code: CODES.KM, vaIt: '6' },
    ];
    
    for (const { value, code, vaIt } of fieldsToProcess) {
      if (value <= 0) continue;
      
      // Check for duplicates
      const fingerprint = `${parsedDate}-${pcid}-${project}-${code}`;
      if (seenKeys.has(fingerprint)) {
        continue;
      }
      seenKeys.add(fingerprint);
      
      payloads.push(createAfasElement(parsedDate, code, value, pcid, project, vaIt));
    }
    
    // Special handling for dinner - determine code by value
    if (dinnerValue > 0) {
      let dinnerCode: string | null = null;
      if (Math.abs(dinnerValue - 15) < 0.01) {
        dinnerCode = CODES.DINNER_15;
      } else if (Math.abs(dinnerValue - 10.5) < 0.01) {
        dinnerCode = CODES.DINNER_10_50;
      }
      
      if (dinnerCode) {
        const fingerprint = `${parsedDate}-${pcid}-${project}-${dinnerCode}`;
        if (!seenKeys.has(fingerprint)) {
          seenKeys.add(fingerprint);
          payloads.push(createAfasElement(parsedDate, dinnerCode, 1, pcid, project, '6'));
        }
      }
    }
  }
  
  // Merge all PcId sources for return
  const finalPcidMap = { ...pcidMap, ...afasPcIds };
  Array.from(autoAssigned.entries()).forEach(([name, id]) => {
    finalPcidMap[name] = id;
  });
  
  console.log(`Generated ${payloads.length} payloads from ${data.length} rows`);
  if (Object.keys(afasPcIds).length > 0) {
    console.log(`Using ${Object.keys(afasPcIds).length} AFAS-validated PcIds`);
  }
  
  return { payloads, pcidMap: finalPcidMap };
}
