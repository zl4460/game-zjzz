import {
    _decorator,
    Color,
    Component,
    Label,
    Node,
    Sprite,
} from 'cc';
import { BlueprintSelection } from '../../models/BlueprintModel';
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
    cyclePart(direction: 1 | -1): void;
    save(): void;
    launch(): void;
    openMain(): void;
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
    battleButton: Node | null = null;

    @property(Node)
    mainButton: Node | null = null;

    private previewRenderer: ((selection: BlueprintSelection) => void) | null = null;
    private lastValidation = '';
    private lastStatus = '';
    private validationValid = true;
    private readonly candidateCards: Array<{
        node: Node;
        glow: Node | null;
        background: Sprite | null;
        name: Label | null;
        meta: Label | null;
        stats: Label | null;
        state: Label | null;
        lock: Node | null;
        partId: string | null;
    }> = [];
    private deltaPositiveLabel: Label | null = null;
    private deltaNegativeLabel: Label | null = null;

    bindActions(actions: HangarScreenActions): void {
        this.coreButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('core'));
        this.upperButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('upper'));
        this.lowerButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('lower'));
        this.primaryButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('primaryWeapon'));
        this.secondaryButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('secondaryWeapon'));
        this.auxButton?.on(Node.EventType.TOUCH_END, () => actions.selectSlot('aux'));
        this.previousButton?.on(Node.EventType.TOUCH_END, () => actions.cyclePart(-1));
        this.nextButton?.on(Node.EventType.TOUCH_END, () => actions.cyclePart(1));
        this.saveButton?.on(Node.EventType.TOUCH_END, () => actions.save());
        this.battleButton?.on(Node.EventType.TOUCH_END, () => actions.launch());
        this.mainButton?.on(Node.EventType.TOUCH_END, () => actions.openMain());
        this.cacheDetailNodes(actions);
    }

    setPreviewRenderer(renderer: (selection: BlueprintSelection) => void): void {
        this.previewRenderer = renderer;
    }

    render(model: HangarViewModel): void {
        this.setLabel(this.blueprintLabel, model.blueprintName);
        this.setLabel(this.slotLabel, `当前槽位：${model.slotLabel}`);
        this.setLabel(this.partLabel, model.selectedPartName);
        this.setLabel(
            this.candidateLabel,
            `${model.candidateIndex + 1}/${Math.max(1, model.candidateCount)}`,
        );
        this.setLabel(this.statsLabel, [
            `耐久 ${model.stats.hp}    装甲 ${model.stats.armor}`,
            `重量 ${model.stats.mass.toFixed(0)}    速度 ${model.stats.speed.toFixed(1)}`,
            `火力 ${model.stats.firepower.toFixed(0)}    能源 ${model.stats.energyDemand}/${model.stats.energyCapacity}`,
        ].join('\n'));
        this.renderCandidates(model.candidates);
        this.renderComparison(model.comparison);
        this.previewRenderer?.({ ...model.selection });
        this.highlight(model.activeSlot);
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

    private cacheDetailNodes(actions: HangarScreenActions): void {
        const detail = this.node.getChildByName('DetailPanel');
        this.deltaPositiveLabel = detail
            ?.getChildByName('DeltaPositiveLabel')
            ?.getComponent(Label) ?? null;
        this.deltaNegativeLabel = detail
            ?.getChildByName('DeltaNegativeLabel')
            ?.getComponent(Label) ?? null;
        const row = detail?.getChildByName('CandidateRow');
        this.candidateCards.length = 0;
        for (let index = 1; index <= 3; index += 1) {
            const node = row?.getChildByName(`CandidateCard${index}`) ?? null;
            if (!node) {
                continue;
            }
            const card = {
                node,
                glow: node.getChildByName('CandidateGlow'),
                background: node.getChildByName('CardBg')?.getComponent(Sprite) ?? null,
                name: node.getChildByName('CardName')?.getComponent(Label) ?? null,
                meta: node.getChildByName('CardMeta')?.getComponent(Label) ?? null,
                stats: node.getChildByName('CardStats')?.getComponent(Label) ?? null,
                state: node.getChildByName('CardState')?.getComponent(Label) ?? null,
                lock: node.getChildByName('LockIcon'),
                partId: null as string | null,
            };
            node.on(Node.EventType.TOUCH_END, () => {
                if (card.partId) {
                    actions.selectCandidate(card.partId);
                }
            });
            this.candidateCards.push(card);
        }
    }

    private renderCandidates(
        candidates: readonly HangarCandidateViewModel[],
    ): void {
        const visibleCount = Math.min(candidates.length, this.candidateCards.length);
        const spacing = visibleCount >= 3 ? 150 : 154;
        const startX = -((visibleCount - 1) * spacing) / 2;
        this.candidateCards.forEach((card, index) => {
            const candidate = candidates[index];
            const visible = index < visibleCount && Boolean(candidate);
            card.node.active = visible;
            card.partId = visible && candidate ? candidate.id : null;
            if (!visible || !candidate) {
                return;
            }
            card.node.setPosition(startX + index * spacing, 0, 0);
            if (card.glow) {
                card.glow.active = candidate.selected;
            }
            if (card.background) {
                card.background.color = !candidate.owned
                    ? new Color(130, 142, 152, 220)
                    : candidate.selected
                        ? new Color(255, 255, 255, 255)
                        : new Color(205, 224, 235, 255);
            }
            if (card.lock) {
                card.lock.active = !candidate.owned;
            }
            this.setLabel(card.name, candidate.name);
            this.setLabel(
                card.meta,
                `接口 Lv.${candidate.interfaceLevel} · `
                + `${candidate.owned ? '已拥有' : '未拥有'}`,
            );
            this.setLabel(card.stats, candidate.statsSummary);
            this.setLabel(card.state, candidate.stateLabel);
            if (card.state) {
                card.state.color = !candidate.owned
                    ? new Color(145, 158, 168, 255)
                    : candidate.selected
                        ? new Color(124, 231, 255, 255)
                        : candidate.valid
                            ? new Color(128, 235, 172, 255)
                            : new Color(255, 180, 96, 255);
            }
        });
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

    private updateActionAvailability(): void {
        this.tintButton(this.saveButton, this.validationValid);
        this.tintButton(this.battleButton, this.validationValid);
    }

    private tintButton(node: Node | null, enabled: boolean): void {
        const sprite = node?.getComponent(Sprite) ?? null;
        if (sprite) {
            sprite.color = enabled
                ? new Color(255, 255, 255, 255)
                : new Color(130, 142, 152, 210);
        }
    }

    private highlight(active: HangarSlot): void {
        const buttons: Record<HangarSlot, Node | null> = {
            core: this.coreButton,
            upper: this.upperButton,
            lower: this.lowerButton,
            primaryWeapon: this.primaryButton,
            secondaryWeapon: this.secondaryButton,
            aux: this.auxButton,
        };
        const slots: HangarSlot[] = [
            'core',
            'upper',
            'lower',
            'primaryWeapon',
            'secondaryWeapon',
            'aux',
        ];
        for (const slot of slots) {
            const node = buttons[slot];
            const selected = slot === active;
            const highlight = node?.getChildByName('Highlight');
            if (highlight) {
                highlight.active = selected;
            }
            const label = node?.getChildByName('Label')?.getComponent(Label) ?? null;
            if (label) {
                label.color = selected
                    ? new Color(236, 247, 252, 255)
                    : new Color(178, 202, 216, 255);
            }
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
