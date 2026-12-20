export interface ChapterStageDefinition {
    id: string;
    chapterId: string;
    chapterNumber: number;
    stageNumber: number;
    configPath: string;
    battleStageId: string;
    displayName: string;
    objective: string;
    objectives: readonly string[];
    rewards: {
        metal: number;
        crystal: number;
        calibrationChips: number;
    } | null;
}

export interface ChapterStageState extends ChapterStageDefinition {
    unlocked: boolean;
    completed: boolean;
    selected: boolean;
    attempts: number;
    completions: number;
    lockedBy: string | null;
}
