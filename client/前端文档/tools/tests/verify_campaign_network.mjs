import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-campaign-network-'));

function json(data, requestId = 'test') {
    return {
        ok: true,
        status: 200,
        headers: new Headers({ 'Content-Type': 'application/json' }),
        async text() {
            return JSON.stringify({ data, requestId });
        },
    };
}

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/CampaignBattleSyncManager.ts'),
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
    const { NetworkManager } = require(
        path.join(output, 'managers/NetworkManager.js'),
    );
    const { CampaignBattleSessionStore } = require(
        path.join(output, 'managers/CampaignBattleSessionStore.js'),
    );
    const { CampaignBattleSyncManager } = require(
        path.join(output, 'managers/CampaignBattleSyncManager.js'),
    );
    const { StageSelectionStore } = require(
        path.join(output, 'managers/StageSelectionStore.js'),
    );

    const values = new Map();
    const storage = {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
    };
    const requests = [];
    const start = {
        battleId: 'battle-campaign-1',
        stageId: 'chapter-1-01-highway-checkpoint',
        battleStageId: 'p0-01-highway-checkpoint',
        mode: 'NORMAL',
        fuelCost: 10,
        fuelRemaining: 70,
        campaignVersion: 'campaign-v1',
        loadoutVersion: 'p0.3',
        rulesVersion: 'campaign-v1',
        seed: 17,
        expiresAt: '2099-12-25T12:00:00Z',
    };
    const settlement = {
        battleId: 'battle-campaign-1',
        result: 'VICTORY',
        rating: 'PERFECT',
        repeatReward: {
            metal: 40,
            crystal: 0,
            items: {},
            chips: {},
        },
        newlyAvailableRatingRewards: [
            'CLEAR',
            'EXCELLENT',
            'PERFECT',
        ],
        completedQuestIds: ['quest-chapter1-01'],
        quests: [],
        settledAt: '2026-12-25T11:00:00Z',
    };
    const fetchImpl = async (url, init) => {
        const pathname = new URL(url).pathname;
        const body = init.body ? JSON.parse(init.body) : null;
        requests.push({ pathname, method: init.method, body });
        if (pathname.endsWith('/auth/dev')) {
            return json({
                accessToken: 'campaign-token',
                expiresIn: 7200,
                player: { id: 8, nickname: '战役客户端测试' },
            });
        }
        if (pathname.endsWith('/catalog/campaign')) {
            return json({
                version: 'campaign-v1',
                fuel: { initial: 80, cap: 80, secondsPerPoint: 600 },
                stages: [],
                quests: [],
            });
        }
        if (pathname.endsWith('/campaign/overview')) {
            return json({
                catalog: {
                    version: 'campaign-v1',
                    fuel: { initial: 80, cap: 80, secondsPerPoint: 600 },
                    stages: [],
                    quests: [],
                },
                playerId: 8,
                fuel: {
                    fuel: 80,
                    cap: 80,
                    secondsToNextPoint: 0,
                    full: true,
                    recoveryAnchorAt: '2026-12-25T11:00:00Z',
                    fullAt: '2026-12-25T11:00:00Z',
                },
                stages: [],
                quests: [],
            });
        }
        if (pathname.endsWith(
            '/campaign/stages/chapter-1-01-highway-checkpoint/battles',
        )) {
            assert.equal(body.blueprintId, 31);
            assert.equal(body.configVersion, 'p0.3');
            assert.equal(body.campaignVersion, 'campaign-v1');
            assert.equal(body.mode, 'NORMAL');
            return json(start);
        }
        if (pathname.endsWith('/campaign/battles/battle-campaign-1/settle')) {
            assert.equal(body.result, 'VICTORY');
            assert.equal(body.hpRatio, 0.75);
            assert.equal(body.optionalObjectivesCompleted, 1);
            assert.equal(body.optionalObjectivesTotal, 1);
            assert.equal(body.protectedTargetsLost, 0);
            assert.equal(body.clientDigest, 'sha256:test-digest');
            return json(settlement);
        }
        if (pathname.endsWith(
            '/campaign/stages/chapter-1-01-highway-checkpoint'
                + '/modes/NORMAL/ratings/CLEAR/claim',
        )) {
            return json({
                stageId: 'chapter-1-01-highway-checkpoint',
                mode: 'NORMAL',
                rating: 'CLEAR',
                alreadyClaimed: false,
                reward: {
                    metal: 60,
                    crystal: 0,
                    items: { calibration_chip: 1 },
                    chips: {},
                },
                claimedAt: '2026-12-25T11:05:00Z',
            });
        }
        if (pathname.endsWith('/campaign/quests/quest-investigation-01/accept')) {
            return json({
                id: 'quest-investigation-01',
                kind: 'INVESTIGATION',
                title: '未登记的运输编号',
                summary: '复查现场',
                status: 'COMPLETED',
                steps: [],
            });
        }
        throw new Error(`未模拟战役接口：${init.method} ${pathname}`);
    };

    const network = new NetworkManager(storage, {
        baseUrl: 'http://127.0.0.1:8080/api/v1',
        fetchImpl,
    });
    assert.equal((await network.loadCampaignCatalog()).version, 'campaign-v1');
    assert.equal((await network.loadCampaignOverview()).fuel.fuel, 80);

    const sync = new CampaignBattleSyncManager(
        network,
        new CampaignBattleSessionStore(storage, 'campaign-session-test'),
    );
    const args = {
        stageId: 'chapter-1-01-highway-checkpoint',
        mode: 'NORMAL',
        blueprintId: 31,
        configVersion: 'p0.3',
        campaignVersion: 'campaign-v1',
        loadoutSignature: 'loadout-test',
    };
    const firstStart = await sync.beginOrResume(args);
    const resumedStart = await sync.beginOrResume(args);
    assert.equal(firstStart.battleId, 'battle-campaign-1');
    assert.equal(resumedStart.battleId, firstStart.battleId);
    assert.equal(
        requests.filter((request) => (
            request.pathname.endsWith(
                '/campaign/stages/chapter-1-01-highway-checkpoint/battles',
            )
        )).length,
        1,
        '相同战役会话必须复用，不能重复扣燃料',
    );

    const evidence = {
        result: 'VICTORY',
        durationMs: 100000,
        waveReached: 3,
        bossDefeated: true,
        hpRatio: 0.75,
        optionalObjectivesCompleted: 1,
        optionalObjectivesTotal: 1,
        protectedTargetsLost: 0,
        clientDigest: 'sha256:test-digest',
    };
    const firstSettlement = await sync.settle(evidence);
    const repeatedSettlement = await sync.settle(evidence);
    assert.equal(firstSettlement.rating, 'PERFECT');
    assert.equal(repeatedSettlement.rating, 'PERFECT');
    assert.equal(
        requests.filter((request) => (
            request.pathname.endsWith(
                '/campaign/battles/battle-campaign-1/settle',
            )
        )).length,
        1,
        '本地已结算战役会话不能重复提交',
    );

    const claim = await network.claimCampaignRating(
        'chapter-1-01-highway-checkpoint',
        'NORMAL',
        'CLEAR',
    );
    assert.equal(claim.alreadyClaimed, false);
    assert.equal(claim.reward.items.calibration_chip, 1);
    const accepted = await network.acceptCampaignQuest(
        'quest-investigation-01',
    );
    assert.equal(accepted.status, 'COMPLETED');

    const selectionStore = new StageSelectionStore(storage);
    selectionStore.save({
        configPath: 'config/stages/mission-v1/chapter-1-01-highway-checkpoint',
        battleStageId: 'p0-01-highway-checkpoint',
        displayName: '1-1 公路检查站',
        mode: 'CAMPAIGN',
        campaignStageId: 'chapter-1-01-highway-checkpoint',
        campaignMode: 'NORMAL',
        campaignVersion: 'campaign-v1',
    });
    const loadedSelection = selectionStore.load();
    assert.equal(
        loadedSelection.campaignStageId,
        'chapter-1-01-highway-checkpoint',
    );
    assert.equal(loadedSelection.campaignMode, 'NORMAL');
    assert.equal(loadedSelection.campaignVersion, 'campaign-v1');
    console.log('战役目录、燃料会话复用、结算证据与奖励接口校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
