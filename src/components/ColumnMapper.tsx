import { useState } from 'react';
import type { ColumnMapping, MappingStatus } from '../types/mapping';
import { REQUIRED_FIELDS } from '../types/mapping';
import { getSampleValue } from '../utils/excelParser';

interface ColumnMapperProps {
  headers: string[];
  rows: (string | number | null)[][];
  headerRow: number;
  dataStartRow: number;
  mapping: ColumnMapping;
  onMappingChange: (mapping: ColumnMapping) => void;
}

export default function ColumnMapper({
  headers,
  rows,
  headerRow,
  dataStartRow,
  mapping,
  onMappingChange
}: ColumnMapperProps) {
  const [activeField, setActiveField] = useState<keyof ColumnMapping | null>(null);
  
  const mappingStatuses: MappingStatus[] = REQUIRED_FIELDS.map(field => {
    const columnIndex = mapping[field.key];
    return {
      field,
      columnIndex,
      columnName: columnIndex !== null ? headers[columnIndex] : null,
      sampleValue: columnIndex !== null ? getSampleValue(rows, columnIndex, dataStartRow) : null,
      isMatched: columnIndex !== null
    };
  });
  
  const requiredMapped = mappingStatuses.filter(s => s.field.required && s.isMatched).length;
  const requiredTotal = mappingStatuses.filter(s => s.field.required).length;
  const allRequiredMapped = requiredMapped === requiredTotal;
  
  const handleColumnClick = (columnIndex: number) => {
    if (activeField) {
      onMappingChange({
        ...mapping,
        [activeField]: columnIndex
      });
      const currentIdx = REQUIRED_FIELDS.findIndex(f => f.key === activeField);
      const nextUnmapped = REQUIRED_FIELDS.find((f, i) => 
        i > currentIdx && f.required && mapping[f.key] === null
      );
      setActiveField(nextUnmapped?.key || null);
    }
  };
  
  const handleFieldClick = (fieldKey: keyof ColumnMapping) => {
    setActiveField(activeField === fieldKey ? null : fieldKey);
  };
  
  const handleClearMapping = (fieldKey: keyof ColumnMapping, e: React.MouseEvent) => {
    e.stopPropagation();
    onMappingChange({
      ...mapping,
      [fieldKey]: null
    });
  };
  
  const columnToField: Record<number, string> = {};
  Object.entries(mapping).forEach(([key, colIdx]) => {
    if (colIdx !== null) {
      const field = REQUIRED_FIELDS.find(f => f.key === key);
      columnToField[colIdx] = field?.label || key;
    }
  });
  
  const previewRows = rows.slice(headerRow, Math.min(rows.length, dataStartRow + 5));
  const maxCols = headers.length;
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h3 className="text-lg font-semibold text-title">Kolommen Koppelen</h3>
        <p className="text-sm text-common">
          {activeField 
            ? `Klik op een kolomkop om "${REQUIRED_FIELDS.find(f => f.key === activeField)?.label}" te koppelen`
            : `${requiredMapped}/${requiredTotal} verplichte velden gekoppeld`}
        </p>
      </div>
      
      {/* Progress bar */}
      <div className="w-full bg-container1 rounded-full h-2 overflow-hidden">
        <div 
          className={`h-full transition-all duration-300 ${allRequiredMapped ? 'bg-correct' : 'bg-primary'}`}
          style={{ width: `${(requiredMapped / requiredTotal) * 100}%` }}
        />
      </div>
      
      {/* Field Selection Pills */}
      <div className="flex flex-wrap gap-2">
        {mappingStatuses.map(status => (
          <button
            key={status.field.key}
            onClick={() => handleFieldClick(status.field.key)}
            className={`
              px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-2
              ${activeField === status.field.key 
                ? 'bg-primary text-title-primary ring-2 ring-primary ring-offset-2 ring-offset-background' 
                : status.isMatched 
                  ? 'bg-correct/20 border border-correct/30 text-common' 
                  : status.field.required 
                    ? 'bg-wrong/20 border border-wrong/30 text-common'
                    : 'bg-container1 text-common border border-container1-border'}
            `}
          >
            <span>{status.isMatched ? '✓' : status.field.required ? '✗' : '○'}</span>
            <span>{status.field.label}</span>
            {status.field.required && <span className="text-xs opacity-70">*</span>}
            {status.isMatched && (
              <span 
                onClick={(e) => handleClearMapping(status.field.key, e)}
                className="ml-1 w-4 h-4 rounded-full bg-container2/20 hover:bg-container2/40 flex items-center justify-center text-xs cursor-pointer"
              >
                ×
              </span>
            )}
          </button>
        ))}
      </div>
      
      {/* Instructions */}
      {activeField && (
        <div className="text-sm p-3 rounded-lg bg-primary/10 border border-primary/30 text-common flex items-center gap-2">
          Klik op een kolomkop hieronder om te koppelen aan <strong>{REQUIRED_FIELDS.find(f => f.key === activeField)?.label}</strong>
        </div>
      )}
      
      {/* Excel Preview Table */}
      <div className="border border-container1-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[350px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="bg-container1">
                <th className="px-2 py-2 text-xs text-container2 border-r border-b border-container1-border sticky left-0 bg-container1">
                  #
                </th>
                {Array.from({ length: maxCols }).map((_, colIndex) => {
                  const isMapped = columnToField[colIndex];
                  const isActive = activeField !== null;
                  
                  return (
                    <th
                      key={colIndex}
                      onClick={() => isActive && handleColumnClick(colIndex)}
                      className={`
                        px-3 py-2 border-r border-b border-container1-border text-left font-semibold
                        transition-colors relative
                        ${isActive ? 'cursor-pointer hover:bg-primary/20' : ''}
                        ${isMapped ? 'bg-correct/20' : ''}
                      `}
                    >
                      <div className="flex flex-col gap-1">
                        <span className={`${isMapped ? 'text-title' : 'text-common'}`}>
                          {headers[colIndex] || `Kolom ${colIndex + 1}`}
                        </span>
                        {isMapped && (
                          <span className="text-xs px-2 py-0.5 bg-correct/30 rounded text-common w-fit">
                            → {columnToField[colIndex]}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {previewRows.slice(1).map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className={`
                    ${rowIndex === 0 ? 'bg-correct/10 border-l-4 border-correct' : 'hover:bg-container1-hover/50'}
                  `}
                >
                  <td className="px-2 py-1.5 text-xs text-container2 bg-container1 border-r border-container1-border sticky left-0 font-mono">
                    {headerRow + rowIndex + 2}
                  </td>
                  {Array.from({ length: maxCols }).map((_, colIndex) => {
                    const isMapped = columnToField[colIndex] !== undefined;
                    return (
                      <td
                        key={colIndex}
                        className={`
                          px-3 py-1.5 border-r border-container1-border whitespace-nowrap text-common
                          ${isMapped ? 'bg-correct/5' : ''}
                        `}
                      >
                        {row?.[colIndex] !== null && row?.[colIndex] !== undefined
                          ? String(row[colIndex])
                          : <span className="text-container2/50">-</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Mapped fields summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {mappingStatuses.filter(s => s.isMatched).map(status => (
          <div 
            key={status.field.key}
            className="p-3 rounded-lg bg-correct/10 border border-correct/20"
          >
            <div className="text-xs text-common mb-1">{status.field.label}</div>
            <div className="font-medium truncate text-title">{status.columnName}</div>
            <div className="text-xs text-container2 truncate">
              bijv. {status.sampleValue || '-'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
