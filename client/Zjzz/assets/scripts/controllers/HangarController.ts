import {
    BlueprintSelection,
    MechBlueprintModel,
} from '../models/BlueprintModel';
import {
    PartCategory,
    PartModel,
} from '../models/PartModel';
import { AssemblyManager } from '../managers/AssemblyManager';
import { BlueprintStore } from '../managers/BlueprintStore';
import { CatalogManager } from '../managers/CatalogManager';
import { PlayerManager } from '../managers/PlayerManager';
import {
    HangarSlot,
    HangarView,
} from '../views/HangarView';

const SLOT_LABELS: Record<HangarSlot, string> = {
    core: '核心',
    upper: '上身',
    lower: '下身',
    primaryWeapon: '主武器',
    secondaryWeapon: '副武器',
    aux: '辅助',
};

/**
 * 机库控制器。负责槽位切换、合法部件循环、属性刷新和本地保存。
 */
export class HangarController {
    private activeSlot: HangarSlot = 'core';

    constructor(
        private readonly catalog: CatalogManager,
        private readonly assembly: AssemblyManager,
        private readonly players: PlayerManager,
        private readonly view: HangarView,
        private blueprint: MechBlueprintModel,
        private readonly store: BlueprintStore | null = null,
    ) {}

    get currentBlueprint(): MechBlueprintModel {
        return this.blueprint;
    }

    initialize(): void {
        this.refresh();
    }

    selectSlot(slot: HangarSlot): void {
        this.activeSlot = slot;
        this.refresh();
    }

    cyclePart(direction: 1 | -1): void {
        const options = this.optionsForSlot(this.activeSlot);
        if (options.length === 0) {
            return;
        }
        const currentId = this.blueprint.selection[this.activeSlot];
        const currentIndex = options.findIndex((part) => part.id === currentId);
        const nextIndex = currentIndex < 0
            ? (direction > 0 ? 0 : options.length - 1)
            : (currentIndex + direction + options.length) % options.length;
        this.selectPart(this.activeSlot, options[nextIndex].id);
    }

    selectPart(slot: HangarSlot, partId: string | null): void {
        this.blueprint.selection[slot] = partId;
        this.blueprint.authoritativeStats = null;
        this.refresh();
    }

    save(): boolean {
        const validation = this.assembly.validate(
            this.blueprint,
            this.players.player?.ownedPartIds,
        );
        if (!validation.valid) {
            this.view.showSaveStatus('蓝图不合法，无法保存');
            return false;
        }
        this.store?.save(this.blueprint);
        this.view.showSaveStatus(this.store ? '蓝图已保存到本地' : '蓝图已保存');
        return true;
    }

    private refresh(): void {
        const player = this.players.player;
        const validation = this.assembly.validate(
            this.blueprint,
            player?.ownedPartIds,
        );
        const options = this.optionsForSlot(this.activeSlot);
        const selectedId = this.blueprint.selection[this.activeSlot];
        this.view.render({
            blueprintName: this.blueprint.name,
            activeSlot: this.activeSlot,
            slotLabel: SLOT_LABELS[this.activeSlot],
            selectedPartName: this.catalog.get(selectedId ?? '')?.name ?? '未选择',
            candidateIndex: Math.max(
                0,
                options.findIndex((part) => part.id === selectedId),
            ),
            candidateCount: options.length,
            selection: { ...this.blueprint.selection },
            stats: this.blueprint.authoritativeStats ?? validation.stats,
            availableParts: options,
        });
        this.view.showValidation(validation.errors);
    }

    private optionsForSlot(slot: HangarSlot): PartModel[] {
        const categoryBySlot: Record<HangarSlot, PartCategory> = {
            core: 'CORE',
            upper: 'UPPER',
            lower: 'LOWER',
            primaryWeapon: 'WEAPON',
            secondaryWeapon: 'WEAPON',
            aux: 'AUX',
        };
        const candidates = this.catalog.byCategory(categoryBySlot[slot]);
        if (slot === 'primaryWeapon') {
            return candidates.filter((part) => part.weaponType === 'PRIMARY');
        }
        if (slot === 'secondaryWeapon') {
            return candidates.filter((part) => part.weaponType === 'SECONDARY');
        }
        return candidates;
    }
}
