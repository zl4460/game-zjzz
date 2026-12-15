import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-mission-stage-'));
const missionRoot = path.join(
    projectRoot,
    'assets/resources/config/stages/mission-v1',
);
try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/models/MissionStageModel.ts'),
        path.join(projectRoot, 'assets/scripts/managers/MissionStageManager.ts'),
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
        MissionStageManager,
        MissionStageValidationError,
    } = require(path.join(output, 'managers/MissionStageManager.js'));
    const load = (name) => JSON.parse(readFileSync(
        path.join(missionRoot, name),
        'utf8',
    ));
    const runtimeFor = (mission) => JSON.parse(readFileSync(
        path.join(
            projectRoot,
            'assets/resources',
            mission.runtimeMapFile.replace(/\.json$/, '') + '.json',
        ),
        'utf8',
    ));
    const checkpointConfig = load('chapter-1-01-highway-checkpoint.json');
    const relayConfig = load('chapter-1-02-wasteland-relay.json');
    const recoveryConfig = load('chapter-1-03-supply-recovery.json');

    const checkpoint = MissionStageManager.create(
        checkpointConfig,
        runtimeFor(checkpointConfig),
    );
    assert.equal(checkpoint.objectives.length, 2);
    assert.equal(checkpoint.enemyGroups.length, 2);
    assert.equal(checkpoint.deployment.baseCapacity, 12);
    assert.equal(checkpoint.completion.delayMs, 1000);
    assert.equal(checkpoint.completion.requiredObjectives[0], 'clear_checkpoint');

    const relay = MissionStageManager.create(
        relayConfig,
        runtimeFor(relayConfig),
    );
    assert.equal(relay.objectives.length, 3);
    assert.equal(relay.interactables[0].id, 'relay_terminal');
    assert.equal(relay.triggers[0].type, 'ON_ENTER_ZONE');

    const recovery = MissionStageManager.create(
        recoveryConfig,
        runtimeFor(recoveryConfig),
    );
    assert.equal(recovery.interactables.length, 3);
    assert.equal(recovery.enemyGroups.length, 3);
    assert.equal(recovery.objectives.filter((objective) => objective.required).length, 6);

    const defenseConfig = structuredClone(checkpointConfig);
    defenseConfig.objectives = [{
        id: 'hold_checkpoint',
        type: 'DEFEND_TARGET',
        required: true,
        targetId: 'checkpoint_core',
        durationSeconds: 30,
        description: '守住检查站核心',
    }];
    defenseConfig.enemyGroups = [];
    defenseConfig.interactables = [{
        id: 'checkpoint_core',
        markerId: 'checkpoint_gate',
        type: 'RELAY',
        displayName: '检查站核心',
        maxHp: 1800,
        armor: 18,
        radius: 34,
    }];
    defenseConfig.completion.requiredObjectives = ['hold_checkpoint'];
    defenseConfig.failure.protectedTargetIds = ['checkpoint_core'];
    const defense = MissionStageManager.create(
        defenseConfig,
        runtimeFor(defenseConfig),
    );
    assert.equal(defense.objectives[0].durationSeconds, 30);
    assert.equal(defense.interactables[0].maxHp, 1800);
    assert.equal(defense.interactables[0].armor, 18);
    assert.equal(defense.interactables[0].radius, 34);

    const cycle = structuredClone(relayConfig);
    cycle.objectives[0].dependsOn = ['activate_relay'];
    assert.throws(
        () => MissionStageManager.create(cycle, runtimeFor(cycle)),
        (error) => error instanceof MissionStageValidationError
            && error.issues.some((issue) => issue.includes('循环')),
    );

    const missingGroup = structuredClone(checkpointConfig);
    missingGroup.objectives[0].targetId = 'missing_group';
    assert.throws(
        () => MissionStageManager.create(
            missingGroup,
            runtimeFor(missingGroup),
        ),
        (error) => error instanceof MissionStageValidationError
            && error.issues.some((issue) => issue.includes('不存在的敌人组')),
    );

    const missingSpawn = structuredClone(checkpointConfig);
    missingSpawn.enemyGroups[0].spawn = 'missing_spawn';
    assert.throws(
        () => MissionStageManager.create(
            missingSpawn,
            runtimeFor(missingSpawn),
        ),
        (error) => error instanceof MissionStageValidationError
            && error.issues.some((issue) => issue.includes('出生标记不存在')),
    );

    const incomplete = structuredClone(checkpointConfig);
    incomplete.completion.requiredObjectives = [];
    assert.throws(
        () => MissionStageManager.create(incomplete, runtimeFor(incomplete)),
        (error) => error instanceof MissionStageValidationError
            && error.issues.some((issue) => issue.includes('requiredObjectives 必须')),
    );

    const wrongDelay = structuredClone(checkpointConfig);
    wrongDelay.completion.delayMs = 1500;
    assert.throws(
        () => MissionStageManager.create(wrongDelay, runtimeFor(wrongDelay)),
        (error) => error instanceof MissionStageValidationError
            && error.issues.some((issue) => issue.includes('必须为1000')),
    );

    const missingTargetHp = structuredClone(defenseConfig);
    delete missingTargetHp.interactables[0].maxHp;
    assert.throws(
        () => MissionStageManager.create(
            missingTargetHp,
            runtimeFor(missingTargetHp),
        ),
        (error) => error instanceof MissionStageValidationError
            && error.issues.some((issue) => issue.includes('maxHp 必须是正数')),
    );

    const missingDefendDuration = structuredClone(defenseConfig);
    delete missingDefendDuration.objectives[0].durationSeconds;
    assert.throws(
        () => MissionStageManager.create(
            missingDefendDuration,
            runtimeFor(missingDefendDuration),
        ),
        (error) => error instanceof MissionStageValidationError
            && error.issues.some((issue) => issue.includes('durationSeconds 必须是正数')),
    );

    assert.equal(checkpoint.map.style, 'flat2d');
    assert.match(checkpoint.map.ground ?? '', /ground\/spriteFrame$/);

    console.log('任务关卡数据校验通过：独立地图、2D风格、引用、依赖与1秒结算均符合契约');
} finally {
    rmSync(output, { recursive: true, force: true });
}
