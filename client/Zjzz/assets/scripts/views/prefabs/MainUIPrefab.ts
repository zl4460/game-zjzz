import {
    _decorator,
    Color,
    Component,
    Label,
    Node,
    ProgressBar,
    Sprite,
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
import {
    evaluateServiceStates,
    ServiceActionState,
    ServiceTone,
} from '../../managers/ProgressRules';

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
    openWarehouse(): void;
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
    private readonly missionRows: Array<{
        node: Node;
        label: Label;
    }> = [];
    private playerNameLabel: Label | null = null;
    private topLevelValueLabel: Label | null = null;
    private topProgressValueLabel: Label | null = null;
    private topMetalValueLabel: Label | null = null;
    private topCrystalValueLabel: Label | null = null;
    private topHullValueLabel: Label | null = null;
    private warehouseButton: Node | null = null;
    private warehouseStateLabel: Label | null = null;
    private warehouseDot: Node | null = null;
    private missionProgressValueLabel: Label | null = null;
    private missionRewardValueLabel: Label | null = null;
    private deployGlowSprite: Sprite | null = null;
    private glowElapsed = 0;
    private walletSnapshot: ServerWallet | null = null;
    private progressSnapshot: ServerProgress | null = null;
    private serviceRefreshElapsed = 0;
    private readonly serviceNameLabels: Record<'repair' | 'supply' | 'upgrade', Label | null> = {
        repair: null,
        supply: null,
        upgrade: null,
    };
    private readonly serviceStateLabels: Record<'repair' | 'supply' | 'upgrade', Label | null> = {
        repair: null,
        supply: null,
        upgrade: null,
    };
    private readonly hideStatus = (): void => {
        if (this.statusLabel) {
            this.statusLabel.node.active = false;
        }
    };

    bindActions(actions: MainUiActions): void {
        this.fitToViewport();
        this.actions = actions;
        this.cacheTopBarNodes();
        this.cacheMissionNodes();
        this.cacheServiceNodes();
        this.hangarButton?.on(Node.EventType.TOUCH_END, actions.openHangar);
        this.campaignButton?.on(Node.EventType.TOUCH_END, actions.launchCampaign);
        this.expeditionButton?.on(Node.EventType.TOUCH_END, actions.launchExpedition);
        this.arenaButton?.on(Node.EventType.TOUCH_END, actions.openArena);
        this.deployButton?.on(Node.EventType.TOUCH_END, actions.launchCampaign);
        this.repairButton?.on(Node.EventType.TOUCH_END, actions.repair);
        this.supplyButton?.on(Node.EventType.TOUCH_END, actions.claimSupply);
        this.upgradeButton?.on(Node.EventType.TOUCH_END, actions.upgrade);
        this.warehouseButton?.on(Node.EventType.TOUCH_END, actions.openWarehouse);
        this.bindOpponent(this.opponent1Button, 0);
        this.bindOpponent(this.opponent2Button, 1);
        this.bindOpponent(this.opponent3Button, 2);
        if (this.arenaPanel) {
            this.arenaPanel.active = false;
        }
        const legacyProgressPanel = this.node.getChildByName('ProgressPanel');
        if (legacyProgressPanel) {
            legacyProgressPanel.active = false;
        }
        this.deployGlowSprite = this.node
            .getChildByName('DeployGlow')
            ?.getComponent(Sprite) ?? null;
    }

    update(deltaSeconds: number): void {
        if (this.deployGlowSprite) {
            this.glowElapsed += deltaSeconds;
            const alpha = 130 + Math.round(
                (Math.sin(this.glowElapsed * 2.2) + 1) * 32,
            );
            this.deployGlowSprite.color = new Color(255, 255, 255, alpha);
        }
        if (this.walletSnapshot && this.progressSnapshot) {
            this.serviceRefreshElapsed += deltaSeconds;
            if (this.serviceRefreshElapsed >= 0.5) {
                this.serviceRefreshElapsed = 0;
                this.renderServiceStates();
            }
        }
    }

    render(
        nickname: string,
        wallet: ServerWallet,
        progress: ServerProgress,
        chapterStages: readonly ChapterStageState[] = [],
        itemInventory: Readonly<Record<string, number>> = {},
    ): void {
        this.fitToViewport();
        this.setLabel(this.playerNameLabel, nickname);
        this.setLabel(this.topLevelValueLabel, formatLevel(progress.level));
        this.setLabel(this.topProgressValueLabel, `${progress.mainProgress}%`);
        this.setLabel(this.topMetalValueLabel, formatAmount(wallet.metal));
        this.setLabel(this.topCrystalValueLabel, formatAmount(wallet.crystal));
        this.setLabel(this.topHullValueLabel, `${progress.hullCondition}%`);
        this.walletSnapshot = { ...wallet };
        this.progressSnapshot = { ...progress };
        this.serviceRefreshElapsed = 0;
        this.renderServiceStates();
        let itemKinds = 0;
        for (const itemId of Object.keys(itemInventory)) {
            if ((itemInventory[itemId] ?? 0) > 0) {
                itemKinds += 1;
            }
        }
        this.setLabel(
            this.warehouseStateLabel,
            itemKinds > 0 ? `${itemKinds}项` : '物资',
        );
        this.renderMission(chapterStages);
    }

    showArena(board: ArenaBoard): void {
        this.opponents = [...board.opponents];
        if (this.arenaPanel) {
            this.arenaPanel.active = true;
        }
        this.setOpponentLabel(this.opponent1Label, board.opponents[0]);
        this.setOpponentLabel(this.opponent2Label, board.opponents[1]);
        this.setOpponentLabel(this.opponent3Label, board.opponents[2]);
    }

    showStatus(message: string): void {
        this.setLabel(this.statusLabel, message);
        if (this.statusLabel) {
            this.statusLabel.node.active = true;
            this.unschedule(this.hideStatus);
            this.scheduleOnce(this.hideStatus, 3);
        }
    }

    setWarehouseAlert(visible: boolean): void {
        if (this.warehouseDot) {
            this.warehouseDot.active = visible;
        }
    }

    private cacheMissionNodes(): void {
        this.missionRows.length = 0;
        const servicePanel = this.node.getChildByName('ServicePanel');
        this.missionProgressValueLabel = servicePanel
            ?.getChildByName('MissionProgressValue')
            ?.getComponent(Label) ?? null;
        this.missionRewardValueLabel = servicePanel
            ?.getChildByName('MissionRewardValue')
            ?.getComponent(Label) ?? null;
        if (this.missionRewardValueLabel) {
            this.missionRewardValueLabel.node
                .getComponent(UITransform)
                ?.setContentSize(240, 40);
            this.missionRewardValueLabel.fontSize = 12;
            this.missionRewardValueLabel.lineHeight = 17;
        }
        const strip = this.missionLabel?.node.parent;
        if (!strip) {
            return;
        }
        const pathLabel = strip.getChildByName('PathLabel');
        if (pathLabel) {
            pathLabel.active = false;
        }
        for (let index = 1; index <= 3; index += 1) {
            const node = strip.getChildByName(`MissionTaskRow${index}`);
            const label = node
                ?.getChildByName(`MissionTaskRow${index}Label`)
                ?.getComponent(Label) ?? null;
            if (node && label) {
                this.missionRows.push({ node, label });
            }
        }
    }

    private cacheTopBarNodes(): void {
        const topBar = this.node.getChildByName('TopBar');
        const label = (name: string): Label | null => (
            topBar?.getChildByName(name)?.getComponent(Label) ?? null
        );
        this.playerNameLabel = label('TitleLabel');
        this.topLevelValueLabel = label('TopLevelValue');
        this.topProgressValueLabel = label('TopProgressValue');
        this.topMetalValueLabel = label('TopMetalValue');
        this.topCrystalValueLabel = label('TopCrystalValue');
        this.topHullValueLabel = label('TopHullValue');
    }

    private cacheServiceNodes(): void {
        this.serviceNameLabels.supply = this.supplyButton
            ?.getChildByName('SupplyLabel')
            ?.getComponent(Label) ?? null;
        this.serviceNameLabels.repair = this.repairButton
            ?.getChildByName('RepairLabel')
            ?.getComponent(Label) ?? null;
        this.serviceNameLabels.upgrade = this.upgradeButton
            ?.getChildByName('UpgradeLabel')
            ?.getComponent(Label) ?? null;
        this.serviceStateLabels.supply = this.supplyButton
            ?.getChildByName('SupplyStateLabel')
            ?.getComponent(Label) ?? null;
        this.serviceStateLabels.repair = this.repairButton
            ?.getChildByName('RepairStateLabel')
            ?.getComponent(Label) ?? null;
        this.serviceStateLabels.upgrade = this.upgradeButton
            ?.getChildByName('UpgradeStateLabel')
            ?.getComponent(Label) ?? null;
        this.warehouseButton = this.node.getChildByName('WarehouseButton');
        this.warehouseStateLabel = this.warehouseButton
            ?.getChildByName('WarehouseStateLabel')
            ?.getComponent(Label) ?? null;
        this.warehouseDot = this.warehouseButton
            ?.getChildByName('WarehouseDot') ?? null;
    }

    private renderServiceStates(): void {
        if (!this.walletSnapshot || !this.progressSnapshot) {
            return;
        }
        const states = evaluateServiceStates(
            this.progressSnapshot,
            this.walletSnapshot,
        );
        this.applyServiceState('supply', this.supplyButton, states.supply);
        this.applyServiceState('repair', this.repairButton, states.repair);
        this.applyServiceState('upgrade', this.upgradeButton, states.upgrade);
    }

    private applyServiceState(
        key: 'repair' | 'supply' | 'upgrade',
        button: Node | null,
        state: ServiceActionState,
    ): void {
        const sprite = button?.getComponent(Sprite) ?? null;
        if (sprite) {
            sprite.color = state.enabled
                ? new Color(255, 255, 255, 255)
                : state.tone === 'info'
                    ? new Color(165, 182, 194, 225)
                    : new Color(130, 145, 155, 210);
        }
        const nameLabel = this.serviceNameLabels[key];
        if (nameLabel) {
            nameLabel.color = state.enabled
                ? new Color(205, 228, 232, 255)
                : new Color(146, 162, 174, 235);
        }
        const stateLabel = this.serviceStateLabels[key];
        if (stateLabel) {
            stateLabel.string = state.summary;
            stateLabel.color = serviceToneColor(state.tone);
        }
    }

    private renderMission(
        stages: readonly ChapterStageState[],
    ): void {
        const selected = stages.find((stage) => stage.selected) ?? null;
        this.setLabel(
            this.missionLabel,
            selected
                ? `${selected.chapterNumber}-${selected.stageNumber} ${selected.displayName}`
                : '正在读取当前任务',
        );
        const objectives = selected?.objectives?.length
            ? selected.objectives
            : selected?.objective
                ? [selected.objective]
                : [];
        const total = objectives.length;
        const completedCount = selected?.completed ? total : 0;
        if (this.mainProgressBar) {
            this.mainProgressBar.progress = total > 0
                ? completedCount / total
                : 0;
        }
        this.setLabel(
            this.missionProgressValueLabel,
            `${completedCount} / ${total}`,
        );
        const milestone = selected?.milestoneLabel
            ?.replace('：', ' ')
            .replace('芯片×', '×');
        this.setLabel(
            this.missionRewardValueLabel,
            selected?.rewards
                ? `金属 +${selected.rewards.metal}   晶体 +${selected.rewards.crystal}`
                    + `\n校准 +${selected.rewards.calibrationChips}`
                    + (milestone ? ` · ${milestone}` : '')
                : '待配置',
        );
        this.renderMissionRows(objectives, completedCount);
    }

    private renderMissionRows(
        objectives: readonly string[],
        completedCount: number,
    ): void {
        const entries = objectives.map((text, index) => ({
            text: `${text} (${index < completedCount ? '1/1' : '0/1'})`,
            dim: false,
        }));
        const displayed = entries.length > 3
            ? [
                ...entries.slice(0, 2),
                {
                    text: `另有 ${entries.length - 2} 项目标`,
                    dim: true,
                },
            ]
            : entries;
        const visibleCount = Math.min(displayed.length, this.missionRows.length);
        const rowHeight = visibleCount <= 2 ? 38 : 29;
        const gap = visibleCount <= 2 ? 8 : 4;
        const top = 15;
        this.missionRows.forEach((row, index) => {
            const entry = displayed[index];
            const visible = index < visibleCount && Boolean(entry);
            row.node.active = visible;
            if (!visible || !entry) {
                return;
            }
            row.node.setPosition(
                0,
                top - index * (rowHeight + gap) - rowHeight / 2,
                0,
            );
            row.node.getComponent(UITransform)
                ?.setContentSize(198, rowHeight);
            row.label.node.getComponent(UITransform)
                ?.setContentSize(174, Math.max(22, rowHeight - 6));
            row.label.fontSize = rowHeight >= 36 ? 13 : 12;
            row.label.lineHeight = rowHeight >= 36 ? 16 : 14;
            row.label.string = entry.text;
            row.label.color = entry.dim
                ? new Color(150, 174, 188, 255)
                : index === 0
                    ? new Color(236, 247, 252, 255)
                    : new Color(205, 228, 232, 255);
        });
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
        const scale = Math.max(0.52, Math.min(1, width / 1334));
        this.node.setScale(scale, scale, 1);
    }
}

function formatLevel(level: number): string {
    return level < 10 ? `Lv.0${level}` : `Lv.${level}`;
}

function formatAmount(value: number): string {
    return Math.round(value)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function serviceToneColor(tone: ServiceTone): Color {
    switch (tone) {
        case 'ready':
            return new Color(124, 231, 255, 255);
        case 'info':
            return new Color(124, 200, 230, 255);
        case 'warning':
            return new Color(255, 180, 96, 255);
        default:
            return new Color(150, 170, 184, 255);
    }
}
