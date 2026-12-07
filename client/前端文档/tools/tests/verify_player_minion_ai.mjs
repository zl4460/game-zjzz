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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-ai-test-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/BattleAiManager.ts'),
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
        BattleAiManager,
        PLAYER_MINION_FOLLOW_RANGE,
        PLAYER_MINION_ALERT_RANGE,
    } = require(path.join(output, 'managers/BattleAiManager.js'));
    const { BattlefieldModel } = require(path.join(output, 'models/BattlefieldModel.js'));
    const { BattleUnitModel } = require(path.join(output, 'models/BattleUnitModel.js'));
    const { BattleQueryManager } = require(path.join(output, 'managers/BattleQueryManager.js'));
    const { FormationManager } = require(path.join(output, 'managers/FormationManager.js'));

    assert.equal(PLAYER_MINION_FOLLOW_RANGE, 400);
    assert.equal(PLAYER_MINION_ALERT_RANGE, 800);

    const unit = (id, faction, role, x, y) => new BattleUnitModel({
        id,
        faction,
        role,
        displayName: id,
        x,
        y,
        maxHp: 1000,
        armor: 0,
        attack: 10,
        attackRange: 210,
        moveSpeed: 100,
        aggroRange: 260,
        attackInterval: 1,
        radius: 8,
        initialCooldown: 0,
    });

    const scene = () => {
        const field = new BattlefieldModel();
        const commander = unit('P-COMMANDER', 'PLAYER', 'COMMANDER', 0, 0);
        const minion = unit('P-MINION-01', 'PLAYER', 'ASSAULT', 0, 100);
        const enemy = unit('E-MINION-01', 'ENEMY', 'ASSAULT', 900, 0);
        for (const item of [commander, minion, enemy]) {
            field.units.set(item.id, item);
        }
        const query = new BattleQueryManager();
        const formation = new FormationManager();
        const squads = formation.createSquads([...field.units.values()]);
        for (const [id, squad] of squads) {
            field.squads.set(id, squad);
        }
        formation.assignInitialPositions([...field.units.values()]);
        query.rebuild(field.aliveUnits);
        return {
            field,
            commander,
            minion,
            enemy,
            ai: new BattleAiManager(query, formation),
        };
    };

    {
        const { field, minion, ai } = scene();
        minion.position = { x: 500, y: 0 };
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.equal(minion.targetId, null, '800 外目标不应进入警戒');
        assert.equal(minion.state, 'MOVE', '超出 400 跟随范围后必须归队');
    }

    {
        const { field, commander, minion, enemy, ai } = scene();
        minion.position = { x: 300, y: 0 };
        enemy.position = { x: 500, y: 0 };
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.equal(minion.targetId, enemy.id, '玩家主机甲 800 警戒内的敌人应优先攻击');
        assert.equal(minion.state, 'ATTACK');
        assert.ok(commander.distanceTo(enemy) < PLAYER_MINION_ALERT_RANGE);
    }

    {
        const { field, minion, enemy, ai } = scene();
        enemy.position = { x: 850, y: 0 };
        minion.targetId = enemy.id;
        minion.position = { x: 100, y: 0 };
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.equal(minion.targetId, null, '敌人离开 800 警戒范围后应脱战');
        assert.equal(minion.state, 'MOVE', '脱战后应回到矩阵待机位');
    }

    {
        const { field, minion, enemy, ai } = scene();
        enemy.position = { x: 500, y: 0 };
        minion.targetId = enemy.id;
        minion.position = { x: 820, y: 0 };
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.equal(minion.targetId, null, '小兵离开 800 警戒范围后应清除目标');
        assert.equal(minion.state, 'MOVE');
    }

    {
        const { field, minion, enemy, ai } = scene();
        minion.position = { x: 100, y: 0 };
        enemy.position = { x: 500, y: 0 };
        minion.targetId = enemy.id;
        enemy.state = 'DEAD';
        minion.actionLockSeconds = 0.8;
        const before = { ...minion.position };
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.deepEqual(minion.position, before, '激光释放期间不得移动或归队');
        assert.equal(minion.targetId, enemy.id, '激光释放期间不得切换目标');
        assert.equal(minion.state, 'ATTACK');
    }

    console.log('玩家小兵 400 跟随 / 800 警戒 / 脱战归队逻辑校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
