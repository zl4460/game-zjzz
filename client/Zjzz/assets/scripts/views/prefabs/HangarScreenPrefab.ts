import {
    _decorator,
    Color,
    Component,
    Label,
    Node,
    Sprite,
} from 'cc';
import { BlueprintSelection } from '../../models/BlueprintModel';
import { ChipDefinition } from '../../models/PartGrowthModel';
import { loadItemIcon } from '../../managers/ItemIconManager';
import { loadPartIcon } from '../../managers/PartIconManager';
import {
    HangarCandidateViewModel,
    HangarComparison,
    HangarSlot,
    HangarView,
    HangarViewModel,
} from '../HangarView';

const { ccclass, property } = _decorator;

export interface HangarScreenActions {
    selectSlot(slot: HangarSlot): void;
    selectCandidate(partId: string): void;
    confirmPart(): void;
    cancelPartPreview(): void;
    cyclePart(direction: 1 | -1): void;
    upgradeSlot(): void;
    selectChipSocket(socketIndex: number): void;
    selectChip(chipId: string): void;
    confirmChip(socketIndex: number, chipId: string): void;
    removeChip(socketIndex: number): void;
    save(): void;
    openMain(): void;
}

type HangarTab = 'parts' | 'upgrade' | 'chips';

interface CandidateCardRefs {
    node: Node;
    glow: Node | null;
    background: Sprite | null;
    icon: Sprite | null;
    name: Label | null;
    meta: Label | null;
    stats: Label | null;
    lock: Node | null;
    partId: string | null;
}

interface SlotRefs {
    node: Node;
    partLabel: Label | null;
    levelLabel: Label | null;
    socketLabel: Label | null;
}

interface SocketRefs {
    node: Node;
    highlight: Node | null;
    background: Sprite | null;
    chipLabel: Label | null;
}

interface ChipCardRefs {
    node: Node;
    background: Sprite | null;
    icon: Sprite | null;
    name: Label | null;
    value: Label | null;
    count: Label | null;
    chipId: string | null;
}

@ccclass('HangarScreenPrefab')
export class HangarScreenPrefab extends Component implements HangarView {
    @property(Label)
    blueprintLabel: Label | null = null;

    @property(Label)
    slotLabel: Label | null = null;

    @property(Label)
    partLabel: Label | null = null;

    @property(Label)
    candidateLabel: Label | null = null;

    @property(Label)
    statsLabel: Label | null = null;

    @property(Label)
    validationLabel: Label | null = null;

    @property(Label)
    statusLabel: Label | null = null;

    @property(Node)
    previewAnchor: Node | null = null;

    @property(Node)
    coreButton: Node | null = null;

    @property(Node)
    upperButton: Node | null = null;

    @property(Node)
    lowerButton: Node | null = null;

    @property(Node)
    primaryButton: Node | null = null;

    @property(Node)
    secondaryButton: Node | null = null;

    @property(Node)
    auxButton: Node | null = null;

    @property(Node)
    previousButton: Node | null = null;

    @property(Node)
    nextButton: Node | null = null;

    @property(Node)
    saveButton: Node | null = null;

    @property(Node)
    mainButton: Node | null = null;

    private previewRenderer: ((selection: BlueprintSelection) => void) | null = null;
    private lastValidation = '';
    private lastStatus = '';
    private validationValid = true;
    private currentModel: HangarViewModel | null = null;
    private currentSlot: HangarSlot | null = null;
    private currentPartId: string | null = null;
    private activeTab: HangarTab = 'parts';
    private chipPage = 0;
    private upgradeEnabled = false;

    private readonly tabButtons = new Map<HangarTab, Node>();
    private readonly tabContents = new Map<HangarTab, Node>();
    private readonly slotRefs = new Map<HangarSlot, SlotRefs>();
    private readonly candidateCards: CandidateCardRefs[] = [];
    private readonly socketRefs: SocketRefs[] = [];
    private readonly chipCards: ChipCardRefs[] = [];

    private deltaPositiveLabel: Label | null = null;
    private deltaNegativeLabel: Label | null = null;
    private partDetailPanel: Node | null = null;
    private partDetailTitle: Label | null = null;
    private partDetailMeta: Label | null = null;
    private partDetailStats: Label | null = null;
    private partDetailReason: Label | null = null;
    private confirmPartButton: Node | null = null;
    private confirmPartLabel: Label | null = null;
    private upgradeLevelLabel: Label | null = null;
    private upgradePipsLabel: Label | null = null;
    private upgradeNextLabel: Label | null = null;
    private upgradeDeltaPositive: Label | null = null;
    private upgradeDeltaNegative: Label | null = null;
    private upgradeCostLabel: Label | null = null;
    private upgradeReasonLabel: Label | null = null;
    private upgradeButton: Node | null = null;
    private upgradeButtonLabel: Label | null = null;
    private removeChipButton: Node | null = null;
    private removeChipLabel: Label | null = null;
    private confirmChipButton: Node | null = null;
    private confirmChipLabel: Label | null = null;
    private chipHintLabel: Label | null = null;
    private chipDetailIcon: Sprite | null = null;
    private chipDetailTitle: Label | null = null;
    private chipDetailMeta: Label | null = null;
    private chipDetailCurrent: Label | null = null;
    private chipDeltaPositive: Label | null = null;
    private chipDeltaNegative: Label | null = null;
    private chipActionReason: Label | null = null;
    private chipEmptyLabel: Label | null = null;
    private chipPreviousButton: Node | null = null;
    private chipNextButton: Node | null = null;
    private chipPageLabel: Label | null = null;

    bindActions(actions: HangarScreenActions): void {
        this.cacheNodes(actions);
        this.coreButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('core'));
        this.upperButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('upper'));
        this.lowerButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('lower'));
        this.primaryButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('primaryWeapon'));
        this.secondaryButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('secondaryWeapon'));
        this.auxButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('aux'));
        this.previousButton?.on(Node.EventType.TOUCH_END, () => actions.cyclePart(-1));
        this.nextButton?.on(Node.EventType.TOUCH_END, () => actions.cyclePart(1));
        this.saveButton?.on(Node.EventType.TOUCH_END, () => actions.save());
        this.mainButton?.on(Node.EventType.TOUCH_END, () => actions.openMain());
        this.switchTab('parts');
    }

    setPreviewRenderer(renderer: (selection: BlueprintSelection) => void): void {
        this.previewRenderer = renderer;
    }

    render(model: HangarViewModel): void {
        this.currentModel = model;
        if (this.currentSlot !== model.activeSlot) {
            this.currentSlot = model.activeSlot;
        }
        const selectedPartId = model.selection[model.activeSlot] ?? null;
        if (this.currentPartId !== selectedPartId) {
            this.currentPartId = selectedPartId;
            this.chipPage = 0;
        }
        this.setLabel(this.blueprintLabel, model.blueprintName);
        const selectedMeta = model.selectedPartMeta
            ? ` · ${model.selectedPartMeta}`
            : '';
        this.setLabel(
            this.slotLabel,
            `当前槽位：${model.slotLabel}${selectedMeta}`,
        );
        this.setLabel(this.partLabel, model.selectedPartName);
        this.setLabel(
            this.candidateLabel,
            `候选 ${model.candidateIndex + 1}/${Math.max(1, model.candidateCount)}`,
        );
        this.setLabel(this.statsLabel, [
            `耐久 ${model.stats.hp}  装甲 ${model.stats.armor}  重量 ${model.stats.mass}`,
            `速度 ${model.stats.speed.toFixed(1)}  火力 ${model.stats.firepower}`,
            `能源 ${model.stats.energyDemand}/${model.stats.energyCapacity}  回能 ${model.stats.energyRegen}`,
        ].join('\n'));
        this.previewRenderer?.({ ...model.selection });
        this.renderSlots(model);
        this.renderCandidates(model);
        this.renderComparison(model.comparison);
        this.renderPartPreview(model);
        this.renderUpgrade(model);
        this.renderChips(model);
    }

    showValidation(errors: readonly string[]): void {
        const text = errors.length === 0
            ? '蓝图合法'
            : errors.length <= 2
                ? errors.join('\n')
                : `${errors[0]}\n另有 ${errors.length - 1} 项问题`;
        if (text !== this.lastValidation) {
            this.lastValidation = text;
            this.setLabel(this.validationLabel, text);
            if (this.validationLabel) {
                this.validationLabel.color = errors.length === 0
                    ? new Color(125, 232, 183, 255)
                    : new Color(255, 142, 105, 255);
            }
        }
        this.validationValid = errors.length === 0;
        this.updateActionAvailability();
    }

    showSaveStatus(message: string): void {
        if (message !== this.lastStatus) {
            this.lastStatus = message;
            this.setLabel(this.statusLabel, message);
            if (this.statusLabel) {
                this.statusLabel.color = statusColor(message);
            }
        }
    }

    private cacheNodes(actions: HangarScreenActions): void {
        const right = this.node.getChildByName('RightPanel');
        const tabRow = right?.getChildByName('TabRow');
        for (const [nodeName, tab] of [
            ['TabParts', 'parts'],
            ['TabUpgrade', 'upgrade'],
            ['TabChips', 'chips'],
        ] as Array<[string, HangarTab]>) {
            const button = tabRow?.getChildByName(nodeName) ?? null;
            const content = right?.getChildByName(
                tab === 'parts'
                    ? 'PartsTab'
                    : tab === 'upgrade'
                        ? 'UpgradeTab'
                        : 'ChipsTab',
            ) ?? null;
            if (button) {
                this.tabButtons.set(tab, button);
                button.on(Node.EventType.TOUCH_END, () => this.switchTab(tab));
            }
            if (content) {
                this.tabContents.set(tab, content);
            }
        }

        const slots: Array<[HangarSlot, Node | null]> = [
            ['core', this.coreButton],
            ['upper', this.upperButton],
            ['lower', this.lowerButton],
            ['primaryWeapon', this.primaryButton],
            ['secondaryWeapon', this.secondaryButton],
            ['aux', this.auxButton],
        ];
        for (const [slot, node] of slots) {
            if (!node) {
                continue;
            }
            this.slotRefs.set(slot, {
                node,
                partLabel: node.getChildByName('PartLabel')?.getComponent(Label)
                    ?? null,
                levelLabel: node.getChildByName('LevelLabel')?.getComponent(Label)
                    ?? null,
                socketLabel: node.getChildByName('SocketLabel')?.getComponent(Label)
                    ?? null,
            });
        }

        const partsTab = this.tabContents.get('parts') ?? null;
        this.deltaPositiveLabel = partsTab
            ?.getChildByName('DeltaPositiveLabel')
            ?.getComponent(Label) ?? null;
        this.deltaNegativeLabel = partsTab
            ?.getChildByName('DeltaNegativeLabel')
            ?.getComponent(Label) ?? null;
        this.partDetailPanel = partsTab?.getChildByName('PartDetailPanel')
            ?? null;
        this.partDetailTitle = this.partDetailPanel
            ?.getChildByName('Title')?.getComponent(Label) ?? null;
        this.partDetailMeta = this.partDetailPanel
            ?.getChildByName('Meta')?.getComponent(Label) ?? null;
        this.partDetailStats = this.partDetailPanel
            ?.getChildByName('Stats')?.getComponent(Label) ?? null;
        this.partDetailReason = this.partDetailPanel
            ?.getChildByName('Reason')?.getComponent(Label) ?? null;
        this.confirmPartButton = this.partDetailPanel
            ?.getChildByName('ConfirmButton') ?? null;
        this.confirmPartLabel = this.confirmPartButton
            ?.getChildByName('Label')?.getComponent(Label) ?? null;
        this.confirmPartButton?.on(Node.EventType.TOUCH_END, () => {
            if (this.currentModel?.partPreview?.canConfirm) {
                actions.confirmPart();
            }
        });
        this.partDetailPanel
            ?.getChildByName('CancelButton')
            ?.on(Node.EventType.TOUCH_END, () => actions.cancelPartPreview());
        const candidateRow = partsTab?.getChildByName('CandidateRow');
        this.candidateCards.length = 0;
        for (let index = 1; index <= 3; index += 1) {
            const node = candidateRow?.getChildByName(`CandidateCard${index}`)
                ?? null;
            if (!node) {
                continue;
            }
            const card: CandidateCardRefs = {
                node,
                glow: node.getChildByName('CandidateGlow'),
                background: node.getChildByName('CardBg')?.getComponent(Sprite)
                    ?? null,
                icon: node.getChildByName('CardIcon')?.getComponent(Sprite)
                    ?? null,
                name: node.getChildByName('CardName')?.getComponent(Label)
                    ?? null,
                meta: node.getChildByName('CardMeta')?.getComponent(Label)
                    ?? null,
                stats: node.getChildByName('CardStats')?.getComponent(Label)
                    ?? null,
                lock: node.getChildByName('LockIcon'),
                partId: null,
            };
            node.on(Node.EventType.TOUCH_END, () => {
                if (card.partId) {
                    actions.selectCandidate(card.partId);
                }
            });
            this.candidateCards.push(card);
        }

        const upgradeTab = this.tabContents.get('upgrade') ?? null;
        this.upgradeLevelLabel = upgradeTab
            ?.getChildByName('UpgradeLevelLabel')
            ?.getComponent(Label) ?? null;
        this.upgradePipsLabel = upgradeTab
            ?.getChildByName('UpgradePipsLabel')
            ?.getComponent(Label) ?? null;
        this.upgradeNextLabel = upgradeTab
            ?.getChildByName('UpgradeNextLabel')
            ?.getComponent(Label) ?? null;
        this.upgradeDeltaPositive = upgradeTab
            ?.getChildByName('UpgradeDeltaPositive')
            ?.getComponent(Label) ?? null;
        this.upgradeDeltaNegative = upgradeTab
            ?.getChildByName('UpgradeDeltaNegative')
            ?.getComponent(Label) ?? null;
        this.upgradeCostLabel = upgradeTab
            ?.getChildByName('UpgradeCostLabel')
            ?.getComponent(Label) ?? null;
        this.upgradeReasonLabel = upgradeTab
            ?.getChildByName('UpgradeReasonLabel')
            ?.getComponent(Label) ?? null;
        this.upgradeButton = upgradeTab?.getChildByName('UpgradeButton') ?? null;
        this.upgradeButtonLabel = this.upgradeButton
            ?.getChildByName('Label')
            ?.getComponent(Label) ?? null;
        this.upgradeButton?.on(Node.EventType.TOUCH_END, () => {
            if (this.upgradeEnabled) {
                actions.upgradeSlot();
            }
        });

        const chipsTab = this.tabContents.get('chips') ?? null;
        this.socketRefs.length = 0;
        for (let index = 0; index < 2; index += 1) {
            const socket = chipsTab?.getChildByName(`Socket${index}`) ?? null;
            if (!socket) {
                continue;
            }
            this.socketRefs.push({
                node: socket,
                highlight: socket.getChildByName('Highlight'),
                background: socket.getComponent(Sprite),
                chipLabel: socket.getChildByName('SocketChip')?.getComponent(Label)
                    ?? null,
            });
            socket.on(Node.EventType.TOUCH_END, () => {
                actions.selectChipSocket(index);
            });
        }
        this.removeChipButton = chipsTab?.getChildByName('RemoveChipButton') ?? null;
        this.removeChipLabel = this.removeChipButton
            ?.getChildByName('Label')
            ?.getComponent(Label) ?? null;
        this.removeChipButton?.on(Node.EventType.TOUCH_END, () => {
            if (this.currentModel?.canRemoveChip) {
                actions.removeChip(this.currentModel.chipSocketIndex);
            }
        });
        this.confirmChipButton = chipsTab?.getChildByName('ConfirmChipButton')
            ?? null;
        this.confirmChipLabel = this.confirmChipButton
            ?.getChildByName('Label')
            ?.getComponent(Label) ?? null;
        this.confirmChipButton?.on(Node.EventType.TOUCH_END, () => {
            const detail = this.currentModel?.chipDetail;
            if (detail?.canConfirm) {
                actions.confirmChip(
                    this.currentModel?.chipSocketIndex ?? 0,
                    detail.chip.id,
                );
            }
        });
        this.chipHintLabel = chipsTab
            ?.getChildByName('ChipHintLabel')
            ?.getComponent(Label) ?? null;
        this.chipDetailTitle = chipsTab
            ?.getChildByName('ChipDetailTitle')
            ?.getComponent(Label) ?? null;
        this.chipDetailIcon = chipsTab
            ?.getChildByName('ChipDetailIcon')
            ?.getComponent(Sprite) ?? null;
        this.chipDetailMeta = chipsTab
            ?.getChildByName('ChipDetailMeta')
            ?.getComponent(Label) ?? null;
        this.chipDetailCurrent = chipsTab
            ?.getChildByName('ChipDetailCurrent')
            ?.getComponent(Label) ?? null;
        this.chipDeltaPositive = chipsTab
            ?.getChildByName('ChipDeltaPositive')
            ?.getComponent(Label) ?? null;
        this.chipDeltaNegative = chipsTab
            ?.getChildByName('ChipDeltaNegative')
            ?.getComponent(Label) ?? null;
        this.chipActionReason = chipsTab
            ?.getChildByName('ChipActionReason')
            ?.getComponent(Label) ?? null;
        this.chipEmptyLabel = chipsTab
            ?.getChildByName('ChipEmptyLabel')
            ?.getComponent(Label) ?? null;
        this.chipPreviousButton = chipsTab?.getChildByName('ChipPreviousButton')
            ?? null;
        this.chipNextButton = chipsTab?.getChildByName('ChipNextButton') ?? null;
        this.chipPageLabel = chipsTab
            ?.getChildByName('ChipPageLabel')
            ?.getComponent(Label) ?? null;
        this.chipPreviousButton?.on(
            Node.EventType.TOUCH_END,
            () => this.changeChipPage(-1),
        );
        this.chipNextButton?.on(
            Node.EventType.TOUCH_END,
            () => this.changeChipPage(1),
        );
        this.chipCards.length = 0;
        for (let index = 1; index <= 4; index += 1) {
            const node = chipsTab?.getChildByName(`ChipCard${index}`) ?? null;
            if (!node) {
                continue;
            }
            const card: ChipCardRefs = {
                node,
                background: node.getComponent(Sprite),
                icon: node.getChildByName('ChipIcon')?.getComponent(Sprite)
                    ?? null,
                name: node.getChildByName('ChipName')?.getComponent(Label) ?? null,
                value: node.getChildByName('ChipValue')?.getComponent(Label) ?? null,
                count: node.getChildByName('ChipCount')?.getComponent(Label) ?? null,
                chipId: null,
            };
            node.on(Node.EventType.TOUCH_END, () => {
                if (card.chipId) {
                    actions.selectChip(card.chipId);
                }
            });
            this.chipCards.push(card);
        }
    }

    private switchTab(tab: HangarTab): void {
        this.activeTab = tab;
        this.tabButtons.forEach((button, key) => {
            const highlight = button.getChildByName('Highlight');
            if (highlight) {
                highlight.active = key === tab;
            }
            const label = button.getChildByName('Label')?.getComponent(Label) ?? null;
            if (label) {
                label.color = key === tab
                    ? new Color(238, 247, 252, 255)
                    : new Color(174, 198, 212, 255);
            }
        });
        this.tabContents.forEach((content, key) => {
            content.active = key === tab;
        });
    }

    private renderSlots(model: HangarViewModel): void {
        const summaryBySlot = new Map(
            model.slotSummaries.map((summary) => [summary.slot, summary]),
        );
        const slots: HangarSlot[] = [
            'core',
            'upper',
            'lower',
            'primaryWeapon',
            'secondaryWeapon',
            'aux',
        ];
        for (const slot of slots) {
            const refs = this.slotRefs.get(slot);
            const summary = summaryBySlot.get(slot);
            if (!refs || !summary) {
                continue;
            }
            const selected = slot === model.activeSlot;
            const highlight = refs.node.getChildByName('Highlight');
            if (highlight) {
                highlight.active = selected;
            }
            const title = refs.node.getChildByName('Label')?.getComponent(Label) ?? null;
            if (title) {
                title.color = selected
                    ? new Color(238, 247, 252, 255)
                    : new Color(198, 220, 232, 255);
            }
            this.setLabel(refs.partLabel, summary.partName);
            this.setLabel(refs.levelLabel, `Lv.${summary.level}`);
            this.setLabel(refs.socketLabel, summary.socketText);
            if (refs.partLabel) {
                refs.partLabel.color = selected
                    ? new Color(205, 228, 232, 255)
                    : new Color(155, 180, 198, 255);
            }
            if (refs.levelLabel) {
                refs.levelLabel.color = selected
                    ? new Color(124, 231, 255, 255)
                    : new Color(155, 180, 198, 255);
            }
            if (refs.socketLabel) {
                refs.socketLabel.color = selected
                    ? new Color(124, 231, 255, 255)
                    : new Color(155, 180, 198, 255);
            }
        }
    }

    private renderCandidates(model: HangarViewModel): void {
        const candidates = model.candidates;
        const cardCount = this.candidateCards.length;
        const selectedIndex = candidates.findIndex(
            (candidate) => candidate.selected,
        );
        const maxStart = Math.max(0, candidates.length - cardCount);
        const pageStart = selectedIndex < 0
            ? 0
            : Math.max(0, Math.min(selectedIndex - 1, maxStart));
        const pageCandidates = candidates.slice(pageStart, pageStart + cardCount);
        const visibleCount = Math.min(pageCandidates.length, cardCount);
        const spacing = visibleCount >= 3 ? 136 : 142;
        const startX = -((visibleCount - 1) * spacing) / 2;
        this.candidateCards.forEach((card, index) => {
            const candidate = pageCandidates[index];
            const visible = index < visibleCount && Boolean(candidate);
            card.node.active = visible;
            card.partId = visible && candidate ? candidate.id : null;
            if (!visible || !candidate) {
                return;
            }
            card.node.setPosition(startX + index * spacing, 0, 0);
            if (card.glow) {
                card.glow.active = candidate.selected || candidate.previewed;
            }
            if (card.background) {
                card.background.color = !candidate.owned
                    ? new Color(130, 142, 152, 220)
                    : candidate.selected || candidate.previewed
                        ? new Color(255, 255, 255, 255)
                        : new Color(205, 224, 235, 255);
            }
            if (card.icon) {
                card.icon.spriteFrame = null;
                card.icon.color = candidate.owned
                    ? new Color(255, 255, 255, 255)
                    : new Color(130, 140, 148, 220);
                loadPartIcon(candidate.id, (frame) => {
                    if (card.partId === candidate.id && card.icon) {
                        card.icon.spriteFrame = frame;
                    }
                });
            }
            if (card.lock) {
                card.lock.active = !candidate.owned;
            }
            this.setLabel(card.name, candidate.name);
            this.setLabel(
                card.meta,
                `${candidate.qualityLabel} ${candidate.tier} · `
                + `接口${candidate.interfaceLevel} · ${candidate.stateLabel}`,
            );
            this.setLabel(card.stats, candidate.statsSummary);
            if (card.meta) {
                card.meta.color = !candidate.owned
                    ? new Color(145, 158, 168, 255)
                    : candidate.selected
                        ? new Color(124, 231, 255, 255)
                        : candidate.valid
                            ? new Color(128, 235, 172, 255)
                            : new Color(255, 180, 96, 255);
            }
        });
    }

    private renderPartPreview(model: HangarViewModel): void {
        const preview = model.partPreview;
        if (!preview) {
            if (this.partDetailPanel) {
                this.partDetailPanel.active = false;
            }
            if (this.deltaPositiveLabel) {
                this.deltaPositiveLabel.node.active = true;
            }
            return;
        }
        if (this.partDetailPanel) {
            this.partDetailPanel.active = true;
        }
        if (this.deltaPositiveLabel) {
            this.deltaPositiveLabel.node.active = false;
        }
        if (this.deltaNegativeLabel) {
            this.deltaNegativeLabel.node.active = false;
        }
        this.setLabel(
            this.partDetailTitle,
            `${preview.name} · ${preview.qualityLabel} ${preview.tier}阶`,
        );
        this.setLabel(
            this.partDetailMeta,
            `${preview.sizeClass} 型 · ${mountClassLabel(preview.mountClass)}`,
        );
        this.setLabel(this.partDetailStats, preview.statsSummary);
        const positive = preview.comparison?.positive.join('  ') ?? '';
        const negative = preview.comparison?.negative.join('  ') ?? '';
        const delta = [
            positive ? `提升：${positive}` : '',
            negative ? `代价：${negative}` : '',
        ].filter(Boolean).join('\n');
        const conflict = preview.reason
            .replace('；建议：', '\n建议：')
            .replace('，建议：', '\n建议：');
        this.setLabel(
            this.partDetailReason,
            preview.canConfirm ? delta || '属性无变化' : conflict,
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

    private renderComparison(comparison: HangarComparison | null): void {
        if (
            !comparison
            || (comparison.positive.length === 0 && comparison.negative.length === 0)
        ) {
            this.setLabel(this.deltaPositiveLabel, '切换部件后显示属性变化');
            if (this.deltaPositiveLabel) {
                this.deltaPositiveLabel.node.active = true;
                this.deltaPositiveLabel.color = new Color(155, 180, 198, 255);
            }
            this.setLabel(this.deltaNegativeLabel, '');
            if (this.deltaNegativeLabel) {
                this.deltaNegativeLabel.node.active = false;
            }
            return;
        }
        const positive = comparison.positive.length > 0
            ? `提升：${comparison.positive.join('  ')}`
            : '';
        const negative = comparison.negative.length > 0
            ? `代价：${comparison.negative.join('  ')}`
            : '';
        this.setLabel(this.deltaPositiveLabel, positive);
        if (this.deltaPositiveLabel) {
            this.deltaPositiveLabel.node.active = Boolean(positive);
            this.deltaPositiveLabel.color = new Color(128, 235, 172, 255);
        }
        this.setLabel(this.deltaNegativeLabel, negative);
        if (this.deltaNegativeLabel) {
            this.deltaNegativeLabel.node.active = Boolean(negative);
            this.deltaNegativeLabel.color = new Color(255, 180, 96, 255);
        }
    }

    private renderUpgrade(model: HangarViewModel): void {
        this.setLabel(
            this.upgradeLevelLabel,
            `${model.slotLabel}槽当前等级 Lv.${model.slotLevel}`,
        );
        this.setLabel(
            this.upgradePipsLabel,
            model.milestones.map(
                (milestone) =>
                    `Lv.${milestone.level} ${milestone.name}`
                    + `${milestone.unlocked ? '✓' : '○'}`,
            ).join(' · '),
        );
        if (model.upgradeCost) {
            const nextMilestone = model.milestones.find(
                (milestone) => milestone.level === model.slotLevel + 1,
            );
            this.setLabel(
                this.upgradeNextLabel,
                `下一等级 Lv.${model.slotLevel + 1}`
                    + (nextMilestone
                        ? `：${nextMilestone.description}`
                        : ''),
            );
            this.setLabel(
                this.upgradeCostLabel,
                `金属 ${model.upgradeCost.metal}  `
                + `校准芯片 ${model.upgradeCost.calibrationChips}  `
                + `晶体 ${model.upgradeCost.crystal}`,
            );
        } else {
            this.setLabel(this.upgradeNextLabel, '已达到安全等级上限');
            this.setLabel(this.upgradeCostLabel, 'Lv.9999');
        }
        const positive = model.upgradeComparison?.positive ?? [];
        const negative = model.upgradeComparison?.negative ?? [];
        if (model.upgradeCost) {
            this.setLabel(
                this.upgradeDeltaPositive,
                positive.length > 0 ? `提升：${positive.join('  ')}` : '无属性变化',
            );
            this.setLabel(
                this.upgradeDeltaNegative,
                negative.length > 0 ? `代价：${negative.join('  ')}` : '',
            );
        } else {
            this.setLabel(this.upgradeDeltaPositive, '');
            this.setLabel(this.upgradeDeltaNegative, '');
        }
        if (this.upgradeDeltaPositive) {
            this.upgradeDeltaPositive.color = positive.length > 0
                ? new Color(128, 235, 172, 255)
                : new Color(155, 180, 198, 255);
        }
        if (this.upgradeDeltaNegative) {
            this.upgradeDeltaNegative.node.active = negative.length > 0;
            this.upgradeDeltaNegative.color = new Color(255, 180, 96, 255);
        }
        this.setLabel(this.upgradeReasonLabel, model.upgradeReason);
        if (this.upgradeReasonLabel) {
            this.upgradeReasonLabel.color = model.upgradeReason.startsWith('材料不足')
                ? new Color(255, 180, 96, 255)
                : new Color(155, 180, 198, 255);
        }
        this.upgradeEnabled = Boolean(model.upgradeCost && model.upgradeAffordable);
        this.tintButton(this.upgradeButton, this.upgradeEnabled);
        if (this.upgradeButtonLabel) {
            this.upgradeButtonLabel.color = this.upgradeEnabled
                ? new Color(35, 24, 13, 255)
                : new Color(110, 116, 120, 255);
        }
    }

    private renderChips(model: HangarViewModel): void {
        const socketIndex = model.chipSocketIndex;
        const selected = model.sockets[socketIndex] ?? null;
        this.socketRefs.forEach((refs, index) => {
            const socket = model.sockets[index] ?? null;
            if (!socket) {
                refs.node.active = false;
                return;
            }
            refs.node.active = true;
            if (refs.highlight) {
                refs.highlight.active = index === socketIndex;
            }
            if (refs.background) {
                refs.background.color = socket.unlocked
                    ? new Color(255, 255, 255, 255)
                    : new Color(140, 152, 160, 220);
            }
            const text = !socket.unlocked
                ? `Lv.${socket.unlockLevel} 解锁`
                : socket.chipId
                    ? socket.chipName
                    : '空槽';
            this.setLabel(refs.chipLabel, text);
            if (refs.chipLabel) {
                refs.chipLabel.color = !socket.unlocked
                    ? new Color(145, 158, 168, 255)
                    : socket.chipId
                        ? new Color(124, 231, 255, 255)
                        : new Color(185, 210, 222, 255);
            }
        });
        const removeEnabled = Boolean(selected?.unlocked && selected.chipId);
        this.tintButton(this.removeChipButton, removeEnabled);
        if (this.removeChipLabel) {
            this.removeChipLabel.color = removeEnabled
                ? new Color(205, 228, 232, 255)
                : new Color(112, 124, 132, 255);
        }

        const detail = model.chipDetail;
        const confirmEnabled = Boolean(detail?.canConfirm);
        this.tintButton(this.confirmChipButton, confirmEnabled);
        this.setLabel(
            this.confirmChipLabel,
            detail?.actionLabel ?? '选择芯片',
        );
        if (this.confirmChipLabel) {
            this.confirmChipLabel.color = confirmEnabled
                ? new Color(35, 24, 13, 255)
                : new Color(110, 116, 120, 255);
        }

        const socketName = socketIndex === 0 ? '槽 A' : '槽 B';
        const currentText = !selected
            ? '无可用槽位'
            : !selected.unlocked
                ? `Lv.${selected.unlockLevel} 解锁`
                : selected.chipId
                    ? selected.chipName
                    : '空槽';
        const hint = selected
            ? `芯片${socketName} · 当前：${currentText}`
            : '请选择芯片槽';
        this.setLabel(this.chipHintLabel, hint);
        if (this.chipHintLabel) {
            this.chipHintLabel.color = selected?.unlocked
                ? new Color(155, 180, 198, 255)
                : new Color(255, 180, 96, 255);
        }
        if (detail) {
            if (this.chipDetailIcon) {
                this.chipDetailIcon.node.active = true;
                this.chipDetailIcon.spriteFrame = null;
                loadItemIcon(detail.icon, (frame) => {
                    if (
                        this.currentModel?.selectedChipId === detail.chip.id
                        && this.chipDetailIcon
                    ) {
                        this.chipDetailIcon.spriteFrame = frame;
                    }
                });
            }
            this.setLabel(
                this.chipDetailTitle,
                detail.chip.name,
            );
            this.setLabel(
                this.chipDetailMeta,
                `${detail.qualityLabel} · ${chipValueText(detail.chip)}`
                + ` · 库存 ×${detail.inventoryCount}`,
            );
            this.setLabel(
                this.chipDetailCurrent,
                `当前：${detail.currentChip?.name ?? '空槽'}`,
            );
            const positive = detail.comparison?.positive ?? [];
            const negative = detail.comparison?.negative ?? [];
            this.setLabel(
                this.chipDeltaPositive,
                positive.length > 0
                    ? `提升：${positive.join('  ')}`
                    : negative.length > 0
                        ? ''
                        : '属性变化：无',
            );
            this.setLabel(
                this.chipDeltaNegative,
                negative.length > 0 ? `代价：${negative.join('  ')}` : '',
            );
            this.setLabel(this.chipActionReason, detail.reason);
            if (this.chipDeltaPositive) {
                this.chipDeltaPositive.color = positive.length > 0
                    ? new Color(128, 235, 172, 255)
                    : new Color(155, 180, 198, 255);
            }
            if (this.chipDeltaNegative) {
                this.chipDeltaNegative.color =
                    new Color(255, 180, 96, 255);
            }
            if (this.chipActionReason) {
                this.chipActionReason.color = detail.reason
                    ? new Color(255, 180, 96, 255)
                    : new Color(155, 180, 198, 255);
            }
        } else {
            if (this.chipDetailIcon) {
                this.chipDetailIcon.spriteFrame = null;
                this.chipDetailIcon.node.active = false;
            }
            this.setLabel(
                this.chipDetailTitle,
                model.chipOptions.length === 0
                    ? '当前部件没有可用芯片'
                    : '选择下方芯片查看详情',
            );
            this.setLabel(this.chipDetailMeta, '');
            this.setLabel(this.chipDetailCurrent, '');
            this.setLabel(this.chipDeltaPositive, '');
            this.setLabel(this.chipDeltaNegative, '');
            this.setLabel(this.chipActionReason, '');
        }
        const options = model.chipOptions;
        const pageSize = Math.max(1, this.chipCards.length);
        const pageCount = Math.max(1, Math.ceil(options.length / pageSize));
        this.chipPage = Math.max(
            0,
            Math.min(pageCount - 1, this.chipPage),
        );
        const pageStart = this.chipPage * pageSize;
        const pageOptions = options.slice(pageStart, pageStart + pageSize);
        const visibleCount = Math.min(pageOptions.length, pageSize);
        this.chipCards.forEach((card, index) => {
            const option = pageOptions[index];
            const visible = index < visibleCount && Boolean(option);
            card.node.active = visible;
            card.chipId = visible && option ? option.chip.id : null;
            if (!visible || !option) {
                return;
            }
            this.setLabel(card.name, option.chip.name);
            this.setLabel(card.value, chipValueText(option.chip));
            this.setLabel(card.count, `×${option.count}`);
            if (card.icon) {
                card.icon.spriteFrame = null;
                card.icon.color = new Color(255, 255, 255, 255);
                loadItemIcon(option.chip.icon, (frame) => {
                    if (
                        card.chipId === option.chip.id
                        && card.icon
                    ) {
                        card.icon.spriteFrame = frame;
                    }
                });
            }
            if (card.background) {
                const isSelected = option.chip.id === model.selectedChipId;
                card.background.color = isSelected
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
        });
        this.setLabel(
            this.chipPageLabel,
            options.length === 0
                ? '0/0'
                : `${this.chipPage + 1}/${pageCount}`,
        );
        this.tintButton(
            this.chipPreviousButton,
            options.length > 0 && this.chipPage > 0,
        );
        this.tintButton(
            this.chipNextButton,
            options.length > 0 && this.chipPage < pageCount - 1,
        );
        if (this.chipEmptyLabel) {
            this.chipEmptyLabel.node.active = options.length === 0;
        }
    }

    private changeChipPage(direction: -1 | 1): void {
        const options = this.currentModel?.chipOptions ?? [];
        const pageSize = Math.max(1, this.chipCards.length);
        const pageCount = Math.max(1, Math.ceil(options.length / pageSize));
        const next = Math.max(
            0,
            Math.min(pageCount - 1, this.chipPage + direction),
        );
        if (next === this.chipPage) {
            return;
        }
        this.chipPage = next;
        if (this.currentModel) {
            this.renderChips(this.currentModel);
        }
    }

    private updateActionAvailability(): void {
        this.tintButton(this.saveButton, this.validationValid);
    }

    private tintButton(node: Node | null, enabled: boolean): void {
        const sprite = node?.getComponent(Sprite) ?? null;
        if (sprite) {
            sprite.color = enabled
                ? new Color(255, 255, 255, 255)
                : new Color(130, 142, 152, 210);
        }
    }

    private setLabel(label: Label | null, text: string): void {
        if (label && label.string !== text) {
            label.string = text;
        }
    }
}

function statusColor(message: string): Color {
    if (/失败|不合法|无法|尚未/.test(message)) {
        return new Color(255, 150, 112, 255);
    }
    if (/已同步|已保存|已加载|成功/.test(message)) {
        return new Color(128, 235, 172, 255);
    }
    return new Color(155, 180, 198, 255);
}

function slotGlyph(slot: HangarSlot): string {
    switch (slot) {
        case 'core':
            return '核';
        case 'upper':
            return '上';
        case 'lower':
            return '下';
        case 'primaryWeapon':
            return '主';
        case 'secondaryWeapon':
            return '副';
        default:
            return '辅';
    }
}

function chipValueText(chip: ChipDefinition): string {
    const label = chip.stat === 'firepower'
        ? '火力'
        : chip.stat === 'armor'
            ? '装甲'
            : chip.stat === 'hp'
                ? '耐久'
                : chip.stat === 'energyCapacity'
                    ? '能源'
                    : chip.stat === 'energyRegen'
                        ? '回能'
                        : '速度';
    return `${label} +${chip.value}`;
}

function mountClassLabel(value: string): string {
    switch (value) {
        case 'POWER_CORE':
            return '能源核心';
        case 'TURRET':
            return '炮塔挂点';
        case 'CHASSIS':
            return '通用底盘';
        case 'COMMAND_TURRET':
            return '指挥炮塔座';
        case 'HUMANOID_CHASSIS':
            return '四足腰环';
        case 'HUMANOID_UPPER':
            return '人形上身';
        case 'WEAPON':
            return '常规武器';
        case 'HEAVY_WEAPON':
            return '重武器座';
        case 'UTILITY':
            return '通用辅助';
        case 'TOP_SENSOR':
            return '顶部雷达';
        default:
            return value || '未定义挂点';
    }
}
