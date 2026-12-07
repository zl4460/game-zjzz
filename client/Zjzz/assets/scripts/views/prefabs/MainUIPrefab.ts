import {
    _decorator,
    Color,
    Component,
    Label,
    Node,
    ProgressBar,
    Sprite,
    view,
} from 'cc';
import {
    ArenaBoard,
    ArenaOpponent,
    ServerProgress,
} from '../../models/P1Model';
import { ServerWallet } from '../../models/ServerModel';

const { ccclass, property } = _decorator;

export interface MainUiActions {
    openHangar(): void;
    launchCampaign(): void;
    launchExpedition(): void;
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

    onLoad(): void {
        const fill = this.mainProgressBar?.node
            .getChildByName('MainProgressFill')
            ?.getComponent(Sprite);
        if (fill) {
            fill.color = new Color(78, 219, 249, 255);
        }
    }

    bindActions(actions: MainUiActions): void {
        this.fitToViewport();
        this.actions = actions;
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
    }

    render(
        nickname: string,
        wallet: ServerWallet,
        progress: ServerProgress,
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
            `主机甲完整度 ${progress.hullCondition}%`,
        );
        this.setLabel(
            this.progressLabel,
            `主线推进 ${progress.mainProgress}%   XP ${progress.xp}/${progress.xpToNext}`,
        );
        if (this.mainProgressBar) {
            this.mainProgressBar.progress = Math.max(
                0,
                Math.min(1, progress.mainProgress / 100),
            );
        }
        const p1Completed = progress.stages['p1-01-wasteland-relay']?.completions ?? 0;
        this.setLabel(
            this.missionLabel,
            p1Completed > 0
                ? '下一目标：异步竞技验证'
                : '下一目标：突破废土中继站',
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
