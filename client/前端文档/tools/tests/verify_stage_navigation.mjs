import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
    existsSync,
    mkdtempSync,
    readFileSync,
    rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-stage-navigation-'));
const runtimeCopy = path.join(output, 'p0-highway-checkpoint.runtime.json');
const stagePath = path.join(
    projectRoot,
    'assets/resources/config/stages/p0-01-highway-checkpoint.json',
);
const tmxPath = path.join(
    projectRoot,
    'assets/resources/maps/p0-highway-checkpoint/p0-highway-checkpoint.tmx',
);
const runtimePath = path.join(
    projectRoot,
    'assets/resources/maps/p0-highway-checkpoint/p0-highway-checkpoint.runtime.json',
);

try {
    execFileSync('python3', [
        path.join(clientRoot, '前端文档/tools/maps/compile_stage_map.py'),
        stagePath,
        tmxPath,
        runtimeCopy,
    ], { stdio: 'inherit' });
    assert.deepEqual(
        JSON.parse(readFileSync(runtimeCopy, 'utf8')),
        JSON.parse(readFileSync(runtimePath, 'utf8')),
        '提交的运行时地图必须与 TMX 编译结果一致',
    );

    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/BattleManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/StageManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/NavigationManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { StageManager } = require(path.join(output, 'managers/StageManager.js'));
    const { NavigationManager } = require(path.join(output, 'managers/NavigationManager.js'));
    const { BattleManager } = require(path.join(output, 'managers/BattleManager.js'));
    const stageJson = JSON.parse(readFileSync(stagePath, 'utf8'));
    const runtimeJson = JSON.parse(readFileSync(runtimePath, 'utf8'));
    const stage = StageManager.create(stageJson, runtimeJson);

    assert.equal(stage.playerRoles.length, 8);
    assert.equal(stage.waves.length, 3);
    assert.deepEqual(stage.waves.map((wave) => wave.roles.length), [4, 5, 6]);
    assert.equal(stage.map.elements.length, 19);
    assert.equal(
        stage.map.elements.filter((element) => element.collision).length,
        7,
    );
    assert.equal(
        stage.map.elements.filter((element) => element.layer === 'props').length,
        12,
    );
    const visibleElements = stage.map.elements.filter((element) => element.visible);
    assert.equal(visibleElements.length, 16);
    assert.ok(
        visibleElements.every((element) => element.sprite.endsWith('/spriteFrame')),
        '所有可见地图元素都必须绑定 SpriteFrame',
    );
    for (const element of visibleElements) {
        const spritePath = path.join(
            projectRoot,
            'assets/resources',
            element.sprite.replace(/\/spriteFrame$/, '.png'),
        );
        assert.ok(existsSync(spritePath), `地图元素图片必须存在：${element.sprite}`);
    }
    assert.ok(stage.marker('player_spawn').x < -250);
    assert.ok(stage.marker('player_spawn').y < -200);
    assert.ok(stage.marker('boss_spawn').x > 350);
    assert.ok(stage.marker('boss_spawn').y > 180);

    const realNavigation = new NavigationManager(stage);
    assert.ok(realNavigation.walkableCellCount > 500);
    assert.ok(realNavigation.walkableCellCount < realNavigation.cellCount);
    for (const marker of [
        'player_spawn',
        'wave_1_spawn',
        'wave_2_spawn',
        'wave_3_spawn',
        'boss_spawn',
        'extract_main',
    ]) {
        const point = stage.marker(marker);
        assert.ok(
            realNavigation.isPointWalkable(point, 8),
            `标记 ${marker} 必须位于可行走区域`,
        );
    }

    const wallMap = {
        version: '1.0.0',
        stageId: 'flow-test',
        mapId: 'flow-test',
        source: { width: 200, height: 200 },
        world: {
            width: 200,
            height: 200,
            minX: -100,
            minY: -100,
            maxX: 100,
            maxY: 100,
        },
        markers: {
            player_spawn: {
                id: '1',
                name: 'player_spawn',
                type: 'spawn',
                x: -80,
                y: 0,
                width: 0,
                height: 0,
            },
            player_command: {
                id: '2',
                name: 'player_command',
                type: 'command',
                x: -60,
                y: 0,
                width: 0,
                height: 0,
            },
            wave_1_spawn: {
                id: '3',
                name: 'wave_1_spawn',
                type: 'spawn',
                x: 80,
                y: 0,
                width: 0,
                height: 0,
            },
            wave_2_spawn: {
                id: '4',
                name: 'wave_2_spawn',
                type: 'spawn',
                x: 80,
                y: 20,
                width: 0,
                height: 0,
            },
            wave_3_spawn: {
                id: '5',
                name: 'wave_3_spawn',
                type: 'spawn',
                x: 80,
                y: -20,
                width: 0,
                height: 0,
            },
            boss_spawn: {
                id: '6',
                name: 'boss_spawn',
                type: 'spawn',
                x: 82,
                y: 0,
                width: 0,
                height: 0,
            },
        },
        obstacles: [{
            id: 'wall',
            name: 'wall',
            type: 'building',
            x: 0,
            y: 0,
            width: 20,
            height: 160,
        }],
        elements: [{
            id: 'wall',
            name: 'wall',
            type: 'building',
            layer: 'collision',
            x: 0,
            y: 0,
            width: 20,
            height: 160,
            rotation: 0,
            prefab: '',
            sprite: '',
            collision: true,
            visible: false,
        }],
        terrainAreas: [],
        routes: {
            route: {
                id: 'route',
                name: 'route',
                type: 'patrol',
                points: [{ x: 80, y: 0 }, { x: 80, y: 20 }],
            },
        },
    };
    const wallStageJson = {
        version: 'test',
        stageId: 'flow-test',
        displayName: 'Flow Test',
        mapId: 'flow-test',
        world: { width: 200, height: 200 },
        navigation: {
            cellSize: 10,
            agentRadius: 2,
            defaultCost: 1,
            maxFlowCache: 4,
        },
        player: {
            spawn: 'player_spawn',
            commandPost: 'player_command',
            squad: [{ role: 'ASSAULT', count: 1 }],
        },
        waves: [
            { id: 'wave-1', spawn: 'wave_1_spawn', route: 'route', roles: ['ASSAULT'] },
            { id: 'wave-2', spawn: 'wave_2_spawn', route: 'route', roles: ['ASSAULT'] },
            { id: 'wave-3', spawn: 'wave_3_spawn', route: 'route', roles: ['ASSAULT'] },
        ],
        boss: { spawn: 'boss_spawn', route: 'route' },
    };
    const wallStage = StageManager.create(wallStageJson, wallMap);
    const wallNavigation = new NavigationManager(wallStage);
    const start = { x: -80, y: 0 };
    const target = { x: 80, y: 0 };
    assert.equal(wallNavigation.lineWalkable(start, target), false);
    const firstDirection = wallNavigation.directionTo(start, target);
    assert.ok(firstDirection, '流场必须绕过墙体');
    assert.ok(Math.abs(firstDirection.y) > 0.1, '流场方向必须朝墙外绕行');

    let navigationTicks = 0;
    while (Math.hypot(start.x - target.x, start.y - target.y) > 6 && navigationTicks < 300) {
        const moved = wallNavigation.moveTowards(start, target, 2, 2);
        assert.equal(moved, true, '流场单位不能在墙前卡死');
        assert.equal(wallNavigation.isPointWalkable(start, 2), true);
        navigationTicks += 1;
    }
    assert.ok(navigationTicks < 300, '流场必须到达墙体另一侧');
    assert.ok(wallNavigation.flowCacheSize > 0);

    const movedWallMap = JSON.parse(JSON.stringify(wallMap));
    movedWallMap.elements[0].x = 40;
    const movedWallStage = StageManager.create(wallStageJson, movedWallMap);
    const movedWallNavigation = new NavigationManager(movedWallStage);
    assert.equal(
        movedWallNavigation.isPointWalkable({ x: 0, y: 0 }, 2),
        true,
        '移动元素配置后初始化导航，旧位置必须恢复可通行',
    );
    assert.equal(
        movedWallNavigation.isPointWalkable({ x: 40, y: 0 }, 2),
        false,
        '导航必须使用元素配置的新位置',
    );

    const battle = new BattleManager('CAMPAIGN', undefined, stage);
    const field = battle.battlefield;
    const player = field.units.get('P-COMMANDER');
    assert.ok(Math.abs(player.position.x - stage.marker('player_spawn').x) < 1);
    assert.ok(Math.abs(player.position.y - stage.marker('player_spawn').y) < 1);
    assert.equal(field.aliveCount('ENEMY'), 4);
    const firstPatrol = field.units.get('E-W1-01');
    assert.equal(firstPatrol.routeId, 'patrol_route_1');
    assert.ok(field.routeFor(firstPatrol), '敌人必须绑定 TMX 巡逻路线');
    battle.update(1 / 15);

    let ticks = 0;
    for (; ticks < 15 * 240 && !battle.result; ticks += 1) {
        battle.update(1 / 15);
        for (const unit of battle.battlefield.aliveUnits) {
            assert.ok(
                battle.navigationManager.isPointWalkable(unit.position, unit.radius),
                `${unit.id} 进入了不可行走区域`,
            );
        }
    }
    const commander = field.units.get('P-COMMANDER');
    const targetEnemy = field.aliveUnits.find(
        (unit) => unit.faction === 'ENEMY',
    );
    const navigation = battle.navigationManager;
    assert.ok(
        battle.result,
        `配置驱动战役必须在 240 秒内结束：${JSON.stringify({
            elapsedSeconds: field.elapsedSeconds,
            waveNumber: field.waveNumber,
            waveState: field.waveState,
            waveCountdown: field.waveCountdown,
            commanderNavigation: commander && targetEnemy && navigation
                ? {
                    direction: navigation.directionTo(
                        commander.position,
                        targetEnemy.position,
                        commander.radius,
                    ),
                    lineWalkable: navigation.lineWalkable(
                        commander.position,
                        targetEnemy.position,
                        commander.radius,
                    ),
                    commanderWalkable: navigation.isPointWalkable(
                        commander.position,
                        commander.radius,
                    ),
                    targetWalkable: navigation.isPointWalkable(
                        targetEnemy.position,
                        commander.radius,
                    ),
                }
                : null,
            playerAlive: field.aliveUnits.filter((unit) => unit.faction === 'PLAYER').length,
            enemyAlive: field.aliveUnits.filter((unit) => unit.faction === 'ENEMY').length,
            players: field.aliveUnits
                .filter((unit) => unit.faction === 'PLAYER')
                .map((unit) => ({
                    id: unit.id,
                    role: unit.role,
                    hp: Math.round(unit.hp),
                    state: unit.state,
                    x: Math.round(unit.position.x),
                    y: Math.round(unit.position.y),
                    targetId: unit.targetId,
                })),
            enemies: field.aliveUnits
                .filter((unit) => unit.faction === 'ENEMY')
                .slice(0, 8)
                .map((unit) => ({
                    id: unit.id,
                    role: unit.role,
                    hp: Math.round(unit.hp),
                    state: unit.state,
                    x: Math.round(unit.position.x),
                    y: Math.round(unit.position.y),
                    targetId: unit.targetId,
                })),
        })}`,
    );
    console.log(
        `TMX / Stage / Flow Field 校验通过；战役 ${battle.result.winner}，`
        + `${battle.result.durationSeconds.toFixed(1)} 秒`,
    );
} finally {
    rmSync(output, { recursive: true, force: true });
}
