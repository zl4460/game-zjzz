#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const toolsRoot = import.meta.dirname;
const clientRoot = path.resolve(toolsRoot, '../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const resourcesRoot = path.join(projectRoot, 'assets/resources');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-p03-balance-'));
const outArg = process.argv.indexOf('--out');
const outputPath = outArg >= 0 ? process.argv[outArg + 1] : null;
const STEP_SECONDS = 1 / 15;
const MAX_SECONDS = 600;
const TARGETS = [
    { id: 'ASSAULT', maxHp: 320, armor: 8 },
    { id: 'CANNON', maxHp: 440, armor: 14 },
    { id: 'BOSS', maxHp: 12000, armor: 32 },
];
let UnitManager;
let CombatManager;
let BattlefieldModel;
let BattleUnitModel;

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/LoadoutCatalogManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/LoadoutRules.ts'),
        path.join(projectRoot, 'assets/scripts/managers/UnitManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/CombatManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { LoadoutCatalogManager } = require(
        path.join(output, 'managers/LoadoutCatalogManager.js'),
    );
    const {
        resolveLoadoutStats,
        validateLoadoutCompatibility,
    } = require(path.join(output, 'managers/LoadoutRules.js'));
    UnitManager = require(
        path.join(output, 'managers/UnitManager.js'),
    ).UnitManager;
    CombatManager = require(
        path.join(output, 'managers/CombatManager.js'),
    ).CombatManager;
    BattlefieldModel = require(
        path.join(output, 'models/BattlefieldModel.js'),
    ).BattlefieldModel;
    BattleUnitModel = require(
        path.join(output, 'models/BattleUnitModel.js'),
    ).BattleUnitModel;

    const catalog = new LoadoutCatalogManager();
    catalog.load(loadJson('config/loadout.p0.json'));
    const reports = [];
    for (const armor of catalog.allArmors) {
        for (const weapon of catalog.allWeapons) {
            const effective = resolveLoadoutStats(armor, weapon, {
                slotLevels: { armor: 1, weapon: 1 },
                itemSockets: {},
            });
            const issues = validateLoadoutCompatibility(
                armor,
                weapon,
                effective.armor,
            );
            if (issues.length > 0) {
                continue;
            }
            const input = { armor, weapon, effective };
            const targets = TARGETS.map((target) => duel(input, target));
            reports.push(summarize(armor, weapon, effective, targets));
        }
    }

    reports.sort((left, right) => (
        left.averageKillSeconds - right.averageKillSeconds
        || left.bossKillSeconds - right.bossKillSeconds
    ));
    console.log(
        'armor'.padEnd(22)
        + 'weapon'.padEnd(25)
        + 'avgSec  cannon  boss   shots  energyWait  minEnergy  damage',
    );
    if (process.argv.includes('--check')) {
        verifyBalance(reports);
    }
    for (const report of reports) {
        console.log(
            report.armorId.padEnd(22)
            + report.weaponId.padEnd(25)
            + String(report.averageKillSeconds.toFixed(1)).padStart(6)
            + `  ${report.cannonKillSeconds.toFixed(2).padStart(6)}`
            + `  ${report.bossKillSeconds.toFixed(1).padStart(6)}`
            + `  ${report.averageShotsFired.toFixed(1).padStart(5)}`
            + `  ${report.averageEnergyBlockedSeconds.toFixed(1).padStart(10)}s`
            + `  ${report.averageMinimumEnergyRatio.toFixed(2).padStart(9)}`
            + `  ${report.averageOutgoingDamage.toFixed(0).padStart(7)}`,
        );
    }
    if (outputPath) {
        const absolute = path.resolve(process.cwd(), outputPath);
        writeFileSync(
            absolute,
            JSON.stringify({
                schemaVersion: 1,
                generatedAt: new Date().toISOString(),
                stepSeconds: STEP_SECONDS,
                maxSeconds: MAX_SECONDS,
                targets: TARGETS,
                reports,
            }, null, 2) + '\n',
        );
        console.log(`written: ${absolute}`);
    }
} finally {
    rmSync(output, { recursive: true, force: true });
}

function duel(input, targetDefinition) {
    const { armor, weapon, effective } = input;
    const units = new UnitManager();
    const commander = units.createCampaignPlayerArmy({
        loadoutCombat: input,
    })[0];
    const target = new BattleUnitModel({
        id: `E-${targetDefinition.id}`,
        faction: 'ENEMY',
        role: targetDefinition.id === 'BOSS' ? 'BOSS' : 'CANNON',
        displayName: targetDefinition.id,
        x: Math.max(40, effective.weapon.attackRange - 20),
        y: 0,
        maxHp: targetDefinition.maxHp,
        armor: targetDefinition.armor,
        attack: 1,
        attackRange: 1,
        moveSpeed: 0,
        aggroRange: 0,
        attackInterval: 10,
        radius: targetDefinition.id === 'BOSS' ? 24 : 10,
        initialCooldown: 999,
    });
    const field = new BattlefieldModel();
    commander.position = { x: 0, y: 0 };
    commander.targetId = target.id;
    commander.weapons[0].cooldown = 0;
    field.units.set(commander.id, commander);
    field.units.set(target.id, target);
    const combat = new CombatManager();
    let elapsed = 0;
    while (target.alive && elapsed < MAX_SECONDS) {
        combat.update(field, STEP_SECONDS);
        elapsed += STEP_SECONDS;
    }
    return {
        targetId: targetDefinition.id,
        targetMaxHp: targetDefinition.maxHp,
        targetArmor: targetDefinition.armor,
        killed: !target.alive,
        killSeconds: round2(Math.min(elapsed, MAX_SECONDS)),
        shotsFired: commander.loadoutCombat.telemetrySnapshot().shotsFired,
        telemetry: commander.loadoutCombat.telemetrySnapshot(),
    };
}

function summarize(armor, weapon, effective, targets) {
    const boss = targets.find((target) => target.targetId === 'BOSS');
    const cannon = targets.find((target) => target.targetId === 'CANNON');
    return {
        armorId: armor.id,
        armorName: armor.name,
        weaponId: weapon.id,
        weaponName: weapon.name,
        maxHp: effective.armor.maxHp,
        armorRating: effective.armor.armorRating,
        moveSpeed: effective.armor.moveSpeed,
        energyCapacity: effective.armor.energyCapacity,
        energyRegen: effective.armor.energyRegen,
        averageKillSeconds: average(
            targets.map((target) => target.killSeconds),
        ),
        cannonKillSeconds: cannon.killSeconds,
        bossKillSeconds: boss.killSeconds,
        averageShotsFired: average(
            targets.map((target) => target.shotsFired),
        ),
        averageEnergyBlockedSeconds: average(
            targets.map(
                (target) => target.telemetry.energyBlockedSeconds,
            ),
        ),
        averageMinimumEnergyRatio: average(
            targets.map(
                (target) => target.telemetry.minimumEnergyRatio,
            ),
        ),
        averageOutgoingDamage: average(
            targets.map((target) => target.telemetry.outgoingDamage),
        ),
        targets,
    };
}

function verifyBalance(reports) {
    const get = (armorId, weaponId) => {
        const report = reports.find((candidate) => (
            candidate.armorId === armorId
            && candidate.weaponId === weaponId
        ));
        assert.ok(report, `缺少组合：${armorId} + ${weaponId}`);
        return report;
    };
    const breaker = get('armor-track-bulwark', 'weapon-energy-breaker');
    const bulwarkLaser = get('armor-track-bulwark', 'weapon-laser-helix');
    const wheelLaser = get('armor-wheel-dart', 'weapon-laser-helix');
    const wheelVulcan = get('armor-wheel-dart', 'weapon-autocannon-vulcan');
    const hoverLaser = get('armor-hover-kite', 'weapon-laser-helix');
    const hoverRail = get('armor-hover-kite', 'weapon-cannon-rail');
    const hoverCannon = get('armor-hover-kite', 'weapon-cannon-test');

    assert.ok(
        breaker.averageKillSeconds < bulwarkLaser.averageKillSeconds,
        '破城能量炮必须仍保有重装爆发位',
    );
    assert.ok(
        wheelLaser.averageKillSeconds < wheelVulcan.averageKillSeconds,
        '轮式棱镜激光应形成短战爆发优势',
    );
    assert.ok(
        wheelLaser.averageEnergyBlockedSeconds > 10,
        '轮式棱镜激光必须显著受能量限制',
    );
    assert.ok(
        hoverLaser.averageEnergyBlockedSeconds > 50,
        '低回能悬浮携带激光必须产生明显空能墙',
    );
    assert.ok(
        hoverRail.averageKillSeconds < hoverCannon.averageKillSeconds,
        '悬浮应能通过磁轨炮获得稳定标准承载输出',
    );
}

function loadJson(relativePath) {
    return JSON.parse(readFileSync(
        path.join(resourcesRoot, relativePath),
        'utf8',
    ));
}

function average(values) {
    if (values.length === 0) {
        return 0;
    }
    return round2(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function round2(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}
