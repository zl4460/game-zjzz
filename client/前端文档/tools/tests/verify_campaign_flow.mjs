import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-campaign-test-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/BattleManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { BattleManager } = require(path.join(output, 'managers/BattleManager.js'));
    const battle = new BattleManager('CAMPAIGN');
    const field = battle.battlefield;

    assert.equal(field.mode, 'CAMPAIGN');
    assert.equal(field.waveNumber, 1);
    assert.equal(field.aliveCount('PLAYER'), 9);
    assert.equal(field.aliveCount('ENEMY'), 4);
    assert.deepEqual(
        [...new Set(
            [...field.units.values()]
                .filter((unit) => unit.faction === 'ENEMY')
                .map((unit) => unit.role),
        )].sort(),
        ['ASSAULT', 'CANNON', 'LASER', 'MISSILE'],
    );
    assert.equal(
        field.units.get('P-COMMANDER').weapons[0].definition.kind,
        'ENERGY',
    );
    assert.equal(
        field.units.get('E-COMMANDER')?.weapons?.[0]?.definition.kind ?? null,
        null,
        '第一波不应提前生成敌方主机甲',
    );

    const loadoutBattle = new BattleManager('CAMPAIGN', {
        selection: {
            core: 'core-r2',
            upper: 'upper-heavy',
            lower: 'lower-track',
            primaryWeapon: 'weapon-cannon',
            secondaryWeapon: 'weapon-missile',
            aux: 'aux-repair',
        },
        stats: {
            hp: 369,
            armor: 29,
            mass: 142,
            speed: 3.2,
            firepower: 82,
            energyCapacity: 65,
            energyDemand: 32,
        },
    });
    const loadedCommander = loadoutBattle.battlefield.units.get('P-COMMANDER');
    assert.equal(loadedCommander.maxHp, 4661);
    assert.equal(loadedCommander.armor, 32);
    assert.equal(loadedCommander.appearance.lower, 'lower-track');

    const killAllEnemies = () => {
        for (const unit of field.units.values()) {
            if (unit.faction === 'ENEMY' && unit.alive) {
                unit.state = 'DEAD';
                unit.hp = 0;
            }
        }
    };

    killAllEnemies();
    battle.update(1 / 15);
    assert.equal(field.waveState, 'CLEARED');
    for (let index = 0; index < 30; index += 1) {
        battle.update(1 / 15);
    }
    assert.equal(field.waveNumber, 2);
    assert.equal(field.aliveCount('ENEMY'), 5);

    killAllEnemies();
    battle.update(1 / 15);
    for (let index = 0; index < 30; index += 1) {
        battle.update(1 / 15);
    }
    assert.equal(field.waveNumber, 3);
    assert.equal(field.aliveCount('ENEMY'), 7);
    assert.equal(
        field.units.get('E-COMMANDER').weapons[0].definition.kind,
        'FLAME',
    );

    killAllEnemies();
    battle.update(1 / 15);
    assert.equal(field.waveState, 'BOSS');
    const boss = field.units.get('E-BOSS');
    assert.ok(boss, '第三波结束后应生成独立 Boss');
    assert.equal(boss.role, 'BOSS');
    assert.equal(boss.weapons.length, 2, 'Boss 应演示多武器实体的能力');

    boss.state = 'DEAD';
    field.units.get('E-COMMANDER').state = 'DEAD';
    battle.update(1 / 15);
    assert.equal(field.result?.winner, 'PLAYER');
    assert.equal(field.waveState, 'VICTORY');

    const autoBattle = new BattleManager('CAMPAIGN');
    for (let tick = 0; tick < 15 * 240 && !autoBattle.result; tick += 1) {
        autoBattle.update(1 / 15);
    }
    if (!autoBattle.result) {
        console.log([...autoBattle.battlefield.units.values()]
            .filter((unit) => unit.alive)
            .map((unit) => ({
                id: unit.id,
                state: unit.state,
                position: unit.position,
                targetId: unit.targetId,
            })));
    }
    assert.ok(autoBattle.result, '自动战斗应在 240 秒内结束，不能波次卡死');
    console.log(
        `自动战役结果：${autoBattle.result.winner}，`
        + `${autoBattle.result.durationSeconds.toFixed(1)} 秒，`
        + `最终波次 ${autoBattle.battlefield.waveState}`,
    );
    console.log('三波战役、敌方主机甲火焰弹和独立 Boss 流程校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
