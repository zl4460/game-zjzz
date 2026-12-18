import { execFileSync } from 'node:child_process';
import path from 'node:path';

const script = path.join(import.meta.dirname, 'verify_loadout_assets.py');
execFileSync('python3', [script], { stdio: 'inherit' });
