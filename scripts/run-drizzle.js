import { readdirSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { spawn } from 'child_process';

/**
 * Script to run drizzle-kit against local D1 sqlite file.
 * Defaults to the web app's local D1 state; override with D1_APP_DIR.
 */
const appDir = process.env.D1_APP_DIR ?? resolve(import.meta.dirname, '../apps/web');
const dbDir = join(appDir, '.wrangler/state/v3/d1/miniflare-D1DatabaseObject');
const files = readdirSync(dbDir)
	.filter((f) => f.endsWith('.sqlite'))
	.map((f) => ({ path: join(dbDir, f), mtime: statSync(join(dbDir, f)).mtimeMs }))
	.sort((a, b) => b.mtime - a.mtime);

if (!files.length) {
	console.error('No .sqlite file found in', dbDir);
	process.exit(1);
}

// Any drizzle-kit command e.g. "studio" or "migrate"
const [, , subcommand] = process.argv;
if (!subcommand) {
	console.error('Usage: node scripts/run-drizzle.js <drizzle-kit-subcommand>');
	process.exit(1);
}

const child = spawn(`drizzle-kit ${subcommand}`, {
	stdio: 'inherit',
	shell: true,
	env: { ...process.env, LOCAL_D1_DB: files[0].path }
});

child.on('exit', (code) => process.exit(code));
