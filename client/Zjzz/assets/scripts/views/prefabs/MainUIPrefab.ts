import {
    _decorator,
    Color,
    Component,
    Label,
    Node,
    ProgressBar,
    resources,
    Sprite,
    SpriteFrame,
    UITransform,
    view,
} from 'cc';
import { ChapterStageState } from '../../models/ChapterStageModel';
import {
    ArenaBoard,
    ArenaOpponent,
    ServerProgress,
} from '../../models/P1Model';
import { ServerWallet } from '../../models/ServerModel';
import { ChapterStageManager } from '../../managers/ChapterStageManager';

const { ccclass, property } = _decorator;

export interface MainUiActions {
    openHangar(): void;
    launchCampaign(): void;
    launchExpedition(): void;
    selectChapterStage(stage: ChapterStageState): void;
    openArena(): void;
    challenge(opponent: ArenaOpponent): void;
    repair(): void;
    claimSupply(): void;
    upgrade(): void;
}

@ccclass('MainUIPrefab')
export class MainUIPrefab extends Component {
    @property(Label)
    commanderLabel: Label | null = null;

    @property(Label)
    walletLabel: Label | null = null;

    @property(Label)
    hullLabel: Label | null = null;

    @property(Label)
    progressLabel: Label | null = null;

    @property(Label)
    missionLabel: Label | null = null;

    @property(Label)
    statusLabel: Label | null = null;

    @property(ProgressBar)
    mainProgressBar: ProgressBar | null = null;

    @property(Node)
    hangarButton: Node | null = null;

    @property(Node)
    campaignButton: Node | null = null;

    @property(Node)
    expeditionButton: Node | null = null;

    @property(Node)
    arenaButton: Node | null = null;

    @property(Node)
    deployButton: Node | null = null;

    @property(Node)
    repairButton: Node | null = null;

    @property(Node)
    supplyButton: Node | null = null;

    @property(Node)
    upgradeButton: Node | null = null;

    @property(Node)
    arenaPanel: Node | null = null;

    @property(Node)
    opponent1Button: Node | null = null;

    @property(Node)
    opponent2Button: Node | null = null;

    @property(Node)
    opponent3Button: Node | null = null;

    @property(Label)
    opponent1Label: Label | null = null;

    @property(Label)
    opponent2Label: Label | null = null;

    @property(Label)
    opponent3Label: Label | null = null;

    private actions: MainUiActions | null = null;
    private opponents: ArenaOpponent[] = [];
    private chapterStages: ChapterStageState[] = [];
    private readonly chapterButtons: Array<{
        node: Node;
        label: Label;
        sprite: Sprite;
    }> = [];
    private taskRowNormalFrame: SpriteFrame | null = null;
    private taskRowSelectedFrame: SpriteFrame | null = null;
    private deployGlowSprite: Sprite | null = null;
    private glowElapsed = 0;

    bindActions(actions: MainUiActions): void {
        this.fitToViewport();
        this.actions = actions;
        this.ensureChapterSelector();
        this.hangarButton?.on(Node.EventType.TOUCH_END, actions.openHangar);
        this.campaignButton?.on(Node.EventType.TOUCH_END, actions.launchCampaign);
        this.expeditionButton?.on(Node.EventType.TOUCH_END, actions.launchExpedition);
        this.arenaButton?.on(Node.EventType.TOUCH_END, actions.openArena);
        this.deployButton?.on(Node.EventType.TOUCH_END, actions.launchCampaign);
        this.repairButton?.on(Node.EventType.TOUCH_END, actions.repair);
        this.supplyButton?.on(Node.EventType.TOUCH_END, actions.claimSupply);
        this.upgradeButton?.on(Node.EventType.TOUCH_END, actions.upgrade);
        this.bindOpponent(this.opponent1Button, 0);
        this.bindOpponent(this.opponent2Button, 1);
        this.bindOpponent(this.opponent3Button, 2);
        if (this.arenaPanel) {
            this.arenaPanel.active = false;
        }
        const progressPanel = this.mainProgressBar?.node.parent;
        if (progressPanel) {
            progressPanel.active = false;
            progressPanel
                .getChildByName('TaskProgressClose')
                ?.on(Node.EventType.TOUCH_END, () => {
                    progressPanel.active = false;
                });
        }
        this.deployGlowSprite = this.deployButton
            ?.getChildByName('DeployGlow')
            ?.getComponent(Sprite) ?? null;
    }

    update(deltaSeconds: number): void {
        if (!this.deployGlowSprite) {
            return;
        }
        this.glowElapsed += deltaSeconds;
        const alpha = 130 + Math.round(
            (Math.sin(this.glowElapsed * 2.2) + 1) * 32,
        );
        this.deployGlowSprite.color = new Color(255, 255, 255, alpha);
    }

    render(
        nickname: string,
        wallet: ServerWallet,
        progress: ServerProgress,
        chapterStages: readonly ChapterStageState[] = [],
    ): void {
        this.fitToViewport();
        this.setLabel(
            this.commanderLabel,
            `${nickname}  //  指挥等级 Lv.${progress.level}`,
        );
        this.setLabel(
            this.walletLabel,
            `金属 ${wallet.metal}   晶体 ${wallet.crystal}   竞技 ${progress.arenaRating}`,
        );
        this.setLabel(
            this.hullLabel,
            `完整度 ${progress.hullCondition}%`,
        );
        this.setLabel(
            this.progressLabel,
            `主进度 ${progress.mainProgress}%   XP ${progress.xp}/${progress.xpToNext}`,
        );
        if (this.mainProgressBar) {
            this.mainProgressBar.progress = Math.max(
                0,
                Math.min(1, progress.mainProgress / 100),
            );
        }
        this.renderChapterSelector(chapterStages);
        const selected = chapterStages.find((stage) => stage.selected);
        this.setLabel(
            this.missionLabel,
            selected
                ? `${selected.chapterNumber}-${selected.stageNumber} ${selected.displayName}`
                : '正在读取章节进度',
        );
    }

    showArena(board: ArenaBoard): void {
        this.opponents = [...board.opponents];
        if (this.arenaPanel) {
            this.arenaPanel.active = true;
        }
        this.setOpponentLabel(this.opponent1Label, board.opponents[0]);
        this.setOpponentLabel(this.opponent2Label, board.opponents[1]);
        this.setOpponentLabel(this.opponent3Label, board.opponents[2]);
        this.showStatus(`已匹配 3 名防守机师，当前竞技分 ${board.arenaRating}`);
    }

    showStatus(message: string): void {
        this.setLabel(this.statusLabel, message);
    }

    private ensureChapterSelector(): void {
        if (this.chapterButtons.length > 0) {
            return;
        }
        const strip = this.missionLabel?.node.parent;
        if (!strip) {
            return;
        }
        const pathLabel = strip.getChildByName('PathLabel');
        if (pathLabel) {
            pathLabel.active = false;
        }
        if (this.missionLabel) {
            this.missionLabel.node.setPosition(0, 31, 0);
            this.missionLabel.node.getComponent(UITransform)
                ?.setContentSize(206, 32);
        }

        const stages = ChapterStageManager.stages('chapter-1');
        const spacing = 44;
        for (let index = 0; index < stages.length; index += 1) {
            const button = new Node(`ChapterStageButton${index + 1}`);
            button.layer = strip.layer;
            button.parent = strip;
            button.setPosition(0, -20 - index * spacing, 0);
            const transform = button.addComponent(UITransform);
            transform.setContentSize(198, 38);
            const sprite = button.addComponent(Sprite);
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.type = Sprite.Type.SLICED;

            const labelNode = new Node('Label');
            labelNode.layer = strip.layer;
            labelNode.parent = button;
            labelNode.setPosition(5, 0, 0);
            labelNode.addComponent(UITransform).setContentSize(174, 34);
            const label = labelNode.addComponent(Label);
            label.fontSize = 13;
            label.lineHeight = 16;
            label.horizontalAlign = Label.HorizontalAlign.LEFT;
            label.verticalAlign = Label.VerticalAlign.CENTER;
            label.overflow = Label.Overflow.SHRINK;
            label.enableWrapText = false;

            button.on(Node.EventType.TOUCH_END, () => {
                const stage = this.chapterStages[index];
                if (stage) {
                    this.actions?.selectChapterStage(stage);
                    this.showTaskProgress(stage);
                }
            });
            this.chapterButtons.push({ node: button, label, sprite });
        }
        this.loadChapterButtonFrame();
    }

    private renderChapterSelector(
        stages: readonly ChapterStageState[],
    ): void {
        this.chapterStages = [...stages];
        this.chapterButtons.forEach((button, index) => {
            const stage = this.chapterStages[index];
            if (!stage) {
                button.node.active = false;
                return;
            }
            button.node.active = true;
            button.label.string = stage.completed
                ? `1-${stage.stageNumber} ${stage.displayName} (1/1)`
                : stage.unlocked
                    ? `1-${stage.stageNumber} ${stage.displayName} (0/1)`
                    : `1-${stage.stageNumber} ${stage.displayName} · 未解锁`;
            button.label.color = stage.selected
                ? new Color(236, 247, 252, 255)
                : stage.unlocked
                    ? new Color(205, 228, 232, 255)
                    : new Color(112, 122, 126, 255);
            if (stage.selected && this.taskRowSelectedFrame) {
                button.sprite.spriteFrame = this.taskRowSelectedFrame;
            } else if (!stage.selected && this.taskRowNormalFrame) {
                button.sprite.spriteFrame = this.taskRowNormalFrame;
            }
        });
    }

    private loadChapterButtonFrame(): void {
        resources.load('ui/MainHubV2/task_row_normal_9slice/spriteFrame', SpriteFrame, (
            normalError,
            normalFrame,
        ) => {
            if (!normalError && normalFrame) {
                this.taskRowNormalFrame = normalFrame;
            }
            this.applyChapterButtonFrames();
        });
        resources.load('ui/MainHubV2/task_row_selected_9slice/spriteFrame', SpriteFrame, (
            selectedError,
            selectedFrame,
        ) => {
            if (!selectedError && selectedFrame) {
                this.taskRowSelectedFrame = selectedFrame;
            }
            this.applyChapterButtonFrames();
        });
    }

    private applyChapterButtonFrames(): void {
        this.renderChapterSelector(this.chapterStages);
        this.chapterButtons.forEach((button, index) => {
            const stage = this.chapterStages[index];
            if (!stage) {
                return;
            }
            button.sprite.spriteFrame = stage.selected
                ? this.taskRowSelectedFrame ?? this.taskRowNormalFrame
                : this.taskRowNormalFrame ?? this.taskRowSelectedFrame;
            button.sprite.type = Sprite.Type.SLICED;
        });
    }

    private showTaskProgress(stage: ChapterStageState): void {
        const panel = this.mainProgressBar?.node.parent;
        if (!panel) {
            return;
        }
        panel.active = true;
        if (this.mainProgressBar) {
            this.mainProgressBar.progress = stage.completed ? 1 : 0;
        }
        const taskText = panel
            .getChildByName('TaskProgressText')
            ?.getComponent(Label) ?? null;
        this.setLabel(
            taskText,
            `${stage.chapterNumber}-${stage.stageNumber} ${stage.displayName}\n`
            + `任务进度 ${stage.completed ? 1 : 0}/1\n${stage.objective}`,
        );
    }

    private bindOpponent(node: Node | null, index: number): void {
        node?.on(Node.EventType.TOUCH_END, () => {
            const opponent = this.opponents[index];
            if (opponent) {
                this.actions?.challenge(opponent);
            }
        });
    }

    private setOpponentLabel(
        label: Label | null,
        opponent: ArenaOpponent | undefined,
    ): void {
        this.setLabel(
            label,
            opponent
                ? `${opponent.nickname}\n战力 ${opponent.power}  竞技 ${opponent.rating}`
                : '暂无对手',
        );
    }

    private setLabel(label: Label | null, text: string): void {
        if (label && label.string !== text) {
            label.string = text;
        }
    }

    private fitToViewport(): void {
        const width = view.getVisibleSize().width;
        const scale = Math.max(0.52, Math.min(1, width / 1400));
        this.node.setScale(scale, scale, 1);
    }
}
