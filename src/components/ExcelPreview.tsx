import { useState } from 'react';

interface ExcelPreviewProps {
  rows: (string | number | null)[][];
  headerRow: number | null;
  dataStartRow: number | null;
  dataEndRow: number | null;
  onHeaderRowChange: (row: number | null) => void;
  onDataStartRowChange: (row: number | null) => void;
  onDataEndRowChange: (row: number | null) => void;
  maxPreviewRows?: number;
}

type SelectionMode = 'header' | 'dataStart' | 'dataEnd' | null;

export default function ExcelPreview({
  rows,
  headerRow,
  dataStartRow,
  dataEndRow,
  onHeaderRowChange,
  onDataStartRowChange,
  onDataEndRowChange,
  maxPreviewRows = 30
}: ExcelPreviewProps) {
  const [selectionMode, setSelectionMode] = useState<SelectionMode>(null);
  
  const previewRows = rows.slice(0, maxPreviewRows);
  const maxCols = Math.max(...previewRows.map(r => r?.length || 0));
  
  const handleRowClick = (rowIndex: number) => {
    if (selectionMode === 'header') {
      onHeaderRowChange(rowIndex);
      if (dataStartRow !== null && dataStartRow <= rowIndex) {
        onDataStartRowChange(null);
        onDataEndRowChange(null);
      }
      setSelectionMode(null);
    } else if (selectionMode === 'dataStart') {
      if (headerRow !== null && rowIndex > headerRow) {
        onDataStartRowChange(rowIndex);
        if (dataEndRow !== null && dataEndRow < rowIndex) {
          onDataEndRowChange(null);
        }
        setSelectionMode(null);
      }
    } else if (selectionMode === 'dataEnd') {
      if (dataStartRow !== null && rowIndex >= dataStartRow) {
        onDataEndRowChange(rowIndex + 1);
        setSelectionMode(null);
      }
    }
  };
  
  const getRowClassName = (rowIndex: number) => {
    let base = 'transition-colors ';
    
    if (rowIndex === headerRow) {
      return base + 'bg-primary/20 border-l-4 border-primary cursor-pointer';
    }
    if (rowIndex === dataStartRow) {
      return base + 'bg-correct/20 border-l-4 border-correct cursor-pointer';
    }
    if (dataEndRow !== null && rowIndex === dataEndRow - 1) {
      return base + 'bg-warning/20 border-l-4 border-warning cursor-pointer';
    }
    if (headerRow !== null && rowIndex > headerRow && rowIndex < (dataStartRow ?? Infinity)) {
      return base + 'bg-container2/20 opacity-50 cursor-pointer';
    }
    if (dataStartRow !== null && dataEndRow !== null && rowIndex >= dataStartRow && rowIndex < dataEndRow) {
      return base + 'bg-correct/5 cursor-pointer';
    }
    
    if (selectionMode === 'header') {
      return base + 'cursor-pointer hover:bg-primary/10';
    }
    if (selectionMode === 'dataStart' && headerRow !== null && rowIndex > headerRow) {
      return base + 'cursor-pointer hover:bg-correct/10';
    }
    if (selectionMode === 'dataEnd' && dataStartRow !== null && rowIndex >= dataStartRow) {
      return base + 'cursor-pointer hover:bg-warning/10';
    }
    
    return base + 'hover:bg-container1-hover/50 cursor-pointer';
  };

  const isConfigured = headerRow !== null && dataStartRow !== null && dataEndRow !== null;
  
  return (
    <div className="space-y-4">
      {/* Selection Controls */}
      <div className="flex flex-wrap gap-3 items-center">
        <button
          onClick={() => setSelectionMode(selectionMode === 'header' ? null : 'header')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 ${
            selectionMode === 'header'
              ? 'bg-primary text-title-primary'
              : headerRow !== null
                ? 'bg-primary/20 border border-primary/30 text-common'
                : 'bg-container1 border border-container1-border hover:bg-container1-hover text-common'
          }`}
        >
          {headerRow !== null ? '✓' : '1'}
          <span>Koprij</span>
          {headerRow !== null && <span className="text-xs opacity-70">(Rij {headerRow + 1})</span>}
        </button>
        
        <button
          onClick={() => setSelectionMode(selectionMode === 'dataStart' ? null : 'dataStart')}
          disabled={headerRow === null}
          className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 ${
            selectionMode === 'dataStart'
              ? 'bg-correct text-title'
              : dataStartRow !== null
                ? 'bg-correct/20 border border-correct/30 text-common'
                : 'bg-container1 border border-container1-border hover:bg-container1-hover disabled:opacity-50 disabled:cursor-not-allowed text-common'
          }`}
        >
          {dataStartRow !== null ? '✓' : '2'}
          <span>Data Start</span>
          {dataStartRow !== null && <span className="text-xs opacity-70">(Rij {dataStartRow + 1})</span>}
        </button>
        
        <button
          onClick={() => setSelectionMode(selectionMode === 'dataEnd' ? null : 'dataEnd')}
          disabled={dataStartRow === null}
          className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 ${
            selectionMode === 'dataEnd'
              ? 'bg-warning text-title'
              : dataEndRow !== null
                ? 'bg-warning/20 border border-warning/30 text-common'
                : 'bg-container1 border border-container1-border hover:bg-container1-hover disabled:opacity-50 disabled:cursor-not-allowed text-common'
          }`}
        >
          {dataEndRow !== null ? '✓' : '3'}
          <span>Data Eind</span>
          {dataEndRow !== null && <span className="text-xs opacity-70">(Rij {dataEndRow})</span>}
        </button>
      </div>
      
      {/* Instructions */}
      {selectionMode && (
        <div className={`text-sm p-3 rounded-lg flex items-center gap-2 ${
          selectionMode === 'header' ? 'bg-primary/10 border border-primary/30 text-common' :
          selectionMode === 'dataStart' ? 'bg-correct/10 border border-correct/30 text-common' :
          'bg-warning/10 border border-warning/30 text-common'
        }`}>
          {selectionMode === 'header' && 'Klik op de rij die de kolomkoppen bevat'}
          {selectionMode === 'dataStart' && 'Klik op de eerste rij met gegevens'}
          {selectionMode === 'dataEnd' && 'Klik op de laatste rij met gegevens'}
        </div>
      )}
      
      {!isConfigured && !selectionMode && (
        <div className="text-sm p-3 rounded-lg bg-warning/10 border border-warning/30 text-common flex items-center gap-2">
          Selecteer koprij, startrij en eindrij om door te gaan
        </div>
      )}
      
      {/* Table Preview */}
      <div className="border border-container1-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[450px] overflow-y-auto">
          <table className="w-full text-sm">
            <tbody>
              {previewRows.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  onClick={() => handleRowClick(rowIndex)}
                  className={getRowClassName(rowIndex)}
                >
                  <td className="px-2 py-1.5 text-xs text-container2 bg-container1 border-r border-container1-border sticky left-0 font-mono">
                    {rowIndex + 1}
                  </td>
                  
                  {Array.from({ length: maxCols }).map((_, colIndex) => (
                    <td
                      key={colIndex}
                      className={`px-3 py-1.5 border-r border-container1-border whitespace-nowrap text-common ${
                        rowIndex === headerRow ? 'font-semibold text-title' : ''
                      }`}
                    >
                      {row?.[colIndex] !== null && row?.[colIndex] !== undefined
                        ? String(row[colIndex])
                        : <span className="text-container2/50">-</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {rows.length > maxPreviewRows && (
          <div className="p-2 bg-container1 text-center text-sm text-container2 border-t border-container1-border">
            {maxPreviewRows} van {rows.length} rijen weergegeven
          </div>
        )}
      </div>
    </div>
  );
}
