#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const toolsRoot = import.meta.dirname;
const clientRoot = path.resolve(toolsRoot, '../..');
const args = new Set(process.argv.slice(2));
const includeLive = args.has('--live');
const listOnly = args.has('--list');
const verbose = args.has('--verbose');

const checks = [];

for (const name of readdirSync(path.join(toolsRoot, 'tests')).sort()) {
    if (!/^verify_.*\.mjs$/.test(name)) {
        continue;
    }
    if (name === 'verify_network_live.mjs' && !includeLive) {
        continue;
    }
    checks.push({
        name,
        command: process.execPath,
        args: [path.join(toolsRoot, 'tests', name)],
    });
}

checks.push(
    {
        name: 'verify_war_ui.mjs',
        command: process.execPath,
        args: [path.join(toolsRoot, 'prefabs/verify_war_ui.mjs')],
    },
    {
        name: 'verify_projectile_asset_orientation.py',
        command: 'python3',
        args: [path.join(toolsRoot, 'tests/verify_projectile_asset_orientation.py')],
    },
);

if (listOnly) {
    for (const check of checks) {
        console.log(check.name);
    }
    process.exit(0);
}

const results = [];
const startedAt = Date.now();

for (const check of checks) {
    const start = Date.now();
    const run = spawnSync(check.command, check.args, {
        cwd: clientRoot,
        encoding: 'utf8',
        env: process.env,
    });
    const durationMs = Date.now() - start;
    const passed = run.status === 0;
    results.push({ name: check.name, passed, durationMs });

    if (passed) {
        console.log(`PASS ${check.name} (${durationMs} ms)`);
        if (verbose && run.stdout.trim()) {
            console.log(run.stdout.trim());
        }
        continue;
    }

    console.error(`FAIL ${check.name} (${durationMs} ms)`);
    if (run.stdout.trim()) {
        console.error(run.stdout.trim());
    }
    if (run.stderr.trim()) {
        console.error(run.stderr.trim());
    }
    if (run.error) {
        console.error(run.error);
    }
}

const failed = results.filter((result) => !result.passed);
const totalMs = Date.now() - startedAt;
console.log(
    `\n${results.length - failed.length}/${results.length} passed in ${totalMs} ms`
    + `${includeLive ? ' (including live server checks)' : ' (offline; use --live for HTTP checks)'}`,
);

if (failed.length > 0) {
    console.error(`Failed: ${failed.map((result) => result.name).join(', ')}`);
    process.exit(1);
}
