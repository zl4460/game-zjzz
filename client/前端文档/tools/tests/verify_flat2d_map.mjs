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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-flat2d-map-'));
const stagePath = path.join(
    projectRoot,
    'assets/resources/config/stages/mission-v1/chapter-1-01-highway-checkpoint.json',
);
const tmxPath = path.join(
    projectRoot,
    'assets/resources/maps/p0-highway-checkpoint-2d/p0-highway-checkpoint-2d.tmx',
);
const runtimePath = path.join(
    projectRoot,
    'assets/resources/maps/p0-highway-checkpoint-2d/chapter-1-01.runtime.json',
);
const groundPath = path.join(
    projectRoot,
    'assets/resources/maps/p0-highway-checkpoint-2d/ground.jpg',
);
const runtimeCopy = path.join(output, 'flat2d.runtime.json');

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
        '提交的 2D 运行时地图必须与 TMX 编译结果一致',
    );

    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/MissionBattleManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/MissionStageManager.ts'),
        path.join(projectRoot, 'assets/scripts/utils/WorldCamera.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { MissionStageManager } = require(
        path.join(output, 'managers/MissionStageManager.js'),
    );
    const { MissionBattleManager } = require(
        path.join(output, 'managers/MissionBattleManager.js'),
    );
    const {
        cameraCenter,
        worldOffsetForCamera,
    } = require(path.join(output, 'utils/WorldCamera.js'));
    const stageJson = JSON.parse(readFileSync(stagePath, 'utf8'));
    const runtimeJson = JSON.parse(readFileSync(runtimePath, 'utf8'));
    const tmxXml = readFileSync(tmxPath, 'utf8');
    const warTestSource = readFileSync(path.join(
        projectRoot,
        'assets/scripts/views/WarTestView.ts',
    ), 'utf8');
    const stageSource = readFileSync(path.join(
        projectRoot,
        'assets/scripts/managers/StageAssetManager.ts',
    ), 'utf8');
    assert.match(tmxXml, /<map version="1\.0"/, 'TMX 必须保持 Cocos 兼容版本');
    assert.match(warTestSource, /addComponent\(TiledMap\)/);
    assert.match(stageSource, /TiledMapAsset/);
    assert.match(stageSource, /createRuntimeMapFromTiledMap/);
    const mission = MissionStageManager.create(stageJson, runtimeJson);

    assert.equal(mission.map.style, 'flat2d');
    assert.equal(mission.map.artMode, 'baked');
    assert.equal(
        mission.map.ground,
        'maps/p0-highway-checkpoint-2d/ground/spriteFrame',
    );
    assert.ok(existsSync(groundPath), 'Holopix 2D 底图未进入 resources');
    assert.equal(mission.map.world.width, 2048);
    assert.equal(mission.map.world.height, 2048);
    assert.equal(mission.enemyGroups.length, 2);
    assert.equal(mission.map.elements.length, 20);
    assert.equal(
        mission.map.elements.filter((element) => element.collision).length,
        20,
    );
    assert.ok(
        mission.map.elements.every(
            (element) => element.renderMode === 'baked'
                && element.visible === false
                && element.sprite === '',
        ),
        '烘焙地图不得再叠加旧 2D 元素 Sprite',
    );

    const battle = new MissionBattleManager(mission);
    const navigation = battle.navigationManager;
    console.log(`可通行导航格：${navigation.walkableCellCount}/${navigation.cellCount}`);
    assert.ok(navigation.walkableCellCount > 3500);
    assert.ok(navigation.isPointWalkable(battle.stage.marker('player_spawn')));
    assert.equal(
        navigation.isPointWalkable({ x: -559, y: 536.5 }),
        false,
        'Holopix 建筑碰撞体必须参与导航',
    );
    const spawnCamera = cameraCenter(
        battle.stage.marker('player_spawn'),
        mission.map.world,
        1334,
        750,
    );
    assert.equal(spawnCamera.y, -649, '出生点摄像机必须按世界边界回夹');
    const spawnOffset = worldOffsetForCamera(spawnCamera);
    assert.equal(spawnOffset.y, 649, '世界层必须反向平移，使出生点进入视口');

    console.log('Cocos TiledMap、Holopix 2D 底图、对象组、碰撞导航、摄像机和 runtime 一致性校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
