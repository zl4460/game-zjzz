import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-progress-rules-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/ProgressRules.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const {
        evaluateServiceStates,
        formatCountdown,
        MAX_COMMANDER_LEVEL,
        SUPPLY_COOLDOWN_SECONDS,
    } = require(path.join(output, 'managers/ProgressRules.js'));

    const progress = (overrides = {}) => ({
        level: 1,
        xp: 0,
        xpToNext: 180,
        hullCondition: 100,
        mainProgress: 0,
        arenaRating: 1000,
        supplyReadyAt: new Date(0).toISOString(),
        stages: {},
        ...overrides,
    });
    const wallet = (overrides = {}) => ({
        metal: 1000,
        crystal: 20,
        version: 1,
        ...overrides,
    });

    assert.equal(MAX_COMMANDER_LEVEL, 8);
    assert.equal(SUPPLY_COOLDOWN_SECONDS, 180);
    assert.equal(formatCountdown(180), '03:00');
    assert.equal(formatCountdown(61), '01:01');

    const full = evaluateServiceStates(
        progress({ hullCondition: 100 }),
        wallet(),
    );
    assert.equal(full.repair.enabled, false);
    assert.equal(full.repair.summary, '已完好');
    assert.match(full.repair.reason, /无需维修/);

    const damaged = evaluateServiceStates(
        progress({ hullCondition: 70 }),
        wallet({ metal: 100 }),
    );
    assert.equal(damaged.repair.enabled, true);
    assert.equal(damaged.repair.metalCost, 60);
    assert.equal(damaged.repair.summary, '需60金');

    const poorRepair = evaluateServiceStates(
        progress({ hullCondition: 70 }),
        wallet({ metal: 59 }),
    );
    assert.equal(poorRepair.repair.enabled, false);
    assert.equal(poorRepair.repair.tone, 'warning');
    assert.equal(poorRepair.repair.summary, '缺60金');
    assert.match(poorRepair.repair.reason, /当前可用 59/);

    const supply = evaluateServiceStates(
        progress({ level: 2 }),
        wallet(),
        1_000,
    );
    assert.equal(supply.supply.enabled, true);
    assert.equal(supply.supply.metalReward, 35);
    assert.equal(supply.supply.crystalReward, 1);
    assert.equal(supply.supply.summary, '35金+1晶');

    const cooling = evaluateServiceStates(
        progress({ supplyReadyAt: new Date(66_000).toISOString() }),
        wallet(),
        1_000,
    );
    assert.equal(cooling.supply.enabled, false);
    assert.equal(cooling.supply.cooldownSeconds, 65);
    assert.equal(cooling.supply.summary, '冷却 01:05');
    assert.match(cooling.supply.reason, /还需 01:05/);

    const upgrade = evaluateServiceStates(
        progress({ level: 1 }),
        wallet({ metal: 100, crystal: 2 }),
    );
    assert.equal(upgrade.upgrade.enabled, true);
    assert.equal(upgrade.upgrade.metalCost, 100);
    assert.equal(upgrade.upgrade.crystalCost, 2);
    assert.equal(upgrade.upgrade.summary, '100金+2晶');

    const poorUpgrade = evaluateServiceStates(
        progress({ level: 1 }),
        wallet({ metal: 99, crystal: 2 }),
    );
    assert.equal(poorUpgrade.upgrade.enabled, false);
    assert.equal(poorUpgrade.upgrade.tone, 'warning');
    assert.equal(poorUpgrade.upgrade.summary, '缺100金2晶');

    const maxLevel = evaluateServiceStates(
        progress({ level: 8 }),
        wallet({ metal: 9999, crystal: 999 }),
    );
    assert.equal(maxLevel.upgrade.enabled, false);
    assert.equal(maxLevel.upgrade.summary, '已满级');
    assert.match(maxLevel.upgrade.reason, /上限/);

    const mainApp = readFileSync(
        path.join(projectRoot, 'assets/scripts/MainApp.ts'),
        'utf8',
    );
    assert.match(mainApp, /RESOURCE_INSUFFICIENT/);
    assert.match(mainApp, /SUPPLY_NOT_READY/);
    assert.match(mainApp, /COMMANDER_MAX_LEVEL/);
    assert.match(mainApp, /showRewards/);

    console.log('主城维修、补给、升级规则校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
