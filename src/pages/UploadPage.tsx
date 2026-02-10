import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import ExcelPreview from '../components/ExcelPreview';
import ColumnMapper from '../components/ColumnMapper';
import { parseExcelFile, autoDetectColumns, extractMappedData } from '../utils/excelParser';
import { REQUIRED_FIELDS, type ParsedExcelData, type ColumnMapping } from '../types/mapping';
import '../scrollbar-white.css';

type Step = 'upload' | 'configure' | 'mapping' | 'processing' | 'complete';

export default function UploadPage() {
  const [step, setStep] = useState<Step>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [excelData, setExcelData] = useState<ParsedExcelData | null>(null);
  const [headerRow, setHeaderRow] = useState<number | null>(null);
  const [dataStartRow, setDataStartRow] = useState<number | null>(null);
  const [dataEndRow, setDataEndRow] = useState<number | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({
    project: null, name: null, date: null, hours: null,
    overtime: null, km: null, dinner: null
  });
  const [processingStatus, setProcessingStatus] = useState('');
  const [resultId, setResultId] = useState<string | null>(null);
  const [recordCount, setRecordCount] = useState<number>(0);

  const handleFile = async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      setError('Upload een Excel bestand (.xlsx of .xls)');
      return;
    }
    setError(null);
    
    try {
      const data = await parseExcelFile(file);
      setExcelData(data);
      setHeaderRow(null);
      setDataStartRow(null);
      setDataEndRow(null);
      setStep('configure');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bestand kon niet worden gelezen');
    }
  };

  const handleHeaderRowChange = (row: number | null) => {
    setHeaderRow(row);
    if (row === null || (dataStartRow !== null && dataStartRow <= row)) {
      setDataStartRow(null);
      setDataEndRow(null);
    }
    setMapping({
      project: null, name: null, date: null, hours: null,
      overtime: null, km: null, dinner: null
    });
  };

  const handleDataStartRowChange = (row: number | null) => {
    setDataStartRow(row);
    if (row === null || (dataEndRow !== null && dataEndRow <= row)) {
      setDataEndRow(null);
    }
  };

  const handleContinueToMapping = () => {
    if (headerRow === null || dataStartRow === null || dataEndRow === null) {
      setError('Selecteer koprij, startrij data en eindrij data');
      return;
    }
    const headers = (excelData?.rows[headerRow] || []).map(h => String(h || ''));
    const detected = autoDetectColumns(headers, REQUIRED_FIELDS);
    setMapping(detected);
    setStep('mapping');
  };

  const handleProcess = async () => {
    if (!excelData || headerRow === null || dataStartRow === null || dataEndRow === null) return;
    
    const requiredFields = REQUIRED_FIELDS.filter(f => f.required);
    const allRequiredMapped = requiredFields.every(f => mapping[f.key] !== null);
    
    if (!allRequiredMapped) {
      setError('Koppel alle verplichte velden voor verwerking');
      return;
    }
    
    setStep('processing');
    setProcessingStatus('Gegevens extraheren...');
    
    try {
      const headers = (excelData.rows[headerRow] || []).map(h => String(h || ''));
      const mappedData = extractMappedData(excelData.rows, mapping, dataStartRow, dataEndRow);
      
      setProcessingStatus('Versturen naar server...');
      
      const response = await fetch('/api/process-mapping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: mappedData,
          headers,
          mapping,
          headerRow,
          dataStartRow,
          dataEndRow
        })
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || 'Verwerking mislukt');
      }
      
      setResultId(result.id);
      setRecordCount(result.recordCount);
      setStep('complete');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verwerking mislukt');
      setStep('mapping');
    }
  };

  const handleRestart = () => {
    setStep('upload');
    setExcelData(null);
    setHeaderRow(null);
    setDataStartRow(null);
    setDataEndRow(null);
    setMapping({
      project: null, name: null, date: null, hours: null,
      overtime: null, km: null, dinner: null
    });
    setResultId(null);
    setRecordCount(0);
    setError(null);
  };

  const headers = excelData && headerRow !== null 
    ? (excelData.rows[headerRow] || []).map(h => String(h || '')) 
    : [];
  const requiredFields = REQUIRED_FIELDS.filter(f => f.required);
  const allRequiredMapped = requiredFields.every(f => mapping[f.key] !== null);
  const isConfigured = headerRow !== null && dataStartRow !== null && dataEndRow !== null;

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  return (
    <div className="w-full min-h-screen bg-background text-title flex flex-col">
      {/* Header */}
      <header className="p-6 border-b border-container1-border bg-background/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-[1200px] mx-auto">
          <h1 className="text-3xl font-bold text-title mb-2">
            {step === 'upload' && 'Excel Bestand Uploaden'}
            {step === 'configure' && 'Gegevensbereik Configureren'}
            {step === 'mapping' && 'Kolommen Koppelen'}
            {step === 'processing' && 'Verwerken...'}
            {step === 'complete' && 'Voltooid'}
          </h1>
          
          {/* Progress steps */}
          <div className="flex items-center gap-2 mt-4">
            {(['upload', 'configure', 'mapping', 'processing'] as Step[]).map((s, i) => {
              const stepOrder = ['upload', 'configure', 'mapping', 'processing', 'complete'];
              const currentIdx = stepOrder.indexOf(step);
              const thisIdx = stepOrder.indexOf(s);
              
              return (
                <div key={s} className="flex items-center">
                  <div className={`
                    w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold
                    ${step === s ? 'bg-primary text-title-primary' : 
                      currentIdx > thisIdx 
                        ? 'bg-correct text-title' 
                        : 'bg-container1 text-container2'}
                  `}>
                    {currentIdx > thisIdx ? '✓' : i + 1}
                  </div>
                  {i < 3 && <div className="w-8 h-0.5 bg-container1-border" />}
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6">
        <div className="max-w-[1200px] mx-auto">
          
          {/* Step 1: Upload */}
          {step === 'upload' && (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`
                relative border-2 border-dashed rounded-2xl p-16
                transition-all duration-300 cursor-pointer
                flex flex-col items-center justify-center gap-4
                ${isDragging ? 'border-primary bg-primary/10' : 'border-container1-border hover:border-primary/50'}
              `}
            >
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="w-20 h-20 rounded-full bg-container1 flex items-center justify-center">
                <svg className="w-10 h-10 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <p className="text-lg font-medium text-title">Sleep je Excel bestand hierheen</p>
              <p className="text-sm text-common">of klik om te bladeren (.xlsx, .xls)</p>
            </div>
          )}
          
          {/* Step 2: Configure */}
          {step === 'configure' && excelData && (
            <div className="space-y-6">
              <ExcelPreview
                rows={excelData.rows}
                headerRow={headerRow}
                dataStartRow={dataStartRow}
                dataEndRow={dataEndRow}
                onHeaderRowChange={handleHeaderRowChange}
                onDataStartRowChange={handleDataStartRowChange}
                onDataEndRowChange={setDataEndRow}
              />
              
              <div className="flex justify-between">
                <button
                  onClick={() => setStep('upload')}
                  className="px-6 py-3 bg-container1 border border-container1-border rounded-lg hover:bg-container1-hover transition-colors text-common"
                >
                  Terug
                </button>
                <button
                  onClick={handleContinueToMapping}
                  disabled={!isConfigured}
                  className={`px-6 py-3 font-bold rounded-lg transition-colors ${
                    isConfigured 
                      ? 'bg-primary hover:bg-primary-hover text-title-primary' 
                      : 'bg-container1 text-container2 cursor-not-allowed'
                  }`}
                >
                  {isConfigured ? 'Ga naar koppelen' : 'Selecteer eerst alle rijen'}
                </button>
              </div>
            </div>
          )}
          
          {/* Step 3: Mapping */}
          {step === 'mapping' && excelData && headerRow !== null && dataStartRow !== null && (
            <div className="space-y-6">
              <ColumnMapper
                headers={headers}
                rows={excelData.rows}
                headerRow={headerRow}
                dataStartRow={dataStartRow}
                mapping={mapping}
                onMappingChange={setMapping}
              />
              
              <div className="flex justify-between">
                <button
                  onClick={() => setStep('configure')}
                  className="px-6 py-3 bg-container1 border border-container1-border rounded-lg hover:bg-container1-hover transition-colors text-common"
                >
                  Terug
                </button>
                <button
                  onClick={handleProcess}
                  disabled={!allRequiredMapped}
                  className={`px-8 py-3 font-bold rounded-lg transition-all ${
                    allRequiredMapped 
                      ? 'bg-correct hover:bg-correct-hover text-title' 
                      : 'bg-container1 text-container2 cursor-not-allowed'
                  }`}
                >
                  {allRequiredMapped ? 'Verwerken' : 'Koppel alle verplichte velden'}
                </button>
              </div>
            </div>
          )}
          
          {/* Step 4: Processing */}
          {step === 'processing' && (
            <div className="text-center py-16">
              <svg className="w-16 h-16 text-primary animate-spin mx-auto mb-6" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <p className="text-xl font-medium text-title">{processingStatus}</p>
            </div>
          )}
          
          {/* Step 5: Complete */}
          {step === 'complete' && (
            <div className="text-center py-16">
              <div className="w-20 h-20 rounded-full bg-correct/20 flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-correct" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-title mb-2">Voltooid</h2>
              <p className="text-common mb-6">
                {recordCount} regels succesvol verwerkt
              </p>
              <div className="bg-container1 border border-container1-border rounded-lg p-4 max-w-md mx-auto mb-8">
                <p className="text-sm text-common mb-2">Jouw ID:</p>
                <p className="font-mono text-title break-all">{resultId}</p>
              </div>
              
              <div className="flex gap-4 justify-center">
                <button
                  onClick={handleRestart}
                  className="px-6 py-3 bg-container1 border border-container1-border rounded-lg hover:bg-container1-hover transition-colors text-common"
                >
                  Nieuw bestand uploaden
                </button>
                <Link
                  to={`/overview/${resultId}`}
                  className="px-6 py-3 bg-primary hover:bg-primary-hover text-title-primary font-bold rounded-lg transition-colors"
                >
                  Bekijk overzicht
                </Link>
              </div>
            </div>
          )}
          
          {/* Error */}
          {error && (
            <div className="mt-6 p-4 bg-wrong/10 border border-wrong/30 rounded-xl text-wrong text-center">
              {error}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
