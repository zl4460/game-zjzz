import {
    _decorator,
    Color,
    Component,
    Label,
    Node,
} from 'cc';
import { BlueprintSelection } from '../../models/BlueprintModel';
import {
    HangarSlot,
    HangarView,
    HangarViewModel,
} from '../HangarView';

const { ccclass, property } = _decorator;

export interface HangarScreenActions {
    selectSlot(slot: HangarSlot): void;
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
        this.previewRenderer?.({ ...model.selection });
        this.highlight(model.activeSlot);
    }

    showValidation(errors: readonly string[]): void {
        const text = errors.length === 0 ? '蓝图合法' : errors.join(' · ');
        if (text !== this.lastValidation) {
            this.lastValidation = text;
            this.setLabel(this.validationLabel, text);
            if (this.validationLabel) {
                this.validationLabel.color = errors.length === 0
                    ? new Color(125, 232, 183, 255)
                    : new Color(255, 142, 105, 255);
            }
        }
    }

    showSaveStatus(message: string): void {
        if (message !== this.lastStatus) {
            this.lastStatus = message;
            this.setLabel(this.statusLabel, message);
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
            node?.setScale(slot === active ? 1.06 : 1, slot === active ? 1.06 : 1, 1);
        }
    }

    private setLabel(label: Label | null, text: string): void {
        if (label && label.string !== text) {
            label.string = text;
        }
    }
}
