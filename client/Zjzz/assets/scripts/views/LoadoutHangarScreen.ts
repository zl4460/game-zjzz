import {
    Color,
    Label,
    Node,
    Sprite,
    UITransform,
} from 'cc';
import { loadItemIcon } from '../managers/ItemIconManager';
import { loadLoadoutSprite } from '../managers/LoadoutSpriteManager';
import {
    EquipmentSlot,
    LoadoutChipFamily,
} from '../models/LoadoutModel';
import {
    LoadoutHangarTab,
    LoadoutHangarView,
    LoadoutHangarViewModel,
} from './LoadoutHangarView';

export interface LoadoutHangarActions {
    selectSlot(slot: EquipmentSlot): void;
    selectTab(tab: LoadoutHangarTab): void;
    selectCandidate(itemId: string): void;
    confirmPart(): void;
    cancelPartPreview(): void;
    cyclePart(direction: 1 | -1): void;
    upgradeSlot(): void;
    selectChipSocket(socketIndex: number): void;
    selectChip(chipId: string): void;
    confirmChip(): void;
    removeChip(): void;
    changeChipPage(direction: -1 | 1): void;
    save(): void;
    openMain(): void;
}

interface SlotRefs {
    node: Node;
    title: Label | null;
    part: Label | null;
    level: Label | null;
    sockets: Label | null;
}

interface CandidateCardRefs {
    node: Node;
    glow: Node | null;
    background: Sprite | null;
    icon: Sprite | null;
    name: Label | null;
    meta: Label | null;
    stats: Label | null;
    lock: Node | null;
    slot: Node | null;
}

interface SocketRefs {
    node: Node;
    highlight: Node | null;
    background: Sprite | null;
    name: Label | null;
    chip: Label | null;
}

interface ChipCardRefs {
    node: Node;
    background: Sprite | null;
    icon: Sprite | null;
    name: Label | null;
    value: Label | null;
    count: Label | null;
}

const PART_LABELS: Readonly<Record<EquipmentSlot, string>> = Object.freeze({
    armor: '装甲',
    weapon: '武器',
});

/**
 * 两槽位机库对现有 HangarUI 预制体节点的适配器。
 * 隐藏四个旧槽位，把 Upper/Primary 两个现成卡片分别改作装甲和武器槽。
 */
export class LoadoutHangarScreen implements LoadoutHangarView {
    private readonly armorButton: Node | null;
    private readonly weaponButton: Node | null;
    private readonly slotRefs = new Map<EquipmentSlot, SlotRefs>();
    private readonly candidateCards: CandidateCardRefs[] = [];
    private readonly socketRefs: SocketRefs[] = [];
    private readonly chipCards: ChipCardRefs[] = [];
    private readonly tabButtons = new Map<LoadoutHangarTab, Node>();
    private readonly tabContents = new Map<LoadoutHangarTab, Node>();
    private currentModel: LoadoutHangarViewModel | null = null;
    private readonly candidateIds: Array<string | null> = [null, null, null];
    private readonly chipIds: Array<string | null> = [null, null, null, null];

    private readonly titleLabel: Label | null;
    private readonly blueprintLabel: Label | null;
    private readonly slotLabel: Label | null;
    private readonly partLabel: Label | null;
    private readonly statsLabel: Label | null;
    private readonly candidateLabel: Label | null;
    private readonly validationLabel: Label | null;
    private readonly statusLabel: Label | null;
    private readonly previewHint: Label | null;
    private readonly partsHint: Label | null;
    private readonly deltaPositive: Label | null;
    private readonly deltaNegative: Label | null;
    private readonly partDetailPanel: Node | null;
    private readonly partDetailTitle: Label | null;
    private readonly partDetailMeta: Label | null;
    private readonly partDetailStats: Label | null;
    private readonly partDetailReason: Label | null;
    private readonly confirmPartButton: Node | null;
    private readonly confirmPartLabel: Label | null;
    private readonly upgradeLevel: Label | null;
    private readonly upgradePips: Label | null;
    private readonly upgradeNext: Label | null;
    private readonly upgradePositive: Label | null;
    private readonly upgradeNegative: Label | null;
    private readonly upgradeCost: Label | null;
    private readonly upgradeReason: Label | null;
    private readonly upgradeButton: Node | null;
    private readonly upgradeButtonLabel: Label | null;
    private readonly chipHint: Label | null;
    private readonly chipDetailIcon: Sprite | null;
    private readonly chipDetailTitle: Label | null;
    private readonly chipDetailMeta: Label | null;
    private readonly chipDetailCurrent: Label | null;
    private readonly chipDeltaPositive: Label | null;
    private readonly chipDeltaNegative: Label | null;
    private readonly chipReason: Label | null;
    private readonly chipEmpty: Label | null;
    private readonly chipPageLabel: Label | null;
    private readonly chipPreviousButton: Node | null;
    private readonly chipNextButton: Node | null;
    private readonly confirmChipButton: Node | null;
    private readonly confirmChipLabel: Label | null;
    private readonly removeChipButton: Node | null;
    private readonly removeChipLabel: Label | null;
    private readonly previousButton: Node | null;
    private readonly nextButton: Node | null;
    private readonly saveButton: Node | null;
    private readonly mainButton: Node | null;

    constructor(
        private readonly root: Node,
        actions: LoadoutHangarActions,
    ) {
        this.armorButton = root.getChildByPath('LeftColumn/UpperButton');
        this.weaponButton = root.getChildByPath('LeftColumn/PrimaryButton');
        for (const name of [
            'CoreButton',
            'LowerButton',
            'SecondaryButton',
            'AuxButton',
        ]) {
            const node = root.getChildByPath(`LeftColumn/${name}`);
            if (node) {
                node.active = false;
            }
        }
        this.armorButton?.setPosition(0, 120, 0);
        this.weaponButton?.setPosition(0, 36, 0);
        this.titleLabel = label(root, 'TopBar/TitleLabel');
        this.blueprintLabel = label(root, 'TopBar/BlueprintLabel');
        this.slotLabel = label(root, 'RightPanel/SlotLabel');
        this.partLabel = label(root, 'RightPanel/PartLabel');
        this.statsLabel = label(root, 'RightPanel/StatsLabel');
        this.candidateLabel = label(root, 'RightPanel/PartsTab/CandidateLabel');
        this.validationLabel = label(root, 'RightPanel/ValidationLabel');
        this.statusLabel = label(root, 'RightPanel/StatusLabel');
        this.previewHint = label(root, 'PreviewPanel/PreviewHint');
        this.partsHint = label(root, 'RightPanel/PartsTab/PartsHint');
        this.deltaPositive = label(
            root,
            'RightPanel/PartsTab/DeltaPositiveLabel',
        );
        this.deltaNegative = label(
            root,
            'RightPanel/PartsTab/DeltaNegativeLabel',
        );
        this.partDetailPanel = root.getChildByPath(
            'RightPanel/PartsTab/PartDetailPanel',
        );
        this.partDetailTitle = label(
            this.partDetailPanel,
            'Title',
        );
        this.partDetailMeta = label(this.partDetailPanel, 'Meta');
        this.partDetailStats = label(this.partDetailPanel, 'Stats');
        this.partDetailReason = label(this.partDetailPanel, 'Reason');
        this.confirmPartButton = this.partDetailPanel?.getChildByName(
            'ConfirmButton',
        ) ?? null;
        this.confirmPartLabel = label(this.confirmPartButton, 'Label');
        this.upgradeLevel = label(
            root,
            'RightPanel/UpgradeTab/UpgradeLevelLabel',
        );
        this.upgradePips = label(
            root,
            'RightPanel/UpgradeTab/UpgradePipsLabel',
        );
        this.upgradeNext = label(
            root,
            'RightPanel/UpgradeTab/UpgradeNextLabel',
        );
        this.upgradePositive = label(
            root,
            'RightPanel/UpgradeTab/UpgradeDeltaPositive',
        );
        this.upgradeNegative = label(
            root,
            'RightPanel/UpgradeTab/UpgradeDeltaNegative',
        );
        this.upgradeCost = label(
            root,
            'RightPanel/UpgradeTab/UpgradeCostLabel',
        );
        this.upgradeReason = label(
            root,
            'RightPanel/UpgradeTab/UpgradeReasonLabel',
        );
        this.upgradeButton = root.getChildByPath(
            'RightPanel/UpgradeTab/UpgradeButton',
        );
        this.upgradeButtonLabel = label(this.upgradeButton, 'Label');
        this.chipHint = label(
            root,
            'RightPanel/ChipsTab/ChipHintLabel',
        );
        this.chipDetailIcon = sprite(
            root,
            'RightPanel/ChipsTab/ChipDetailIcon',
        );
        this.chipDetailTitle = label(
            root,
            'RightPanel/ChipsTab/ChipDetailTitle',
        );
        this.chipDetailMeta = label(
            root,
            'RightPanel/ChipsTab/ChipDetailMeta',
        );
        this.chipDetailCurrent = label(
            root,
            'RightPanel/ChipsTab/ChipDetailCurrent',
        );
        this.chipDeltaPositive = label(
            root,
            'RightPanel/ChipsTab/ChipDeltaPositive',
        );
        this.chipDeltaNegative = label(
            root,
            'RightPanel/ChipsTab/ChipDeltaNegative',
        );
        this.chipReason = label(
            root,
            'RightPanel/ChipsTab/ChipActionReason',
        );
        this.chipEmpty = label(
            root,
            'RightPanel/ChipsTab/ChipEmptyLabel',
        );
        this.chipPageLabel = label(
            root,
            'RightPanel/ChipsTab/ChipPageLabel',
        );
        this.chipPreviousButton = root.getChildByPath(
            'RightPanel/ChipsTab/ChipPreviousButton',
        );
        this.chipNextButton = root.getChildByPath(
            'RightPanel/ChipsTab/ChipNextButton',
        );
        this.confirmChipButton = root.getChildByPath(
            'RightPanel/ChipsTab/ConfirmChipButton',
        );
        this.confirmChipLabel = label(this.confirmChipButton, 'Label');
        this.removeChipButton = root.getChildByPath(
            'RightPanel/ChipsTab/RemoveChipButton',
        );
        this.removeChipLabel = label(this.removeChipButton, 'Label');
        this.previousButton = root.getChildByPath('BottomBar/PreviousButton');
        this.nextButton = root.getChildByPath('BottomBar/NextButton');
        this.saveButton = root.getChildByPath('BottomBar/SaveButton');
        this.mainButton = root.getChildByPath('BottomBar/MainButton');
        if (this.mainButton) {
            this.mainButton.active = false;
        }
        for (const button of [
            this.previousButton,
            this.nextButton,
            this.saveButton,
            this.mainButton,
        ]) {
            this.ensureTouchHeight(button, 88, 8);
        }
        this.moveCandidateNavigationToRow();

        this.cacheSlots();
        this.cacheTabs();
        this.cacheCards();
        this.setStaticLabels();
        this.bindActions(actions);
    }

    private ensureTouchHeight(
        node: Node | null,
        minimumHeight: number,
        verticalOffset: number,
    ): void {
        const transform = node?.getComponent(UITransform);
        if (!node || !transform || transform.height >= minimumHeight) {
            return;
        }
        transform.setContentSize(transform.width, minimumHeight);
        node.setPosition(
            node.position.x,
            node.position.y + verticalOffset,
            node.position.z,
        );
    }

    private moveCandidateNavigationToRow(): void {
        const row = this.root.getChildByPath(
            'RightPanel/PartsTab/CandidateRow',
        );
        if (!row || !this.previousButton || !this.nextButton) {
            return;
        }
        const rowWidth = row.getComponent(UITransform)?.width ?? 420;
        this.previousButton.setParent(row);
        this.nextButton.setParent(row);
        this.previousButton.setPosition(-rowWidth / 2 - 24, 0, 0);
        this.nextButton.setPosition(rowWidth / 2 + 24, 0, 0);
        for (const button of [this.previousButton, this.nextButton]) {
            button.getComponent(UITransform)?.setContentSize(72, 72);
        }
    }

    render(model: LoadoutHangarViewModel): void {
        this.currentModel = model;
        this.setLabel(this.titleLabel, '机库 / 两槽位装配中心');
        this.setLabel(this.blueprintLabel, model.resourcesLine);
        this.setLabel(
            this.slotLabel,
            `当前槽位：${model.activeSlotLabel}`
                + `${model.selectedItemMeta ? ` · ${model.selectedItemMeta}` : ''}`,
        );
        this.setLabel(this.partLabel, model.selectedItemName);
        this.setLabel(this.statsLabel, model.statsLines.join('\n'));
        this.renderTabs(model.activeTab);
        this.renderSlots(model);
        this.renderCandidates(model);
        this.renderPartPreview(model);
        this.renderUpgrade(model);
        this.renderChips(model);
        const valid = model.validationErrors.length === 0;
        this.setLabel(
            this.validationLabel,
            valid
                ? '蓝图合法'
                : model.validationErrors.join('\n'),
        );
        if (this.validationLabel) {
            this.validationLabel.color = valid
                ? new Color(125, 232, 183, 255)
                : new Color(255, 148, 108, 255);
        }
        this.tintButton(this.saveButton, valid);
    }

    showStatus(message: string): void {
        this.setLabel(this.statusLabel, message);
        if (this.statusLabel) {
            this.statusLabel.color = /失败|不合法|不足|无法/.test(message)
                ? new Color(255, 164, 118, 255)
                : /成功|已保存|已装备|Lv\./.test(message)
                    ? new Color(128, 235, 172, 255)
                    : new Color(164, 190, 204, 255);
        }
    }

    showPending(pending: boolean, message = '正在同步服务端，请稍候'): void {
        if (pending) {
            this.setLabel(this.statusLabel, message);
            if (this.statusLabel) {
                this.statusLabel.color = new Color(166, 224, 245, 255);
            }
        }
        const actionable = !pending;
        this.tintButton(this.confirmPartButton, actionable);
        this.tintButton(this.upgradeButton, actionable);
        this.tintButton(this.confirmChipButton, actionable);
        this.tintButton(this.removeChipButton, actionable);
        this.tintButton(this.saveButton, actionable);
        if (!pending && this.currentModel) {
            this.render(this.currentModel);
        }
    }

    private setStaticLabels(): void {
        this.setLabel(
            label(this.root, 'LeftColumn/ColumnTitle'),
            '装备槽',
        );
        this.setLabel(
            label(this.root, 'LeftColumn/SlotHint'),
            '一个装甲 + 一个武器',
        );
        this.setLabel(
            label(this.root, 'RightPanel/TabRow/TabParts/Label'),
            '装备',
        );
        this.setLabel(
            label(this.root, 'RightPanel/TabRow/TabUpgrade/Label'),
            '强化',
        );
        this.setLabel(
            label(this.root, 'RightPanel/TabRow/TabChips/Label'),
            '芯片',
        );
        this.setLabel(
            this.previewHint,
            '装甲八方向 · 武器独立旋转',
        );
        this.setLabel(
            this.partsHint,
            '点击图标查看装备详情，确认后替换当前装备',
        );
        this.setLabel(
            this.saveButton ? label(this.saveButton, 'Label') : null,
            '返回主城',
        );
        this.setLabel(this.previousButton ? label(this.previousButton, 'Label') : null, '‹');
        this.setLabel(this.nextButton ? label(this.nextButton, 'Label') : null, '›');
        this.setLabel(this.mainButton ? label(this.mainButton, 'Label') : null, '返回主城');
    }

    private cacheSlots(): void {
        for (const [slot, node] of [
            ['armor', this.armorButton],
            ['weapon', this.weaponButton],
        ] as Array<[EquipmentSlot, Node | null]>) {
            if (!node) {
                continue;
            }
            this.slotRefs.set(slot, {
                node,
                title: label(node, 'Label'),
                part: label(node, 'PartLabel'),
                level: label(node, 'LevelLabel'),
                sockets: label(node, 'SocketLabel'),
            });
        }
    }

    private cacheTabs(): void {
        for (const [name, tab, content] of [
            ['TabParts', 'equipment', 'PartsTab'],
            ['TabUpgrade', 'upgrade', 'UpgradeTab'],
            ['TabChips', 'chips', 'ChipsTab'],
        ] as Array<[string, LoadoutHangarTab, string]>) {
            const button = this.root.getChildByPath(
                `RightPanel/TabRow/${name}`,
            );
            const panel = this.root.getChildByPath(
                `RightPanel/${content}`,
            );
            if (button) {
                this.tabButtons.set(tab, button);
            }
            if (panel) {
                this.tabContents.set(tab, panel);
            }
        }
    }

    private cacheCards(): void {
        for (let index = 1; index <= 3; index += 1) {
            const node = this.root.getChildByPath(
                `RightPanel/PartsTab/CandidateRow/CandidateCard${index}`,
            );
            if (node) {
                const cardName = label(node, 'CardName');
                const cardMeta = label(node, 'CardMeta');
                const cardStats = label(node, 'CardStats');
                if (cardStats) {
                    cardStats.fontSize = 11;
                    cardStats.lineHeight = 14;
                }
                if (cardMeta) {
                    cardMeta.fontSize = 11;
                }
                this.candidateCards.push({
                    node,
                    glow: node.getChildByName('CandidateGlow'),
                    background: sprite(node, 'CardBg'),
                    icon: sprite(node, 'CardIcon'),
                    name: cardName,
                    meta: cardMeta,
                    stats: cardStats,
                    lock: node.getChildByName('LockIcon'),
                    slot: node.getChildByName('CardSlot'),
                });
            }
        }
        for (const index of [0, 1]) {
            const node = this.root.getChildByPath(
                `RightPanel/ChipsTab/Socket${index}`,
            );
            if (node) {
                this.socketRefs.push({
                    node,
                    highlight: node.getChildByName('Highlight'),
                    background: sprite(node, 'Background'),
                    name: label(node, 'SocketName'),
                    chip: label(node, 'SocketChip'),
                });
            }
        }
        for (let index = 1; index <= 4; index += 1) {
            const node = this.root.getChildByPath(
                `RightPanel/ChipsTab/ChipCard${index}`,
            );
            if (node) {
                this.chipCards.push({
                    node,
                    background: sprite(node, 'CardBg')
                        ?? node.getComponent(Sprite),
                    icon: sprite(node, 'ChipIcon'),
                    name: label(node, 'ChipName'),
                    value: label(node, 'ChipValue'),
                    count: label(node, 'ChipCount'),
                });
            }
        }
    }

    private bindActions(actions: LoadoutHangarActions): void {
        this.armorButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.selectSlot('armor'),
        );
        this.weaponButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.selectSlot('weapon'),
        );
        this.tabButtons.forEach((node, tab) => {
            node.on(Node.EventType.TOUCH_END, () => actions.selectTab(tab));
        });
        this.candidateCards.forEach((card, index) => {
            card.node.on(Node.EventType.TOUCH_END, () => {
                const id = this.candidateIds[index];
                if (id) {
                    actions.selectCandidate(id);
                }
            });
        });
        this.confirmPartButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.confirmPart(),
        );
        this.partDetailPanel
            ?.getChildByName('CancelButton')
            ?.on(Node.EventType.TOUCH_END, () => actions.cancelPartPreview());
        this.upgradeButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.upgradeSlot(),
        );
        this.socketRefs.forEach((socket, index) => {
            socket.node.on(
                Node.EventType.TOUCH_END,
                () => actions.selectChipSocket(index),
            );
        });
        this.chipCards.forEach((card, index) => {
            card.node.on(Node.EventType.TOUCH_END, () => {
                const id = this.chipIds[index];
                if (id) {
                    actions.selectChip(id);
                }
            });
        });
        this.confirmChipButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.confirmChip(),
        );
        this.removeChipButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.removeChip(),
        );
        this.chipPreviousButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.changeChipPage(-1),
        );
        this.chipNextButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.changeChipPage(1),
        );
        this.previousButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.cyclePart(-1),
        );
        this.nextButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.cyclePart(1),
        );
        this.saveButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.openMain(),
        );
        this.mainButton?.on(
            Node.EventType.TOUCH_END,
            () => actions.openMain(),
        );
    }

    private renderTabs(active: LoadoutHangarTab): void {
        this.tabButtons.forEach((button, tab) => {
            const highlight = button.getChildByName('Highlight');
            if (highlight) {
                highlight.active = tab === active;
            }
            const text = label(button, 'Label');
            if (text) {
                text.color = tab === active
                    ? new Color(238, 247, 252, 255)
                    : new Color(165, 190, 205, 255);
            }
        });
        this.tabContents.forEach((content, tab) => {
            content.active = tab === active;
        });
    }

    private renderSlots(model: LoadoutHangarViewModel): void {
        const summaries = new Map(
            model.slotSummaries.map((summary) => [summary.slot, summary]),
        );
        for (const [slot, refs] of this.slotRefs) {
            const summary = summaries.get(slot);
            if (!summary) {
                continue;
            }
            const selected = slot === model.activeSlot;
            const highlight = refs.node.getChildByName('Highlight');
            if (highlight) {
                highlight.active = selected;
            }
            this.setLabel(refs.title, PART_LABELS[slot]);
            this.setLabel(refs.part, summary.itemName);
            this.setLabel(refs.level, `Lv.${summary.level}`);
            this.setLabel(refs.sockets, summary.socketText);
            if (refs.title) {
                refs.title.color = selected
                    ? new Color(238, 247, 252, 255)
                    : new Color(190, 214, 228, 255);
            }
            if (refs.level) {
                refs.level.color = selected
                    ? new Color(124, 231, 255, 255)
                    : new Color(155, 180, 198, 255);
            }
            if (refs.sockets) {
                refs.sockets.color = selected
                    ? new Color(124, 231, 255, 255)
                    : new Color(155, 180, 198, 255);
            }
        }
    }

    private renderCandidates(model: LoadoutHangarViewModel): void {
        const pageStart = Math.max(
            0,
            Math.min(
                model.candidateIndex - 1,
                Math.max(0, model.candidates.length - this.candidateCards.length),
            ),
        );
        const visible = model.candidates.slice(
            pageStart,
            pageStart + this.candidateCards.length,
        );
        const total = Math.max(1, model.candidates.length);
        this.setLabel(
            this.candidateLabel,
            `装备 ${model.candidateIndex + 1}/${total}`
                + ` · 显示 ${pageStart + 1}-`
                + `${pageStart + Math.max(1, visible.length)}/${total}`,
        );
        const spacing = visible.length >= 3 ? 136 : 142;
        const startX = -((visible.length - 1) * spacing) / 2;
        this.candidateCards.forEach((card, index) => {
            const candidate = visible[index];
            this.candidateIds[index] = candidate?.id ?? null;
            card.node.active = Boolean(candidate);
            if (!candidate) {
                return;
            }
            card.node.setPosition(startX + index * spacing, 0, 0);
            if (card.glow) {
                card.glow.active = candidate.selected || candidate.previewed;
            }
            if (card.background) {
                card.background.color = candidate.selected || candidate.previewed
                    ? new Color(255, 255, 255, 255)
                    : new Color(195, 216, 228, 255);
            }
            if (card.slot) {
                card.slot.active = false;
            }
            if (card.lock) {
                card.lock.active = candidate.locked;
            }
            if (card.icon) {
                card.icon.spriteFrame = null;
                card.icon.sizeMode = Sprite.SizeMode.CUSTOM;
                card.icon.node.getComponent(UITransform)
                    ?.setContentSize(66, 66);
                loadLoadoutSprite(candidate.iconPath, (frame) => {
                    if (
                        frame
                        && card.icon
                        && this.candidateIds[index] === candidate.id
                    ) {
                        card.icon.spriteFrame = frame;
                    }
                });
            }
            this.setLabel(card.name, candidate.name);
            this.setLabel(
                card.meta,
                `${candidate.qualityLabel} · ${candidate.tier} · ${candidate.stateLabel}`,
            );
            this.setLabel(card.stats, candidate.summary);
            if (card.meta) {
                card.meta.color = candidate.selected
                    ? new Color(124, 231, 255, 255)
                    : candidate.valid
                        ? new Color(128, 235, 172, 255)
                        : new Color(255, 180, 96, 255);
            }
        });
    }

    private renderPartPreview(model: LoadoutHangarViewModel): void {
        const preview = model.partPreview;
        if (!preview) {
            if (this.partDetailPanel) {
                this.partDetailPanel.active = false;
            }
            if (this.deltaPositive) {
                this.deltaPositive.node.active = true;
                this.setLabel(this.deltaPositive, '点击装备卡查看详情');
                this.deltaPositive.color = new Color(155, 180, 198, 255);
            }
            this.setLabel(this.deltaNegative, '');
            return;
        }
        if (this.partDetailPanel) {
            this.partDetailPanel.active = true;
        }
        if (this.deltaPositive) {
            this.deltaPositive.node.active = false;
        }
        if (this.deltaNegative) {
            this.deltaNegative.node.active = false;
        }
        this.setLabel(this.partDetailTitle, preview.name);
        this.setLabel(this.partDetailMeta, preview.meta);
        this.setLabel(this.partDetailStats, preview.summary);
        const comparison = preview.comparison
            ? [
                preview.comparison.positive.length > 0
                    ? `提升：${preview.comparison.positive.join('  ')}`
                    : '',
                preview.comparison.negative.length > 0
                    ? `代价：${preview.comparison.negative.join('  ')}`
                    : '',
            ].filter(Boolean).join('\n')
            : '';
        this.setLabel(
            this.partDetailReason,
            preview.canConfirm ? comparison || '属性无变化' : preview.reason,
        );
        if (this.partDetailReason) {
            this.partDetailReason.color = preview.canConfirm
                ? new Color(155, 180, 198, 255)
                : new Color(255, 180, 96, 255);
        }
        this.setLabel(this.confirmPartLabel, preview.actionLabel);
        this.tintButton(this.confirmPartButton, preview.canConfirm);
        if (this.confirmPartLabel) {
            this.confirmPartLabel.color = preview.canConfirm
                ? new Color(35, 24, 13, 255)
                : new Color(110, 116, 120, 255);
        }
    }

    private renderUpgrade(model: LoadoutHangarViewModel): void {
        const upgrade = model.upgrade;
        this.setLabel(
            this.upgradeLevel,
            `${upgrade.label}共享强化 · Lv.${upgrade.level}`,
        );
        this.setLabel(
            this.upgradePips,
            upgrade.milestones
                .map(
                    (milestone) =>
                        `Lv.${milestone.level} ${milestone.name}`
                        + `${milestone.unlocked ? ' ✓' : ' ○'}`,
                )
                .join(' · '),
        );
        const nextMilestone = upgrade.nextLevel
            ? upgrade.milestones.find(
                (milestone) => milestone.level === upgrade.nextLevel,
            )
            : null;
        this.setLabel(
            this.upgradeNext,
            upgrade.nextLevel === null
                ? '已达到安全等级上限'
                : `下一等级 Lv.${upgrade.nextLevel}`
                    + (nextMilestone ? `：${nextMilestone.description}` : ''),
        );
        this.setLabel(
            this.upgradeCost,
            upgrade.cost
                ? `金属 ${upgrade.cost.metal}  · 晶体 ${upgrade.cost.crystal}`
                    + `  · 校准芯片 ${upgrade.cost.calibrationChips}`
                : 'Lv.9999',
        );
        this.setLabel(
            this.upgradePositive,
            upgrade.positive.length > 0
                ? `提升：${upgrade.positive.join('  ')}`
                : upgrade.cost ? '属性无变化' : '',
        );
        this.setLabel(
            this.upgradeNegative,
            upgrade.negative.length > 0
                ? `代价：${upgrade.negative.join('  ')}`
                : '',
        );
        if (this.upgradeNegative) {
            this.upgradeNegative.node.active = upgrade.negative.length > 0;
        }
        this.setLabel(this.upgradeReason, upgrade.reason);
        if (this.upgradeReason) {
            this.upgradeReason.color = upgrade.reason.startsWith('材料不足')
                ? new Color(255, 180, 96, 255)
                : new Color(155, 180, 198, 255);
        }
        this.tintButton(this.upgradeButton, upgrade.affordable);
        this.setLabel(
            this.upgradeButtonLabel,
            upgrade.nextLevel === null
                ? '已达上限'
                : `强化到 Lv.${upgrade.nextLevel}`,
        );
        if (this.upgradeButtonLabel) {
            this.upgradeButtonLabel.color = upgrade.affordable
                ? new Color(35, 24, 13, 255)
                : new Color(110, 116, 120, 255);
        }
    }

    private renderChips(model: LoadoutHangarViewModel): void {
        this.socketRefs.forEach((refs, index) => {
            const socket = model.sockets[index];
            if (!socket) {
                refs.node.active = false;
                return;
            }
            refs.node.active = true;
            if (refs.highlight) {
                refs.highlight.active = index === model.selectedSocketIndex;
            }
            if (refs.background) {
                refs.background.color = socket.unlocked
                    ? new Color(255, 255, 255, 255)
                    : new Color(142, 155, 164, 225);
            }
            this.setLabel(refs.name, socket.label);
            this.setLabel(
                refs.chip,
                !socket.unlocked
                    ? `Lv.${socket.unlockLevel} 解锁`
                    : socket.chipName || '空槽',
            );
            if (refs.chip) {
                refs.chip.color = !socket.unlocked
                    ? new Color(145, 158, 168, 255)
                    : socket.chipId
                        ? new Color(124, 231, 255, 255)
                        : new Color(185, 210, 222, 255);
            }
        });
        const socket = model.sockets[model.selectedSocketIndex];
        this.setLabel(
            this.chipHint,
            socket
                ? `${socket.label} · ${socket.unlocked
                    ? socket.chipName || '空槽'
                    : `Lv.${socket.unlockLevel} 解锁`}`
                : '请选择芯片槽',
        );
        this.setLabel(this.chipPageLabel, `${model.chipPage + 1}/${model.chipPageCount}`);
        this.tintButton(this.chipPreviousButton, model.chipPage > 0);
        this.tintButton(
            this.chipNextButton,
            model.chipPage < model.chipPageCount - 1,
        );
        this.chipCards.forEach((card, index) => {
            const option = model.chipOptions[index];
            this.chipIds[index] = option?.id ?? null;
            card.node.active = Boolean(option);
            if (!option) {
                return;
            }
            this.setLabel(card.name, option.name);
            this.setLabel(card.value, option.valueText);
            this.setLabel(card.count, `×${option.count}`);
            if (card.background) {
                card.background.color = option.selected
                    ? new Color(154, 231, 250, 255)
                    : option.count > 0
                        ? new Color(255, 255, 255, 255)
                        : new Color(145, 154, 162, 225);
            }
            if (card.name) {
                card.name.color = option.count > 0
                    ? new Color(238, 245, 251, 255)
                    : new Color(145, 158, 168, 255);
            }
            if (card.count) {
                card.count.color = option.count > 0
                    ? new Color(234, 243, 249, 255)
                    : new Color(255, 180, 96, 255);
            }
            const icon = chipIcon(option.family);
            if (card.icon) {
                card.icon.node.active = Boolean(icon);
                card.icon.spriteFrame = null;
                if (icon) {
                    loadItemIcon(icon, (frame) => {
                        if (
                            frame
                            && card.icon
                            && this.chipIds[index] === option.id
                        ) {
                            card.icon.spriteFrame = frame;
                        }
                    });
                }
            }
        });
        if (this.chipEmpty) {
            this.chipEmpty.node.active = model.chipOptions.length === 0;
        }
        const detail = model.chipDetail;
        this.tintButton(this.confirmChipButton, Boolean(detail?.canConfirm));
        this.setLabel(this.confirmChipLabel, detail?.actionLabel ?? '选择芯片');
        this.tintButton(this.removeChipButton, Boolean(detail?.canRemove));
        this.setLabel(this.removeChipLabel, '卸下');
        if (detail) {
            this.setLabel(this.chipDetailTitle, detail.name);
            this.setLabel(
                this.chipDetailMeta,
                `${detail.qualityLabel} · ${detail.valueText}`
                    + ` · 库存 ×${detail.inventoryCount}`,
            );
            this.setLabel(
                this.chipDetailCurrent,
                `当前：${detail.currentChipName}`,
            );
            this.setLabel(
                this.chipDeltaPositive,
                `效果：${detail.valueText}`,
            );
            this.setLabel(this.chipDeltaNegative, '');
            this.setLabel(this.chipReason, detail.reason);
            if (this.chipReason) {
                this.chipReason.color = detail.reason
                    ? new Color(255, 180, 96, 255)
                    : new Color(155, 180, 198, 255);
            }
            const icon = chipIcon(detail.family);
            if (this.chipDetailIcon) {
                this.chipDetailIcon.node.active = Boolean(icon);
                this.chipDetailIcon.spriteFrame = null;
                if (icon) {
                    loadItemIcon(icon, (frame) => {
                        if (
                            frame
                            && this.chipDetailIcon
                            && this.currentModel?.selectedChipId === detail.id
                        ) {
                            this.chipDetailIcon.spriteFrame = frame;
                        }
                    });
                }
            }
        } else {
            this.setLabel(this.chipDetailTitle, '选择下方芯片查看详情');
            this.setLabel(this.chipDetailMeta, '');
            this.setLabel(this.chipDetailCurrent, '');
            this.setLabel(this.chipDeltaPositive, '');
            this.setLabel(this.chipDeltaNegative, '');
            this.setLabel(this.chipReason, '');
            if (this.chipDetailIcon) {
                this.chipDetailIcon.node.active = false;
            }
        }
    }

    private tintButton(node: Node | null, enabled: boolean): void {
        const component = node?.getComponent(Sprite);
        if (component) {
            component.color = enabled
                ? new Color(255, 255, 255, 255)
                : new Color(130, 142, 152, 215);
        }
    }

    private setLabel(label: Label | null, text: string): void {
        if (label && label.string !== text) {
            label.string = text;
        }
    }
}

function nodeAt(root: Node | null, path: string): Node | null {
    return root ? root.getChildByPath(path) : null;
}

function label(root: Node | null, path: string): Label | null {
    return nodeAt(root, path)?.getComponent(Label) ?? null;
}

function sprite(root: Node | null, path: string): Sprite | null {
    return nodeAt(root, path)?.getComponent(Sprite) ?? null;
}

function chipIcon(family: LoadoutChipFamily): string | null {
    switch (family) {
        case 'firepower':
            return 'chip-firepower';
        case 'armor':
            return 'chip-armor';
        case 'hp':
            return 'chip-hp';
        case 'energy':
            return 'chip-energy';
        case 'rate':
            return 'chip-rate';
        case 'penetration':
            return 'chip-penetration';
    }
}
