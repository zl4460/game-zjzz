import {
    ChapterStageDefinition,
    ChapterStageState,
} from '../models/ChapterStageModel';
import { ServerProgress } from '../models/P1Model';
import type {
    ServerBattleRewardCatalog,
    ServerBattleRewardRule,
} from '../models/ServerModel';

const CHAPTER_ONE: readonly ChapterStageDefinition[] = [
    {
        id: 'chapter-1-01-highway-checkpoint',
        chapterId: 'chapter-1',
        chapterNumber: 1,
        stageNumber: 1,
        configPath: 'config/stages/mission-v1/chapter-1-01-highway-checkpoint',
        battleStageId: 'p0-01-highway-checkpoint',
        displayName: '公路检查站',
        objective: '消灭检查站驻军',
        objectives: [
            '消灭检查站驻军',
            '可选：消灭侧翼巡逻队',
        ],
        rewards: {
            metal: 100,
            crystal: 10,
            calibrationChips: 1,
        },
    },
    {
        id: 'chapter-1-02-wasteland-relay',
        chapterId: 'chapter-1',
        chapterNumber: 1,
        stageNumber: 2,
        configPath: 'config/stages/mission-v1/chapter-1-02-wasteland-relay',
        battleStageId: 'p1-01-wasteland-relay',
        displayName: '废土中继站',
        objective: '抵达中继站并激活终端',
        objectives: [
            '到达废土中继站',
            '消灭中继站守军',
            '激活中继终端',
        ],
        rewards: {
            metal: 80,
            crystal: 5,
            calibrationChips: 1,
        },
    },
    {
        id: 'chapter-1-03-supply-recovery',
        chapterId: 'chapter-1',
        chapterNumber: 1,
        stageNumber: 3,
        configPath: 'config/stages/mission-v1/chapter-1-03-supply-recovery',
        battleStageId: 'p1-02-supply-recovery',
        displayName: '物资回收',
        objective: '搜集三处物资并清除守卫',
        objectives: [
            '搜集废弃车库物资',
            '搜集山道检查点物资',
            '搜集仓库物资',
            '消灭车库守卫',
            '消灭山道守卫',
            '消灭仓库守卫',
        ],
        rewards: {
            metal: 80,
            crystal: 5,
            calibrationChips: 1,
        },
    },
];

const CHAPTERS: ReadonlyMap<string, readonly ChapterStageDefinition[]> = new Map([
    ['chapter-1', CHAPTER_ONE],
]);
let rewardCatalog: ServerBattleRewardCatalog | null = null;

/**
 * Chapter ordering, server stage IDs and unlock rules. This manager stays
 * independent from Cocos so the same rules can run in tests and UI code.
 */
export class ChapterStageManager {
    static configureRewards(catalog: ServerBattleRewardCatalog): void {
        rewardCatalog = catalog;
    }

    static clearRewardCatalog(): void {
        rewardCatalog = null;
    }

    static stages(chapterId = 'chapter-1'): readonly ChapterStageDefinition[] {
        return (CHAPTERS.get(chapterId) ?? []).map((stage) => ({
            ...stage,
            rewards: this.rewardsFor(stage.battleStageId, stage.rewards),
        }));
    }

    static findById(stageId: string): ChapterStageDefinition | null {
        for (const stages of CHAPTERS.values()) {
            const stage = stages.find((candidate) => candidate.id === stageId);
            if (stage) {
                return stage;
            }
        }
        return null;
    }

    static findByConfigPath(configPath: string): ChapterStageDefinition | null {
        for (const stages of CHAPTERS.values()) {
            const stage = stages.find(
                (candidate) => candidate.configPath === configPath,
            );
            if (stage) {
                return stage;
            }
        }
        return null;
    }

    static states(
        progress: ServerProgress,
        selectedStageId?: string,
    ): ChapterStageState[] {
        const stages = this.stages();
        const states = stages.map((stage, index): ChapterStageState => {
            const previous = index > 0 ? stages[index - 1] : null;
            const progressEntry = progress.stages[stage.battleStageId];
            const previousCompletions = previous
                ? progress.stages[previous.battleStageId]?.completions ?? 0
                : 0;
            return {
                ...stage,
                unlocked: previous === null || previousCompletions > 0,
                completed: (progressEntry?.completions ?? 0) > 0,
                selected: false,
                attempts: progressEntry?.attempts ?? 0,
                completions: progressEntry?.completions ?? 0,
                lockedBy: previous !== null && previousCompletions === 0
                    ? `${previous.chapterNumber}-${previous.stageNumber} ${previous.displayName}`
                    : null,
            };
        });

        const requested = selectedStageId
            ? states.find(
                (state) => state.id === selectedStageId && state.unlocked,
            )
            : undefined;
        const recommended = requested
            ?? states.find((state) => state.unlocked && !state.completed)
            ?? [...states].reverse().find((state) => state.unlocked)
            ?? states[0];
        if (recommended) {
            recommended.selected = true;
        }
        return states;
    }

    static recommended(progress: ServerProgress): ChapterStageState | null {
        return this.states(progress).find((state) => state.selected) ?? null;
    }

    static state(
        progress: ServerProgress,
        stageId: string,
    ): ChapterStageState | null {
        return this.states(progress, stageId).find(
            (state) => state.id === stageId,
        ) ?? null;
    }

    private static rewardsFor(
        battleStageId: string,
        fallback: ChapterStageDefinition['rewards'],
    ): ChapterStageDefinition['rewards'] {
        if (!rewardCatalog) {
            return fallback;
        }
        const matched = matchingRule(rewardCatalog.rules, battleStageId);
        return matched ? matched.victory : fallback;
    }
}

function matchingRule(
    rules: readonly ServerBattleRewardRule[],
    stageId: string,
): ServerBattleRewardRule | null {
    let matched: ServerBattleRewardRule | null = null;
    for (const rule of rules) {
        if (!stageId.startsWith(rule.prefix)) {
            continue;
        }
        if (!matched || rule.prefix.length > matched.prefix.length) {
            matched = rule;
        }
    }
    return matched;
}
