import fs from 'node:fs';
import path from 'node:path';
import { loadSeedFile, syncEntriesToSupabase } from './seed-p5-lib.mjs';

function loadEnvFile(filename) {
  const envPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m && !process.env[m[1].trim()]) {
      process.env[m[1].trim()] = m[2].trim().replace(/^['"]|['"]$/g, '');
    }
  }
}

function printHelp() {
  console.log(`Usage: npm run seed:p5 -- [file] [options]

Supported files: .xlsx, .csv, .tsv, .sql (default: supabase_seed_project5.sql)

Options:
  --dry-run          Parse and summarize without touching Supabase (no keys needed)
  --all-projects     Include all project rows instead of filtering to P005
  --project <CODE>   Override project code filter (default: P005)
  -h, --help         Show this help message

Examples:
  npm run seed:p5 -- --dry-run
  npm run seed:p5 -- Construction_Accounts_8_Projects_10_Contractors_Project_Filters.xlsx --dry-run
  npm run seed:p5 -- transactions.csv
`);
}

function parseCliArgs(argv) {
  const args = {
    filePath: 'supabase_seed_project5.sql',
    dryRun: false,
    allProjects: false,
    projectCode: 'P005',
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--all-projects') args.allProjects = true;
    else if (a === '-h' || a === '--help') args.help = true;
    else if (a === '--project' && argv[i + 1]) {
      args.projectCode = argv[i + 1];
      i += 1;
    } else if (!a.startsWith('-')) {
      args.filePath = a;
    }
  }
  return args;
}

const args = parseCliArgs(process.argv.slice(2));
if (args.help) {
  printHelp();
  process.exit(0);
}

const result = loadSeedFile(args.filePath, {
  projectCode: args.projectCode,
  allProjects: args.allProjects,
});

console.log(
  `Parsed ${result.entries.length} entries (${result.sourceFormat.toUpperCase()}) | Total Paid: Rs. ${result.totalPaid.toLocaleString('en-IN')} | Total Due: Rs. ${result.totalDue.toLocaleString('en-IN')}`
);
if (result.skippedOtherProjects > 0) {
  console.log(`Skipped ${result.skippedOtherProjects} row(s) belonging to other projects.`);
}
for (const w of result.warnings) {
  console.warn(`Warning: ${w}`);
}

if (args.dryRun) {
  console.log('\nSample rows (first 3):');
  for (const row of result.entries.slice(0, 3)) {
    console.log(
      `  ${row.entry_date} | ${row.reference} | ${row.account} | Rs. ${row.debit.toLocaleString('en-IN')} | ${row.description}`
    );
  }
  console.log('\nDry run complete — Supabase was not modified.');
  process.exit(0);
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

const synced = await syncEntriesToSupabase({
  supabaseUrl: SUPABASE_URL,
  serviceKey: SERVICE_KEY,
  entries: result.entries,
  projectMeta: { code: args.projectCode },
});

console.log(
  `Done! Synced ${synced.syncedEntries} entries in ${synced.batches} batch(es) (Total Paid: Rs. ${synced.totalPaid.toLocaleString('en-IN')}).`
);
