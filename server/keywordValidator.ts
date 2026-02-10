/**
 * Validate that no keywords are duplicated across different field definitions
 * This should be run at server startup to catch configuration errors
 * 
 * NOTE: This imports REQUIRED_FIELDS from the frontend types file.
 * The keywords are defined in one place only: src/types/mapping.ts
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read and parse the mapping.ts file to extract REQUIRED_FIELDS
// We need to do this at runtime since we can't import TypeScript files directly
function loadRequiredFields(): { key: string; keywords: string[] }[] {
  const mappingPath = path.resolve(__dirname, '../src/types/mapping.ts');
  
  try {
    const content = fs.readFileSync(mappingPath, 'utf-8');
    
    // Extract the REQUIRED_FIELDS array using regex
    const match = content.match(/export const REQUIRED_FIELDS[^=]*=\s*\[([\s\S]*?)\];/);
    if (!match) {
      console.error('Could not find REQUIRED_FIELDS in mapping.ts');
      return [];
    }
    
    const arrayContent = match[1];
    const fields: { key: string; keywords: string[] }[] = [];
    
    // Parse each field object
    const fieldMatches = Array.from(arrayContent.matchAll(/\{\s*key:\s*['"](\w+)['"]\s*,[\s\S]*?keywords:\s*\[([\s\S]*?)\]/g));
    
    for (const fieldMatch of fieldMatches) {
      const key = fieldMatch[1];
      const keywordsStr = fieldMatch[2];
      
      // Extract keywords array
      const keywords: string[] = [];
      const kwMatches = Array.from(keywordsStr.matchAll(/['"]([^'"]+)['"]/g));
      for (const kw of kwMatches) {
        keywords.push(kw[1]);
      }
      
      fields.push({ key, keywords });
    }
    
    return fields;
  } catch (err) {
    console.error('Failed to load REQUIRED_FIELDS from mapping.ts:', err);
    return [];
  }
}

export function validateKeywords(): void {
  const fields = loadRequiredFields();
  
  if (fields.length === 0) {
    console.warn('⚠️ No fields loaded for keyword validation - skipping');
    return;
  }
  
  const keywordToField = new Map<string, string>();
  const duplicates: { keyword: string; fields: string[] }[] = [];

  for (const field of fields) {
    for (const keyword of field.keywords) {
      const lowerKeyword = keyword.toLowerCase();
      
      if (keywordToField.has(lowerKeyword)) {
        const existingField = keywordToField.get(lowerKeyword)!;
        
        // Check if already recorded as duplicate
        const existingDup = duplicates.find(d => d.keyword === lowerKeyword);
        if (existingDup) {
          if (!existingDup.fields.includes(field.key)) {
            existingDup.fields.push(field.key);
          }
        } else {
          duplicates.push({
            keyword: lowerKeyword,
            fields: [existingField, field.key]
          });
        }
      } else {
        keywordToField.set(lowerKeyword, field.key);
      }
    }
  }

  if (duplicates.length > 0) {
    console.error('❌ FATAL: Duplicate keywords found in field definitions!');
    console.error('   Each keyword must only appear in ONE field definition.');
    console.error('');
    
    for (const dup of duplicates) {
      console.error(`   Keyword "${dup.keyword}" is used in: ${dup.fields.join(', ')}`);
    }
    
    console.error('');
    console.error('   Please fix this in src/types/mapping.ts');
    process.exit(1);
  }

  console.log(`✅ Keyword validation passed - ${fields.length} fields, no duplicates`);
}
