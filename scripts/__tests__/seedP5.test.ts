import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, it, expect, vi } from 'vitest';
import {
  normalizeEntryDate,
  parseCsvRows,
  parseRupeeAmount,
  parseSqlEntries,
  parseXlsxRows,
  syncEntriesToSupabase,
  tableRowsToEntries,
} from '../seed-p5-lib.mjs';

function buildMinimalZip(files: Array<{ name: string; content: string }>): Buffer {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, 'utf8');
    const rawBuf = Buffer.from(file.content, 'utf8');
    const compBuf = zlib.deflateRawSync(rawBuf);

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed
    lfh.writeUInt16LE(0, 6); // flags
    lfh.writeUInt16LE(8, 8); // deflate
    lfh.writeUInt32LE(0, 14); // crc (ignored by reader)
    lfh.writeUInt32LE(compBuf.length, 18);
    lfh.writeUInt32LE(rawBuf.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28); // extra len

    localParts.push(lfh, nameBuf, compBuf);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(8, 10); // deflate
    cdh.writeUInt32LE(compBuf.length, 20);
    cdh.writeUInt32LE(rawBuf.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt32LE(offset, 42);

    cdParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + compBuf.length;
  }

  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, cdBuf, eocd]);
}

describe('scripts/seed-p5-lib.mjs (#94)', () => {
  it('parses the repo supabase_seed_project5.sql with all 133 Project 5 entries', () => {
    const sqlPath = path.resolve(process.cwd(), 'supabase_seed_project5.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    const parsed = parseSqlEntries(sql);

    expect(parsed.entries).toHaveLength(133);
    expect(parsed.totalPaid).toBe(3022702);
    expect(parsed.totalDue).toBe(23000);

    const txn33 = parsed.entries.find((e) => e.reference === 'TXN0033');
    expect(txn33?.debit).toBe(260000);

    const txn82 = parsed.entries.find((e) => e.reference === 'TXN0082');
    expect(txn82).toBeDefined();

    const txn115 = parsed.entries.find((e) => e.reference === 'TXN0115');
    expect(txn115?.entry_date).toBe('2026-12-02');
  });

  it('parses CSV with BOM, quoted commas, typo dates, blank project/ref, and project filtering', () => {
    const csv = [
      '\uFEFFDate,Txn ID,Category,Party,Description,Paid,Due,Project Code',
      '02-Dec-2002,TXN0115,Other Expense,"Watchman, Bhaskar",Monthly pay,"Rs. 2,500",0,',
      '03-Nov-2026,,Contractor Expense,Chinna,Mastry ganga,5000,1500,P005',
      '04-Nov-2026,TXN0200,Materials,OtherVendor,Other site cement,10000,0,P001',
    ].join('\r\n');

    const rows = parseCsvRows(csv, ',');
    const result = tableRowsToEntries(rows, { projectCode: 'P005', projectName: 'Project 5 - Duplex' });

    expect(result.entries).toHaveLength(2);
    expect(result.skippedOtherProjects).toBe(1);
    expect(result.entries[0]).toMatchObject({
      entry_date: '2026-12-02',
      reference: 'TXN0115',
      debit: 2500,
      project: 'Project 5 - Duplex',
      description: 'Watchman, Bhaskar | Monthly pay',
    });
    expect(result.entries[1]).toMatchObject({
      entry_date: '2026-11-03',
      reference: 'TXN0002',
      debit: 5000,
      project: 'Project 5 - Duplex',
      description: 'Chinna | Mastry ganga | DUE: Rs.1,500',
    });
    expect(result.totalPaid).toBe(7500);
    expect(result.totalDue).toBe(1500);
    expect(result.warnings.some((w) => w.includes('2026-12-02'))).toBe(true);
    expect(result.warnings.some((w) => w.includes('blank Project'))).toBe(true);
    expect(result.warnings.some((w) => w.includes('missing TXN'))).toBe(true);
  });

  it('parses an in-memory .xlsx ZIP archive with shared strings, serial dates, and sparse columns', () => {
    const sharedStrings = [
      'Date',
      'Txn ID',
      'Category',
      'Party',
      'Description',
      'Paid',
      'Project Code',
      'TXN0033',
      'Cement Expense',
      'Ramesh & Co',
      '1000 bags advance',
      'P005',
    ];
    const sstXml = `<sst>${sharedStrings.map((s) => `<si><t>${s.replace(/&/g, '&amp;')}</t></si>`).join('')}</sst>`;
    const wbXml =
      '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Summary" sheetId="1" r:id="rId1"/><sheet name="Transaction Master" sheetId="2" r:id="rId2"/></sheets></workbook>';
    const relsXml =
      '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>';
    const sheet1Xml = '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Ignore me</t></is></c></row></sheetData></worksheet>';
    // Excel serial 46358 = 2026-12-02
    const sheet2Xml =
      '<worksheet><sheetData>' +
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>4</v></c><c r="F1" t="s"><v>5</v></c><c r="H1" t="s"><v>6</v></c></row>' +
      '<row r="2"><c r="A2"><v>46358</v></c><c r="B2" t="s"><v>7</v></c><c r="C2" t="s"><v>8</v></c><c r="D2" t="s"><v>9</v></c><c r="E2" t="s"><v>10</v></c><c r="F2"><v>260000</v></c><c r="H2" t="s"><v>11</v></c></row>' +
      '</sheetData></worksheet>';

    const xlsxBuf = buildMinimalZip([
      { name: 'xl/sharedStrings.xml', content: sstXml },
      { name: 'xl/workbook.xml', content: wbXml },
      { name: 'xl/_rels/workbook.xml.rels', content: relsXml },
      { name: 'xl/worksheets/sheet1.xml', content: sheet1Xml },
      { name: 'xl/worksheets/sheet2.xml', content: sheet2Xml },
    ]);

    const rows = parseXlsxRows(xlsxBuf, 'Transaction Master');
    const result = tableRowsToEntries(rows, { projectCode: 'P005', projectName: 'Project 5 - Duplex' });

    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]).toEqual({
      entry_date: '2026-12-02',
      reference: 'TXN0033',
      account: 'Cement Expense',
      description: 'Ramesh & Co | 1000 bags advance',
      debit: 260000,
      credit: 0,
      project: 'Project 5 - Duplex',
    });
    expect(parseRupeeAmount('₹ 2,60,000/-')).toBe(260000);
    expect(normalizeEntryDate('46358')).toBe('2026-12-02');
  });

  it('refuses to delete live data when syncing 0 entries and batches inserts cleanly', async () => {
    const mockFetch = vi.fn(async () => new Response(null, { status: 201 }));

    await expect(
      syncEntriesToSupabase({
        supabaseUrl: 'https://example.supabase.co',
        serviceKey: 'svc-key',
        entries: [],
        fetchImpl: mockFetch,
      })
    ).rejects.toThrow(/Refusing to sync 0 entries/);
    expect(mockFetch).not.toHaveBeenCalled();

    const entries = [
      { entry_date: '2026-12-01', reference: 'T1', account: 'Cement', description: 'A', debit: 100, credit: 0, project: 'Project 5 - Duplex' },
      { entry_date: '2026-12-02', reference: 'T2', account: 'Steel', description: 'B', debit: 200, credit: 0, project: 'Project 5 - Duplex' },
      { entry_date: '2026-12-03', reference: 'T3', account: 'Sand', description: 'C', debit: 300, credit: 0, project: 'Project 5 - Duplex' },
    ];
    const res = await syncEntriesToSupabase({
      supabaseUrl: 'https://example.supabase.co',
      serviceKey: 'svc-key',
      entries,
      fetchImpl: mockFetch,
      batchSize: 2,
    });

    expect(res).toEqual({ syncedEntries: 3, totalPaid: 600, batches: 2 });
    const calls = mockFetch.mock.calls.map(([url, init]) => ({
      url: String(url),
      method: String((init as RequestInit)?.method || 'GET'),
    }));
    expect(calls).toEqual([
      { url: 'https://example.supabase.co/rest/v1/journal_entries?id=not.is.null', method: 'DELETE' },
      { url: 'https://example.supabase.co/rest/v1/projects?id=not.is.null', method: 'DELETE' },
      { url: 'https://example.supabase.co/rest/v1/projects', method: 'POST' },
      { url: 'https://example.supabase.co/rest/v1/journal_entries', method: 'POST' },
      { url: 'https://example.supabase.co/rest/v1/journal_entries', method: 'POST' },
    ]);
  });
});
