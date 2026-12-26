import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const MONTH_MAP = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function colLettersToIndex(letters) {
  let idx = 0;
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

export function extractDueFromDescription(desc) {
  const m = String(desc || '').match(/DUE:\s*(?:Rs\.?|₹|INR)?\s*([\d,]+(?:\.\d+)?)/i);
  if (!m) return 0;
  const val = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(val) && val > 0 ? val : 0;
}

export function parseRupeeAmount(raw) {
  if (raw === null || raw === undefined) return 0;
  const cleaned = String(raw)
    .replace(/(?:rs\.?|₹|inr|\/-)/gi, '')
    .replace(/,/g, '')
    .trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

export function normalizeEntryDate(raw, warnings = []) {
  const text = String(raw ?? '').trim();
  if (!text) return '';

  // Excel serial number (approx. 1982–2077)
  if (/^\d{5}(?:\.\d+)?$/.test(text)) {
    const serial = Number(text);
    if (serial >= 30000 && serial <= 65000) {
      const dt = new Date(EXCEL_EPOCH_MS + Math.round(serial) * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      if (iso.startsWith('2002-')) {
        const fixed = `2026-${iso.slice(5)}`;
        warnings.push(`Normalized typo date "${iso}" -> "${fixed}"`);
        return fixed;
      }
      return iso;
    }
  }

  // ISO YYYY-MM-DD
  let m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    let year = Number(m[1]);
    const month = String(Number(m[2])).padStart(2, '0');
    const day = String(Number(m[3])).padStart(2, '0');
    if (year === 2002) {
      warnings.push(`Normalized typo date "${text}" -> "2026-${month}-${day}"`);
      year = 2026;
    }
    return `${year}-${month}-${day}`;
  }

  // DD-Mon-YYYY / DD-Mon-YY (e.g. 02-Dec-2026, 02-Dec-02)
  m = text.match(/^(\d{1,2})[\s-/]+([A-Za-z]+)[\s-/]+(\d{2,4})$/);
  if (m) {
    const day = String(Number(m[1])).padStart(2, '0');
    const month = MONTH_MAP[m[2].toLowerCase()];
    if (month) {
      let year = Number(m[3]);
      if (year < 100) year += 2000;
      if (year === 2002) {
        warnings.push(`Normalized typo date "${text}" -> "2026-${month}-${day}"`);
        year = 2026;
      }
      return `${year}-${month}-${day}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  m = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const day = String(Number(m[1])).padStart(2, '0');
    const month = String(Number(m[2])).padStart(2, '0');
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    if (year === 2002) {
      warnings.push(`Normalized typo date "${text}" -> "2026-${month}-${day}"`);
      year = 2026;
    }
    return `${year}-${month}-${day}`;
  }

  return text;
}

export function parseSqlEntries(sqlText) {
  const entries = [];
  const re =
    /VALUES\s*\('([^']*)',\s*'([^']*)',\s*'([^']*)',\s*'((?:[^']|'')*)',\s*([0-9.]+),\s*([0-9.]+),\s*'([^']*)'\);/g;
  let match;
  while ((match = re.exec(String(sqlText || ''))) !== null) {
    entries.push({
      entry_date: match[1],
      reference: match[2],
      account: match[3],
      description: match[4].replace(/''/g, "'"),
      debit: Number(match[5]),
      credit: Number(match[6]),
      project: match[7],
    });
  }
  const totalPaid = entries.reduce((sum, e) => sum + e.debit, 0);
  const totalDue = entries.reduce(
    (sum, e) => sum + (e.credit > 0 ? e.credit : extractDueFromDescription(e.description)),
    0
  );
  return { entries, warnings: [], totalPaid, totalDue, skippedOtherProjects: 0 };
}

export function parseCsvRows(csvText, delimiter = ',') {
  const text = String(csvText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);
  return rows;
}

function readZipEntries(buffer) {
  const entries = new Map();
  // Locate End of Central Directory (EOCD) record from the tail
  let eocdOffset = -1;
  const searchStart = Math.max(0, buffer.length - 65558);
  for (let i = buffer.length - 22; i >= searchStart; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid .xlsx archive: missing ZIP end-of-central-directory record.');
  }

  const cdCount = buffer.readUInt16LE(eocdOffset + 10);
  let cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  for (let i = 0; i < cdCount; i += 1) {
    if (buffer.readUInt32LE(cdOffset) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(cdOffset + 10);
    const compSize = buffer.readUInt32LE(cdOffset + 20);
    const nameLen = buffer.readUInt16LE(cdOffset + 28);
    const extraLen = buffer.readUInt16LE(cdOffset + 30);
    const commentLen = buffer.readUInt16LE(cdOffset + 32);
    const localOffset = buffer.readUInt32LE(cdOffset + 42);
    const name = buffer.toString('utf8', cdOffset + 46, cdOffset + 46 + nameLen);

    cdOffset += 46 + nameLen + extraLen + commentLen;

    const lfhNameLen = buffer.readUInt16LE(localOffset + 26);
    const lfhExtraLen = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lfhNameLen + lfhExtraLen;
    const compressed = buffer.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      entries.set(name, compressed);
    } else if (method === 8) {
      entries.set(name, zlib.inflateRawSync(compressed));
    }
  }

  return entries;
}

function parseSharedStrings(xml) {
  if (!xml) return [];
  const strings = [];
  const siRe = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
  let siMatch;
  while ((siMatch = siRe.exec(xml)) !== null) {
    const inner = siMatch[1];
    const parts = [];
    const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let tMatch;
    while ((tMatch = tRe.exec(inner)) !== null) {
      parts.push(decodeXmlEntities(tMatch[1]));
    }
    strings.push(parts.join(''));
  }
  return strings;
}

function resolveSheetPath(zipEntries, preferredSheetName) {
  const wbXml = zipEntries.get('xl/workbook.xml')?.toString('utf8') || '';
  const relsXml = zipEntries.get('xl/_rels/workbook.xml.rels')?.toString('utf8') || '';

  const relMap = new Map();
  const relRe = /<Relationship\s+[^>]*>/g;
  let relMatch;
  while ((relMatch = relRe.exec(relsXml)) !== null) {
    const tag = relMatch[0];
    const id = tag.match(/Id="([^"]+)"/)?.[1];
    const target = tag.match(/Target="([^"]+)"/)?.[1];
    if (id && target) {
      const normalized = target.replace(/^\/+/, '');
      relMap.set(id, normalized.startsWith('xl/') ? normalized : `xl/${normalized}`);
    }
  }

  const sheets = [];
  const sheetRe = /<sheet\s+[^>]*>/g;
  let sheetMatch;
  while ((sheetMatch = sheetRe.exec(wbXml)) !== null) {
    const tag = sheetMatch[0];
    const name = decodeXmlEntities(tag.match(/name="([^"]+)"/)?.[1] || '');
    const rid = tag.match(/r:id="([^"]+)"/)?.[1] || '';
    const target = relMap.get(rid);
    if (target) sheets.push({ name, target });
  }

  if (sheets.length > 0) {
    const prefLower = String(preferredSheetName || '').toLowerCase();
    const preferred = prefLower
      ? sheets.find((s) => s.name.toLowerCase().includes(prefLower))
      : undefined;
    const chosen = preferred || sheets[0];
    if (zipEntries.has(chosen.target)) return chosen.target;
  }

  for (const key of zipEntries.keys()) {
    if (/^xl\/worksheets\/sheet\d+\.xml$/.test(key)) return key;
  }
  throw new Error('Invalid .xlsx archive: no worksheet XML found.');
}

export function parseXlsxRows(buffer, preferredSheetName = 'Transaction Master') {
  const zipEntries = readZipEntries(Buffer.from(buffer));
  const sharedStringsXml = zipEntries.get('xl/sharedStrings.xml')?.toString('utf8') || '';
  const sharedStrings = parseSharedStrings(sharedStringsXml);
  const sheetPath = resolveSheetPath(zipEntries, preferredSheetName);
  const sheetXml = zipEntries.get(sheetPath)?.toString('utf8') || '';

  const rows = [];
  const rowRe = /<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g;
  let rowMatch;
  while ((rowMatch = rowRe.exec(sheetXml)) !== null) {
    const rowContent = rowMatch[1];
    const cells = [];
    const cellRe = /<c(\s[^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch;
    let fallbackCol = 0;

    while ((cellMatch = cellRe.exec(rowContent)) !== null) {
      const attrs = cellMatch[1] || '';
      const body = cellMatch[2] || '';
      const refLetters = attrs.match(/\br="([A-Z]+)\d+"/)?.[1];
      const colIdx = refLetters ? colLettersToIndex(refLetters) : fallbackCol;
      fallbackCol = colIdx + 1;

      const cellType = attrs.match(/\bt="([^"]+)"/)?.[1] || '';
      let value = '';
      if (cellType === 's') {
        const sIdx = Number(body.match(/<v>([^<]*)<\/v>/)?.[1] || -1);
        value = Number.isInteger(sIdx) && sIdx >= 0 ? sharedStrings[sIdx] ?? '' : '';
      } else if (cellType === 'inlineStr') {
        const parts = [];
        const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
        let tMatch;
        while ((tMatch = tRe.exec(body)) !== null) {
          parts.push(decodeXmlEntities(tMatch[1]));
        }
        value = parts.join('');
      } else if (cellType === 'str') {
        value = decodeXmlEntities(body.match(/<v>([\s\S]*?)<\/v>/)?.[1] || '');
      } else {
        value = decodeXmlEntities(body.match(/<v>([\s\S]*?)<\/v>/)?.[1] || '');
      }

      while (cells.length <= colIdx) cells.push('');
      cells[colIdx] = String(value).trim();
    }

    if (cells.some((c) => c !== '')) rows.push(cells);
  }

  return rows;
}

function findHeaderColumns(rows) {
  const maxScan = Math.min(rows.length, 5);
  for (let r = 0; r < maxScan; r += 1) {
    const normalized = rows[r].map((h) => String(h || '').trim().toLowerCase());
    const findIdx = (patterns) =>
      normalized.findIndex((h) => patterns.some((re) => re.test(h)));

    const dateIdx = findIdx([/^entry_?date$/, /\bdate\b/]);
    const paidIdx = findIdx([/^debit$/, /\bpaid\b/, /\bgross\b/, /\bamount\b/]);
    if (dateIdx !== -1 && paidIdx !== -1) {
      return {
        headerRowIndex: r,
        dateIdx,
        refIdx: findIdx([/\btxn\b/, /transaction\s*id/, /^reference$/, /\bref\b/, /voucher/]),
        accountIdx: findIdx([/^account$/, /category/, /expense\s*head/, /^head$/]),
        partyIdx: findIdx([/\bparty\b/, /vendor/, /contractor/, /payee/, /receiver/]),
        descIdx: findIdx([/description/, /narration/, /details/, /particulars/, /remarks/]),
        paidIdx,
        dueIdx: findIdx([/\bdue\b/, /balance\s*due/, /^credit$/]),
        projectIdx: findIdx([/project\s*code/, /^project$/]),
      };
    }
  }
  throw new Error(
    'Could not locate header row with Date and Amount/Paid/Gross/Debit columns in the first 5 rows.'
  );
}

export function tableRowsToEntries(rows, options = {}) {
  const projectCode = String(options.projectCode || 'P005').trim().toUpperCase();
  const projectName = String(options.projectName || 'Project 5 - Duplex').trim();
  const allProjects = Boolean(options.allProjects);

  if (!Array.isArray(rows) || rows.length === 0) {
    return { entries: [], warnings: [], totalPaid: 0, totalDue: 0, skippedOtherProjects: 0 };
  }

  const cols = findHeaderColumns(rows);
  const warnings = [];
  const entries = [];
  let skippedOtherProjects = 0;
  let blankProjectCount = 0;
  let autoAssignedRefCount = 0;

  for (let i = cols.headerRowIndex + 1; i < rows.length; i += 1) {
    const r = rows[i];
    const rawDate = r[cols.dateIdx] ?? '';
    const rawPaid = r[cols.paidIdx] ?? '';
    const rawDue = cols.dueIdx !== -1 ? r[cols.dueIdx] ?? '' : '';
    const rawParty = cols.partyIdx !== -1 ? String(r[cols.partyIdx] || '').trim() : '';
    const rawDesc = cols.descIdx !== -1 ? String(r[cols.descIdx] || '').trim() : '';
    const rawProject = cols.projectIdx !== -1 ? String(r[cols.projectIdx] || '').trim() : '';

    // Skip blank / summary rows
    if (!rawDate && !rawParty && !rawDesc && !rawPaid) continue;
    if (/^total\b/i.test(String(rawDate)) || /^total\b/i.test(rawParty)) continue;

    // Project filtering
    let resolvedProject = projectName;
    if (cols.projectIdx !== -1) {
      if (!rawProject) {
        blankProjectCount += 1;
        resolvedProject = projectName;
      } else {
        const upperProj = rawProject.toUpperCase();
        const isTarget =
          upperProj === projectCode ||
          upperProj.includes(projectCode) ||
          upperProj === projectName.toUpperCase();
        if (!allProjects && !isTarget) {
          skippedOtherProjects += 1;
          continue;
        }
        resolvedProject = isTarget ? projectName : rawProject;
      }
    }

    const entryDate = normalizeEntryDate(rawDate, warnings);
    if (!entryDate) {
      warnings.push(`Skipped row ${i + 1}: missing valid date.`);
      continue;
    }

    let reference = cols.refIdx !== -1 ? String(r[cols.refIdx] || '').trim() : '';
    if (!reference) {
      reference = `TXN${String(entries.length + 1).padStart(4, '0')}`;
      autoAssignedRefCount += 1;
    }

    const account =
      (cols.accountIdx !== -1 ? String(r[cols.accountIdx] || '').trim() : '') || 'Site Expense';
    const debit = parseRupeeAmount(rawPaid);
    const dueVal = parseRupeeAmount(rawDue);

    let description = [rawParty, rawDesc].filter(Boolean).join(' | ') || account;
    if (dueVal > 0 && !/DUE:/i.test(description)) {
      description = `${description} | DUE: Rs.${dueVal.toLocaleString('en-IN')}`;
    }

    entries.push({
      entry_date: entryDate,
      reference,
      account,
      description,
      debit,
      credit: 0,
      project: resolvedProject,
    });
  }

  if (blankProjectCount > 0) {
    warnings.push(`Tagged ${blankProjectCount} blank Project row(s) as "${projectName}" (${projectCode}).`);
  }
  if (autoAssignedRefCount > 0) {
    warnings.push(`Auto-assigned ${autoAssignedRefCount} missing TXN reference ID(s).`);
  }

  const totalPaid = entries.reduce((sum, e) => sum + e.debit, 0);
  const totalDue = entries.reduce(
    (sum, e) => sum + (e.credit > 0 ? e.credit : extractDueFromDescription(e.description)),
    0
  );

  return { entries, warnings, totalPaid, totalDue, skippedOtherProjects };
}

export function loadSeedFile(filePath, options = {}) {
  const resolved = path.resolve(process.cwd(), filePath);
  const ext = path.extname(resolved).toLowerCase();

  if (!fs.existsSync(resolved)) {
    throw new Error(`Seed file not found: ${resolved}`);
  }

  if (ext === '.sql') {
    const sql = fs.readFileSync(resolved, 'utf8');
    return { ...parseSqlEntries(sql), sourceFormat: 'sql', filePath: resolved };
  }
  if (ext === '.csv') {
    const csv = fs.readFileSync(resolved, 'utf8');
    const rows = parseCsvRows(csv, ',');
    return { ...tableRowsToEntries(rows, options), sourceFormat: 'csv', filePath: resolved };
  }
  if (ext === '.tsv') {
    const tsv = fs.readFileSync(resolved, 'utf8');
    const rows = parseCsvRows(tsv, '\t');
    return { ...tableRowsToEntries(rows, options), sourceFormat: 'tsv', filePath: resolved };
  }
  if (ext === '.xlsx') {
    const buf = fs.readFileSync(resolved);
    const rows = parseXlsxRows(buf, options.sheetName || 'Transaction Master');
    return { ...tableRowsToEntries(rows, options), sourceFormat: 'xlsx', filePath: resolved };
  }

  throw new Error(`Unsupported file format "${ext}". Use .xlsx, .csv, .tsv, or .sql.`);
}

export async function syncEntriesToSupabase({
  supabaseUrl,
  serviceKey,
  entries,
  projectMeta = {},
  fetchImpl = fetch,
  batchSize = 100,
}) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('Refusing to sync 0 entries to Supabase (existing live data was left untouched).');
  }
  const baseUrl = String(supabaseUrl || '').replace(/\/$/, '');
  if (!baseUrl || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }

  const totalPaid = entries.reduce((sum, e) => sum + Number(e.debit || 0), 0);
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  };

  async function req(url, init) {
    const res = await fetchImpl(url, init);
    if (!res.ok) {
      const bodyText = typeof res.text === 'function' ? await res.text() : '';
      throw new Error(`${init.method} ${url} -> ${res.status}: ${bodyText}`);
    }
  }

  await req(`${baseUrl}/rest/v1/journal_entries?id=not.is.null`, { method: 'DELETE', headers });
  await req(`${baseUrl}/rest/v1/projects?id=not.is.null`, { method: 'DELETE', headers });

  await req(`${baseUrl}/rest/v1/projects`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      code: projectMeta.code || 'P005',
      name: projectMeta.name || 'Project 5 - Duplex',
      client: projectMeta.client || 'VT Developers',
      location: projectMeta.location || 'Kakinada',
      budget: projectMeta.budget ?? 3000000,
      spent: totalPaid,
      status: projectMeta.status || 'Running',
      start_date: projectMeta.start_date || '2026-08-15',
    }),
  });

  const safeBatch = Math.max(1, Number(batchSize) || 100);
  let batches = 0;
  for (let i = 0; i < entries.length; i += safeBatch) {
    const chunk = entries.slice(i, i + safeBatch);
    await req(`${baseUrl}/rest/v1/journal_entries`, {
      method: 'POST',
      headers,
      body: JSON.stringify(chunk),
    });
    batches += 1;
  }

  return { syncedEntries: entries.length, totalPaid, batches };
}
