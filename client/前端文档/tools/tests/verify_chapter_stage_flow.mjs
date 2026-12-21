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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-chapter-stage-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/ChapterStageManager.ts'),
        path.join(projectRoot, 'assets/scripts/managers/StageSelectionStore.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { ChapterStageManager } = require(
        path.join(output, 'managers/ChapterStageManager.js'),
    );
    const { StageSelectionStore } = require(
        path.join(output, 'managers/StageSelectionStore.js'),
    );
    const progress = () => ({
        level: 1,
        xp: 0,
        xpToNext: 180,
        hullCondition: 100,
        mainProgress: 0,
        arenaRating: 1000,
        supplyReadyAt: new Date(0).toISOString(),
        stages: {},
    });

    const initial = progress();
    const initialStates = ChapterStageManager.states(initial);
    assert.deepEqual(
        initialStates.map((stage) => stage.unlocked),
        [true, false, false],
        '初始进度只开放 1-1',
    );
    assert.equal(
        initialStates.find((stage) => stage.selected)?.id,
        'chapter-1-01-highway-checkpoint',
    );
    assert.equal(
        initialStates[2].lockedBy,
        '1-2 废土中继站',
        '1-3 应显示前置关卡',
    );
    assert.deepEqual(initialStates[0].rewards, {
        metal: 100,
        crystal: 10,
        calibrationChips: 1,
    });
    assert.deepEqual(initialStates[2].rewards, {
        metal: 80,
        crystal: 5,
        calibrationChips: 1,
    });

    ChapterStageManager.configureRewards({
        version: 'server-test',
        rules: [
            {
                prefix: 'p0-01-highway-checkpoint',
                victory: { metal: 111, crystal: 12, calibrationChips: 3 },
                defeat: { metal: 31, crystal: 0, calibrationChips: 0 },
                milestones: [
                    {
                        completedBefore: 0,
                        label: '首通：改良芯片×6',
                        reward: {
                            metal: 111,
                            crystal: 12,
                            calibrationChips: 3,
                            chipRewards: {
                                'chip-armor-hp-fine': 1,
                                'chip-weapon-rate-fine': 1,
                            },
                        },
                    },
                ],
            },
            {
                prefix: '',
                victory: { metal: 111, crystal: 12, calibrationChips: 3 },
                defeat: { metal: 31, crystal: 0, calibrationChips: 0 },
            },
        ],
    });
    assert.deepEqual(
        ChapterStageManager.stages()[0].rewards,
        { metal: 111, crystal: 12, calibrationChips: 3 },
        '在线主城预览必须读取服务端奖励目录',
    );
    const firstClearPreview = ChapterStageManager.states(initial)[0];
    assert.equal(
        firstClearPreview.milestoneLabel,
        '首通：改良芯片×6',
    );
    assert.equal(
        firstClearPreview.rewards?.chipRewards?.['chip-armor-hp-fine'],
        1,
    );
    const lockedSelection = ChapterStageManager.states(
        initial,
        'chapter-1-03-supply-recovery',
    );
    assert.equal(
        lockedSelection.find((stage) => stage.selected)?.stageNumber,
        1,
        '锁定关卡不能成为当前选择',
    );

    const afterCheckpoint = progress();
    afterCheckpoint.stages['p0-01-highway-checkpoint'] = {
        attempts: 1,
        completions: 1,
        bestDurationMs: 62_000,
        lastResult: 'VICTORY',
    };
    const relayStates = ChapterStageManager.states(afterCheckpoint);
    assert.equal(
        relayStates[0].milestoneLabel,
        null,
        '已完成首通后不再重复显示首通芯片包',
    );
    ChapterStageManager.clearRewardCatalog();
    assert.deepEqual(
        relayStates.map((stage) => stage.unlocked),
        [true, true, false],
    );
    assert.equal(
        relayStates.find((stage) => stage.selected)?.id,
        'chapter-1-02-wasteland-relay',
        '通关 1-1 后应推荐 1-2',
    );

    const afterRelay = structuredClone(afterCheckpoint);
    afterRelay.stages['p1-01-wasteland-relay'] = {
        attempts: 2,
        completions: 1,
        bestDurationMs: 68_000,
        lastResult: 'VICTORY',
    };
    const recoveryStates = ChapterStageManager.states(afterRelay);
    assert.deepEqual(
        recoveryStates.map((stage) => stage.unlocked),
        [true, true, true],
    );
    const recovery = recoveryStates.find(
        (stage) => stage.id === 'chapter-1-03-supply-recovery',
    );
    assert.equal(recovery?.selected, true, '通关 1-2 后应推荐 1-3');
    assert.equal(recovery?.battleStageId, 'p1-02-supply-recovery');

    for (const stage of ChapterStageManager.stages('chapter-1')) {
        const configPath = path.join(
            projectRoot,
            'assets/resources',
            `${stage.configPath}.json`,
        );
        assert.ok(existsSync(configPath), `关卡配置不存在：${stage.configPath}`);
        const config = JSON.parse(readFileSync(configPath, 'utf8'));
        assert.equal(
            config.mapId,
            'p0-highway-checkpoint-2d',
            `${stage.displayName} 未使用 Holopix 2D 地图`,
        );
        assert.ok(
            existsSync(path.join(
                projectRoot,
                'assets/resources',
                config.runtimeMapFile.replace(/\.json$/, '') + '.json',
            )),
            `${stage.displayName} 缺少编译后的 2D 运行时地图`,
        );
    }

    const storage = new Map([
        [
            'zjzz.stage.selection.v1',
            JSON.stringify({
                configPath: 'config/stages/p1-01-wasteland-relay',
                battleStageId: 'p1-01-wasteland-relay',
                displayName: '废土中继站',
                mode: 'EXPEDITION',
            }),
        ],
    ]);
    const migrated = new StageSelectionStore({
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
    }).load();
    assert.equal(
        migrated.configPath,
        'config/stages/mission-v1/chapter-1-02-wasteland-relay',
        '旧探索入口应迁移到任务关卡配置',
    );

    const invalidStorage = new Map([
        [
            'zjzz.stage.selection.v1',
            JSON.stringify({
                configPath: 'config/stages/unknown-stage',
                battleStageId: 'tampered-stage',
                displayName: '无效关卡',
                mode: 'CAMPAIGN',
            }),
        ],
    ]);
    const invalidFallback = new StageSelectionStore({
        getItem: (key) => invalidStorage.get(key) ?? null,
        setItem: (key, value) => invalidStorage.set(key, value),
    }).load();
    assert.equal(
        invalidFallback.configPath,
        'config/stages/mission-v1/chapter-1-01-highway-checkpoint',
        '未登记的本地关卡路径必须回退到默认任务关卡',
    );

    console.log('第一章选关、顺序解锁、锁定提示、旧存档迁移和配置路径校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
