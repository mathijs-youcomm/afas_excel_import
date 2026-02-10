import * as XLSX from 'xlsx';
import type { ParsedExcelData, ColumnMapping, MappingField } from '../types/mapping';

export async function parseExcelFile(file: File): Promise<ParsedExcelData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        const jsonData = XLSX.utils.sheet_to_json<(string | number | null)[]>(worksheet, {
          header: 1,
          defval: null,
          raw: false
        });
        
        // Headers will be extracted when user selects header row
        resolve({
          headers: [],
          rows: jsonData as (string | number | null)[][],
          totalRows: jsonData.length
        });
      } catch (err) {
        reject(new Error(`Failed to parse Excel file: ${err}`));
      }
    };
    
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Auto-detect column mappings based on header keywords
 * Prioritizes by keyword order - earlier keywords in the array take precedence
 */
export function autoDetectColumns(
  headers: string[],
  fields: MappingField[]
): ColumnMapping {
  const mapping: ColumnMapping = {
    project: null,
    name: null,
    date: null,
    hours: null,
    overtime: null,
    km: null,
    dinner: null
  };
  
  const normalizedHeaders = headers.map(h => h.toLowerCase().trim());
  
  // Build a list of (field, columnIndex, keywordPriority) for all matches
  const matches: { field: MappingField; colIndex: number; keywordPriority: number }[] = [];
  
  for (let colIndex = 0; colIndex < normalizedHeaders.length; colIndex++) {
    const header = normalizedHeaders[colIndex];
    if (!header) continue;
    
    for (const field of fields) {
      // Find the first (highest priority) matching keyword
      for (let kwIndex = 0; kwIndex < field.keywords.length; kwIndex++) {
        const keyword = field.keywords[kwIndex].toLowerCase();
        if (header.includes(keyword)) {
          matches.push({ field, colIndex, keywordPriority: kwIndex });
          break;
        }
      }
    }
  }
  
  // Sort matches by keyword priority (lower = better)
  matches.sort((a, b) => a.keywordPriority - b.keywordPriority);
  
  // Assign columns, avoiding duplicates - each column and each field can only be used once
  const usedColumns = new Set<number>();
  const usedFields = new Set<keyof ColumnMapping>();
  
  for (const match of matches) {
    if (usedColumns.has(match.colIndex) || usedFields.has(match.field.key)) {
      continue;
    }
    
    mapping[match.field.key] = match.colIndex;
    usedColumns.add(match.colIndex);
    usedFields.add(match.field.key);
  }
  
  return mapping;
}

export function getSampleValue(
  rows: (string | number | null)[][],
  columnIndex: number,
  dataStartRow: number
): string | null {
  for (let i = dataStartRow; i < Math.min(rows.length, dataStartRow + 10); i++) {
    const value = rows[i]?.[columnIndex];
    if (value !== null && value !== undefined && value !== '') {
      return String(value);
    }
  }
  return null;
}

export function extractMappedData(
  rows: (string | number | null)[][],
  mapping: ColumnMapping,
  dataStartRow: number,
  dataEndRow?: number
): Record<string, string | null>[] {
  const result: Record<string, string | null>[] = [];
  const endRow = dataEndRow ?? rows.length;
  
  for (let i = dataStartRow; i < endRow; i++) {
    const row = rows[i];
    if (!row || row.every(cell => cell === null || cell === '')) continue;
    
    const record: Record<string, string | null> = {};
    
    for (const [key, colIndex] of Object.entries(mapping)) {
      if (colIndex !== null && row[colIndex] !== undefined) {
        record[key] = row[colIndex] !== null ? String(row[colIndex]) : null;
      } else {
        record[key] = null;
      }
    }
    
    result.push(record);
  }
  
  return result;
}
