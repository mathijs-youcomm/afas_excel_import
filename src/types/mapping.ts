export interface ColumnMapping {
  project: number | null;
  name: number | null;
  date: number | null;
  hours: number | null;
  overtime: number | null;
  km: number | null;
  dinner: number | null;
}

export interface MappingConfig {
  headerRow: number | null;
  dataStartRow: number | null;
  dataEndRow: number | null;
  columnMapping: ColumnMapping;
}

export interface MappingField {
  key: keyof ColumnMapping;
  label: string;
  required: boolean;
  keywords: string[];
  example?: string;
}

// Keywords are ordered by priority - first match wins
// IMPORTANT: Do not use the same keyword in multiple fields!
export const REQUIRED_FIELDS: MappingField[] = [
  {
    key: 'project',
    label: 'Project',
    required: true,
    keywords: ['project', 'proj', 'referentie', 'rfcs', 'reference', 'ref'],
    example: 'PaqCar31'
  },
  {
    key: 'name',
    label: 'Name',
    required: true,
    keywords: ['naam', 'name', 'medewerker', 'employee', 'werknemer', 'worker'],
    example: 'Jan Jansen'
  },
  {
    key: 'date',
    label: 'Date',
    required: true,
    keywords: ['datum', 'date', 'dag', 'day', 'dati'],
    example: '2026-01-15'
  },
  {
    key: 'hours',
    label: 'Hours',
    required: true,
    keywords: ['100%', 'uren100', 'normaal', 'uren', 'hours', 'uur', 'normal'],
    example: '8.5'
  },
  {
    key: 'overtime',
    label: 'Overtime',
    required: false,
    keywords: ['135%', '200%', 'overwerk', 'overtime', 'uren200', 'extra'],
    example: '2.0'
  },
  {
    key: 'km',
    label: 'KM',
    required: false,
    keywords: ['km', 'kilometers', 'afstand', 'distance', 'reiskosten', 'v.v.'],
    example: '45'
  },
  {
    key: 'dinner',
    label: 'Dinner',
    required: false,
    keywords: ['diner', 'dinner', 'maaltijd', 'verblijf', 'eten', 'allowance', 'bon'],
    example: '15.00'
  }
];

export interface ParsedExcelData {
  headers: string[];
  rows: (string | number | null)[][];
  totalRows: number;
}

export interface MappingStatus {
  field: MappingField;
  columnIndex: number | null;
  columnName: string | null;
  sampleValue: string | null;
  isMatched: boolean;
}
