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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-formation-test-'));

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
    const { BattleAiManager } = require(
        path.join(output, 'managers/BattleAiManager.js'),
    );
    const { BattlefieldModel } = require(
        path.join(output, 'models/BattlefieldModel.js'),
    );
    const { BattleUnitModel } = require(
        path.join(output, 'models/BattleUnitModel.js'),
    );
    const { BattleQueryManager } = require(
        path.join(output, 'managers/BattleQueryManager.js'),
    );
    const { FormationManager } = require(
        path.join(output, 'managers/FormationManager.js'),
    );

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

    const createScene = (minionPositions = [[300, 0]], enemyPositions = [[700, 0]]) => {
        const field = new BattlefieldModel();
        const commander = unit('P-COMMANDER', 'PLAYER', 'COMMANDER', 0, 0);
        const minions = minionPositions.map(([x, y], index) => unit(
            `P-MINION-${String(index + 1).padStart(2, '0')}`,
            'PLAYER',
            'ASSAULT',
            x,
            y,
        ));
        const enemies = enemyPositions.map(([x, y], index) => unit(
            `E-MINION-${String(index + 1).padStart(2, '0')}`,
            'ENEMY',
            'ASSAULT',
            x,
            y,
        ));
        for (const item of [commander, ...minions, ...enemies]) {
            field.units.set(item.id, item);
        }
        const query = new BattleQueryManager();
        const formation = new FormationManager();
        const squads = formation.createSquads([...field.units.values()]);
        for (const [id, squad] of squads) {
            field.squads.set(id, squad);
        }
        query.rebuild(field.aliveUnits);
        return {
            field,
            commander,
            minions,
            enemies,
            query,
            ai: new BattleAiManager(query, formation),
        };
    };

    {
        const { field, minions, enemies, query, ai } = createScene(
            [[500, 0]],
            [[250, 0]],
        );
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.equal(minions[0].targetId, enemies[0].id, '跟随应接敌');
        assert.equal(minions[0].state, 'MOVE', '跟随应追击警戒目标');
        assert.notEqual(minions[0].position.x, 300);
        query.rebuild(field.aliveUnits);
    }

    {
        const { field, minions, enemies, query, ai } = createScene();
        const holdPosition = { ...minions[0].position };
        ai.setPlayerCommand(field, 'HOLD');
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.equal(minions[0].targetId, null, '驻守不应追击射程外目标');
        assert.equal(minions[0].state, 'IDLE');
        assert.deepEqual(minions[0].position, holdPosition, '驻守位置必须保持不变');

        enemies[0].position = { x: 450, y: 0 };
        query.rebuild(field.aliveUnits);
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.equal(minions[0].targetId, enemies[0].id, '驻守应还击射程内目标');
        assert.equal(minions[0].state, 'ATTACK');
        assert.deepEqual(minions[0].position, holdPosition, '还击时仍应原地驻守');
    }

    {
        const { field, minions, enemies, query, ai } = createScene();
        ai.setPlayerCommand(field, 'FOCUS');
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.ok(enemies.some((enemy) => enemy.id === minions[0].targetId));
        assert.equal(minions[0].state, 'MOVE', '集火目标在射程外时应接近');
        query.rebuild(field.aliveUnits);
    }

    {
        const { field, minions, enemies, query, ai } = createScene([
            [300, 0],
            [300, 100],
        ], [
            [650, 100],
            [700, 0],
        ]);
        ai.setPlayerCommand(field, 'FOCUS');
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.equal(
            minions[0].targetId,
            minions[1].targetId,
            '集火指令下所有小兵必须锁定同一目标',
        );
        assert.ok(
            enemies.some((enemy) => enemy.id === minions[0].targetId),
            '集火目标必须来自当前警戒敌人',
        );
        query.rebuild(field.aliveUnits);
    }

    {
        const { field, minions, enemies, query, ai } = createScene();
        const start = { ...minions[0].position };
        ai.setPlayerCommand(field, 'RALLY');
        ai.update(field, 1 / 15, 'P-COMMANDER');
        assert.equal(minions[0].targetId, null, '集结期间应忽略警戒目标');
        assert.equal(minions[0].state, 'MOVE', '集结期间应返回阵型点');
        assert.notDeepEqual(minions[0].position, start);
        assert.ok(minions[0].position.x < start.x, '集结应向主机甲后方移动');
        assert.ok(minions[0].position.y > start.y, '集结应回到矩阵阵型槽位');

        for (let tick = 0; tick < 120; tick += 1) {
            query.rebuild(field.aliveUnits);
            ai.update(field, 1 / 15, 'P-COMMANDER');
        }
        assert.equal(minions[0].state, 'IDLE', '抵达集结阵型点后应待命');
    }

    console.log('跟随 / 集火 / 驻守 / 集结四种编队指令行为校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
