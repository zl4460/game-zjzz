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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-battle-telemetry-'));

function closeTo(actual, expected, message, epsilon = 0.001) {
    assert.ok(
        Math.abs(actual - expected) < epsilon,
        `${message}：期望 ${expected}，实际 ${actual}`,
    );
}

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/LoadoutCatalogManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/LoadoutRules.ts'),
        path.join(projectRoot, 'assets/scripts/managers/BattleTelemetryStore.ts'),
        path.join(projectRoot, 'assets/scripts/models/LoadoutCombatModel.ts'),
        path.join(projectRoot, 'assets/scripts/models/BattleResultModel.ts'),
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
    const { resolveLoadoutStats } = require(
        path.join(output, 'managers/LoadoutRules.js'),
    );
    const { LoadoutCombatModel } = require(
        path.join(output, 'models/LoadoutCombatModel.js'),
    );
    const { BattleResultModel } = require(
        path.join(output, 'models/BattleResultModel.js'),
    );
    const {
        BattleTelemetryStore,
        createBattleTelemetryReport,
    } = require(path.join(output, 'managers/BattleTelemetryStore.js'));

    const catalog = new LoadoutCatalogManager();
    catalog.load(JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/loadout.p0.json'),
        'utf8',
    )));
    const armor = catalog.findArmor('armor-track-badger');
    const weapon = catalog.findWeapon('weapon-laser-helix');
    assert.ok(armor);
    assert.ok(weapon);
    const effective = resolveLoadoutStats(armor, weapon, {
        slotLevels: { armor: 3, weapon: 2 },
        itemSockets: {},
    });
    const combat = new LoadoutCombatModel({ armor, weapon, effective });

    combat.setMovementVector(0, 1);
    combat.recordMovement(120, 24);
    assert.equal(combat.beginShot(), 1);
    combat.recordEnergyBlocked(2.5);
    combat.tick(1);
    combat.recordOutgoingDamage(117.5);
    closeTo(combat.mitigateIncomingDamage(50, 0, -Math.PI / 2), 33.38, '正面伤害');
    closeTo(combat.mitigateIncomingDamage(50, 0, Math.PI), 35.32, '侧面伤害');
    closeTo(combat.mitigateIncomingDamage(50, 0, Math.PI / 2), 36.59, '背面伤害');

    const snapshot = combat.telemetrySnapshot();
    assert.equal(snapshot.shotsFired, 1);
    closeTo(snapshot.energySpent, 8, '记录单发耗能');
    closeTo(snapshot.energyBlockedSeconds, 2.5, '记录空能等待');
    assert.ok(snapshot.averageEnergyRatio <= 1);
    assert.ok(snapshot.minimumEnergyRatio < 1);
    closeTo(snapshot.outgoingDamage, 117.5, '记录有效输出');
    closeTo(snapshot.movementDistance, 120, '记录移动距离');
    closeTo(snapshot.movingSeconds, 24, '记录移动时间');
    assert.equal(snapshot.incomingHits.front, 1);
    assert.equal(snapshot.incomingHits.side, 1);
    assert.equal(snapshot.incomingHits.rear, 1);
    closeTo(snapshot.incomingDamage.front, 33.38, '记录正面承伤');
    closeTo(snapshot.incomingDamage.side, 35.32, '记录侧面承伤');
    closeTo(snapshot.incomingDamage.rear, 36.59, '记录背面承伤');

    const profile = {
        armorId: armor.id,
        weaponId: weapon.id,
        slotLevels: { armor: 3, weapon: 2 },
        itemSockets: {
            [armor.id]: ['chip-armor-hp-common', null],
            [weapon.id]: [null, 'chip-weapon-rate-fine'],
        },
        wallet: { metal: 100, crystal: 10 },
        calibrationChips: 9,
        chipInventory: {},
        unlockedItemIds: [armor.id, weapon.id],
        equipmentLockReasons: {},
        blueprint: null,
    };
    const report = createBattleTelemetryReport({
        stageId: 'p1-02-supply-recovery',
        result: new BattleResultModel('ENEMY', '主机甲被击毁', 92.345, 8, 2),
        waveReached: 0,
        bossDefeated: false,
        profile,
        hpRemaining: -0.2,
        maxHp: 1000,
        shieldRemaining: 20,
        kills: 8,
        combat: snapshot,
    });
    assert.equal(report.loadout.armorId, armor.id);
    assert.equal(report.loadout.weaponId, weapon.id);
    assert.deepEqual(report.loadout.armorChips, [
        'chip-armor-hp-common',
        null,
    ]);
    assert.equal(report.result.durationSeconds, 92.35);
    assert.equal(report.unit.hpRemaining, 0);
    assert.equal(report.unit.kills, 8);

    const values = new Map();
    const storage = {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
    };
    const store = new BattleTelemetryStore(storage, 'telemetry-test', 1);
    store.append(report);
    store.append({ ...report, stageId: 'second-report' });
    const stored = store.load();
    assert.equal(stored.length, 1, '本地采样必须限制数量，避免无限增长');
    assert.equal(stored[0].stageId, 'second-report');

    console.log('战斗遥测采样、方向承伤、空能等待与本地截断校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
