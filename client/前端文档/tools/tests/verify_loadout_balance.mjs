import { execFileSync } from 'node:child_process';
import path from 'node:path';

const script = path.join(import.meta.dirname, '../analyze_loadout_p03.mjs');
execFileSync(process.execPath, [script, '--check'], {
    stdio: 'inherit',
});
