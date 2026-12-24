import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Download,
  RefreshCw,
  FileCheck,
} from 'lucide-react';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { Project, InventoryItem } from '../types';

type ImportEntity = 'workers' | 'materials' | 'projects';

interface ParsedRow {
  line: number;
  raw: Record<string, string>;
  valid: boolean;
  error?: string;
}

interface DataImportCenterViewProps {
  onAddProject?: (project: Project) => void;
}

const TEMPLATES: Record<ImportEntity, { label: string; fileName: string; headers: string[]; sample: string; targetTable: string }> = {
  workers: {
    label: 'Workers',
    fileName: 'vt-workers-template.csv',
    headers: ['name', 'role', 'dailyWage', 'assignedSite', 'mobile'],
    targetTable: 'fieldOpsStore.workers',
    sample: [
      'name,role,dailyWage,assignedSite,mobile',
      'Ravi Teja,Mason,950,VT Grandeur Luxury Towers,+91 98765 43210',
      'Kumar Swamy,Bar Bender,900,VT Grandeur Luxury Towers,+91 98765 43211',
    ].join('\n'),
  },
  materials: {
    label: 'Materials',
    fileName: 'vt-materials-template.csv',
    headers: ['name', 'category', 'unit', 'openingStock', 'unitRate', 'minSafetyLevel'],
    targetTable: 'fieldOpsStore.materials',
    sample: [
      'name,category,unit,openingStock,unitRate,minSafetyLevel',
      'ACC Gold Water Shield Cement,Cement,Bags (50kg),200,410,50',
      'TMT Fe550D 12mm Bars,Steel,Metric Ton,15,64500,5',
    ].join('\n'),
  },
  projects: {
    label: 'Projects',
    fileName: 'vt-projects-template.csv',
    headers: ['name', 'client', 'location', 'floors', 'budget'],
    targetTable: 'app.projects',
    sample: [
      'name,client,location,floors,budget',
      'VT Palm Grove Villa,Arjun Reddy,Gachibowli,3,18500000',
    ].join('\n'),
  },
};

const VALID_CATEGORIES = new Set<InventoryItem['category']>([
  'Cement',
  'Steel',
  'Aggregates',
  'Masonry',
  'Electrical',
  'Plumbing',
  'Finishes',
]);

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

const CATEGORY_BY_LOWER = new Map<string, InventoryItem['category']>(
  Array.from(VALID_CATEGORIES).map((c) => [c.toLowerCase(), c])
);

function parseStrictNonNegative(raw: string | undefined, fallback = 0): number | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  const cleaned = trimmed.replace(/[₹$,\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function parseCsvText(text: string, entity: ImportEntity): { headers: string[]; missing: string[]; rows: ParsedRow[] } {
  const lines = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { headers: [], missing: TEMPLATES[entity].headers, rows: [] };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, '').toLowerCase());
  const missing: string[] = [];
  if (entity === 'workers') {
    if (!headers.includes('name') && !headers.includes('employee_name')) missing.push('name');
  } else if (entity === 'materials') {
    if (!headers.includes('name')) missing.push('name');
  } else {
    if (!headers.includes('name')) missing.push('name');
    if (!headers.includes('client')) missing.push('client');
  }

  const rows: ParsedRow[] = lines.slice(1).map((lineText, idx) => {
    const cols = splitCsvLine(lineText);
    const raw: Record<string, string> = {};
    headers.forEach((h, i) => {
      raw[h] = cols[i] ?? '';
    });

    if (entity === 'workers') {
      const name = raw.name || raw.employee_name || '';
      const wage = parseStrictNonNegative(raw.dailywage || raw.salary, 0);
      if (!name) return { line: idx + 2, raw, valid: false, error: 'Missing worker name' };
      if (wage === null) return { line: idx + 2, raw, valid: false, error: 'Invalid daily wage' };
      return { line: idx + 2, raw, valid: true };
    }

    if (entity === 'materials') {
      const name = raw.name || '';
      const stock = parseStrictNonNegative(raw.openingstock, 0);
      const rate = parseStrictNonNegative(raw.unitrate, 0);
      const minSafety = parseStrictNonNegative(raw.minsafetylevel, 25);
      if (!name) return { line: idx + 2, raw, valid: false, error: 'Missing material name' };
      if (stock === null) return { line: idx + 2, raw, valid: false, error: 'Invalid opening stock' };
      if (rate === null) return { line: idx + 2, raw, valid: false, error: 'Invalid unit rate' };
      if (minSafety === null) return { line: idx + 2, raw, valid: false, error: 'Invalid min safety level' };
      return { line: idx + 2, raw, valid: true };
    }

    const name = raw.name || '';
    const client = raw.client || '';
    const budget = parseStrictNonNegative(raw.budget, 0);
    if (!name) return { line: idx + 2, raw, valid: false, error: 'Missing project name' };
    if (!client) return { line: idx + 2, raw, valid: false, error: 'Missing client name' };
    if (budget === null) return { line: idx + 2, raw, valid: false, error: 'Invalid budget' };
    return { line: idx + 2, raw, valid: true };
  });

  return { headers, missing, rows };
}

export const DataImportCenterView: React.FC<DataImportCenterViewProps> = ({ onAddProject }) => {
  const ops = useFieldOps();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [entity, setEntity] = useState<ImportEntity>('workers');
  const [fileName, setFileName] = useState<string>('');
  const [parsedHeaders, setParsedHeaders] = useState<string[]>([]);
  const [missingHeaders, setMissingHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const tpl = TEMPLATES[entity];
  const validRows = rows.filter((r) => r.valid);

  const handleEntityChange = (next: ImportEntity) => {
    setEntity(next);
    setFileName('');
    setParsedHeaders([]);
    setMissingHeaders([]);
    setRows([]);
    setResultMsg(null);
    setParseError(null);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([tpl.sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = tpl.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadText = (text: string, label: string) => {
    setParseError(null);
    setResultMsg(null);
    const res = parseCsvText(text, entity);
    setFileName(label);
    setParsedHeaders(res.headers);
    setMissingHeaders(res.missing);
    setRows(res.rows);
    if (res.missing.length > 0) {
      setParseError(`Missing required column(s): ${res.missing.join(', ')}`);
    } else if (res.rows.length === 0) {
      setParseError('No data rows found below the header line.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      handleLoadText(String(reader.result || ''), file.name);
    };
    reader.onerror = () => setParseError('Could not read file. Make sure it is a UTF-8 .csv file.');
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExecuteImport = () => {
    if (validRows.length === 0 || missingHeaders.length > 0) return;
    setIsImporting(true);

    let count = 0;
    for (const row of validRows) {
      const r = row.raw;
      if (entity === 'workers') {
        const added = fieldOpsActions.addWorker(
          {
            name: r.name || r.employee_name || '',
            role: r.role || r.trade_category || 'General Labour',
            category: 'Skilled',
            dailyWage: parseStrictNonNegative(r.dailywage || r.salary, 700) ?? 0,
            assignedSite: r.assignedsite || r.site || ops.siteName,
            status: 'P',
            mobile: r.mobile || '+91 98480 00000',
          },
          'CSV Import'
        );
        if (added) count += 1;
      } else if (entity === 'materials') {
        const matchedCat = CATEGORY_BY_LOWER.get((r.category || '').trim().toLowerCase());
        const added = fieldOpsActions.addMaterial(
          {
            name: r.name || '',
            category: matchedCat || 'Cement',
            unit: r.unit || 'Units',
            openingStock: parseStrictNonNegative(r.openingstock, 0) ?? 0,
            unitRate: parseStrictNonNegative(r.unitrate, 0) ?? 0,
            minSafetyLevel: parseStrictNonNegative(r.minsafetylevel, 25) ?? 25,
          },
          'CSV Import'
        );
        if (added) count += 1;
      } else if (entity === 'projects' && onAddProject) {
        const newId = `PRJ-${Date.now().toString().slice(-4)}-${count}`;
        const budget = parseStrictNonNegative(r.budget, 0) ?? 0;
        onAddProject({
          id: newId,
          code: newId,
          name: r.name,
          client: r.client,
          location: r.location || 'Hyderabad',
          siteAddress: r.location || 'Site address pending survey',
          plotDimensions: '40 ft x 60 ft',
          buildingType: 'Residential',
          floors: Math.max(1, Number(r.floors || '1') || 1),
          contractAmount: budget,
          budget,
          spent: 0,
          progress: 0,
          status: 'Design',
          startDate: new Date().toISOString().slice(0, 10),
          completionDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
          projectManager: 'Owner / Admin',
          teamSize: 0,
          cpi: 1.0,
          spi: 1.0,
          image: 'https://images.unsplash.com/photo-1541888946425-d0fbb18015f6?auto=format&fit=crop&w=800&q=80',
        });
        count += 1;
      }
    }

    setIsImporting(false);
    setResultMsg(`Imported ${count} ${tpl.label.toLowerCase()} record(s) into ${tpl.targetTable}.`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white">Dedicated Data Import Center</h1>
            <p className="text-xs text-slate-400">
              Upload real CSV spreadsheets with header validation, row-level checks, and live persistence into BuildOS
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="px-4 py-2 rounded-xl bg-[#0E1424] hover:bg-[#162038] border border-cyan-400/40 text-cyan-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start md:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download {tpl.label} CSV Template</span>
        </button>
      </div>

      {/* Entity Type Selector */}
      <div className="grid grid-cols-3 gap-3">
        {(['workers', 'materials', 'projects'] as ImportEntity[]).map((key) => {
          const active = entity === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleEntityChange(key)}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                active
                  ? 'bg-[#141C30] border-cyan-400/60 text-white'
                  : 'bg-[#0E1424] border-white/5 text-slate-400 hover:border-white/20'
              }`}
            >
              <div className="text-xs font-bold">{TEMPLATES[key].label} CSV</div>
              <div className="text-[10px] font-mono text-cyan-300 mt-1">{TEMPLATES[key].targetTable}</div>
            </button>
          );
        })}
      </div>

      {/* Upload & Sample Loader Card */}
      <div className="p-6 rounded-3xl bg-[#0E1424] border border-white/5 space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">Upload {tpl.label} CSV</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Expected columns: <code className="text-cyan-300">{tpl.headers.join(', ')}</code>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleLoadText(tpl.sample, `sample-${entity}.csv`)}
              className="px-3.5 py-2 rounded-xl bg-[#090D16] hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Load Sample CSV
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Choose .csv File</span>
            </button>
          </div>
        </div>

        {parseError && (
          <div role="alert" className="px-4 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {resultMsg && (
          <div role="status" className="px-4 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{resultMsg}</span>
          </div>
        )}

        {/* Parsed Preview Table */}
        {rows.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-200">
                Preview: <span className="font-mono text-cyan-300">{fileName}</span>
              </span>
              <span className="font-mono text-emerald-400">
                {validRows.length} valid / {rows.length - validRows.length} errors
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-white/5 bg-[#070B14]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/5 bg-[#090D16] text-slate-400">
                    <th className="p-3">Row</th>
                    {parsedHeaders.map((h) => (
                      <th key={h} className="p-3 font-mono">{h}</th>
                    ))}
                    <th className="p-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                  {rows.map((r) => (
                    <tr key={r.line} className={r.valid ? '' : 'bg-rose-500/5'}>
                      <td className="p-3 text-slate-500">{r.line}</td>
                      {parsedHeaders.map((h) => (
                        <td key={h} className="p-3 text-slate-200">{r.raw[h] || '—'}</td>
                      ))}
                      <td className="p-3 text-right">
                        {r.valid ? (
                          <span className="text-emerald-400 font-bold">✓ Valid</span>
                        ) : (
                          <span className="text-rose-300 font-bold">{r.error}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-400">
                Writes directly into <code className="text-cyan-300">{tpl.targetTable}</code> and logs an Audit Trail entry.
              </div>
              <button
                type="button"
                onClick={handleExecuteImport}
                disabled={isImporting || validRows.length === 0 || missingHeaders.length > 0 || (entity === 'projects' && !onAddProject)}
                className="px-6 py-2.5 rounded-full font-bold text-xs flex items-center gap-2 transition cursor-pointer bg-cyan-400 hover:bg-cyan-300 text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isImporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Importing…</span>
                  </>
                ) : (
                  <>
                    <FileCheck className="w-4 h-4" />
                    <span>Approve &amp; Import {validRows.length} Valid Row(s)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
