import {
    AssemblyStats,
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
    HangarCandidateViewModel,
    HangarComparison,
    HangarSlot,
    HangarView,
} from '../views/HangarView';
import { PartGrowthSnapshot } from '../models/PartGrowthModel';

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
    private lastComparison: HangarComparison | null = null;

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
        this.lastComparison = null;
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
        const ownedIds = this.players.player?.ownedPartIds;
        const growth = this.growthSnapshot();
        const previousValidation = this.assembly.validate(
            this.blueprint,
            ownedIds,
            growth,
        );
        const previousId = this.blueprint.selection[slot];
        this.blueprint.selection[slot] = partId;
        this.blueprint.authoritativeStats = null;
        const nextValidation = this.assembly.validate(
            this.blueprint,
            ownedIds,
            growth,
        );
        this.lastComparison = makeComparison(
            previousValidation.stats,
            nextValidation.stats,
            this.catalog.get(previousId ?? '')?.name ?? '原配置',
        );
        this.refresh();
    }

    selectCandidate(partId: string): void {
        const ownedIds = this.players.player?.ownedPartIds;
        if (ownedIds && !ownedIds.has(partId)) {
            this.view.showSaveStatus('该部件尚未拥有，无法装配');
            return;
        }
        this.selectPart(this.activeSlot, partId);
    }

    isValid(): boolean {
        return this.assembly.validate(
            this.blueprint,
            this.players.player?.ownedPartIds,
            this.growthSnapshot(),
        ).valid;
    }

    save(): boolean {
        const validation = this.assembly.validate(
            this.blueprint,
            this.players.player?.ownedPartIds,
            this.growthSnapshot(),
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
        const growth = this.growthSnapshot();
        const validation = this.assembly.validate(
            this.blueprint,
            player?.ownedPartIds,
            growth,
        );
        const options = this.optionsForSlot(this.activeSlot);
        const selectedId = this.blueprint.selection[this.activeSlot];
        const currentStats = this.blueprint.authoritativeStats ?? validation.stats;
        const candidates = options.map((part): HangarCandidateViewModel => {
            const candidateBlueprint = this.blueprint.clone();
            candidateBlueprint.selection[this.activeSlot] = part.id;
            candidateBlueprint.authoritativeStats = null;
            const candidateValidation = this.assembly.validate(
                candidateBlueprint,
                player?.ownedPartIds,
                growth,
            );
            const owned = !player?.ownedPartIds
                || player.ownedPartIds.has(part.id);
            const selected = part.id === selectedId;
            return {
                id: part.id,
                name: part.name,
                owned,
                selected,
                valid: owned && candidateValidation.valid,
                interfaceLevel: part.interfaceLevel,
                statsSummary: summarizePart(part),
                stateLabel: !owned
                    ? '未拥有'
                    : selected
                        ? '已装备'
                        : candidateValidation.valid
                            ? '可替换'
                            : '装配冲突',
            };
        });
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
            stats: currentStats,
            availableParts: options,
            candidates,
            comparison: this.lastComparison,
        });
        this.view.showValidation(validation.errors);
    }

    private growthSnapshot(): PartGrowthSnapshot | undefined {
        return this.players.player?.partGrowthSnapshot();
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

const METRIC_CONFIG: Record<
    keyof AssemblyStats,
    { label: string; lowerBetter: boolean; decimals: number }
> = {
    hp: { label: '耐久', lowerBetter: false, decimals: 0 },
    armor: { label: '装甲', lowerBetter: false, decimals: 0 },
    mass: { label: '重量', lowerBetter: true, decimals: 0 },
    speed: { label: '速度', lowerBetter: false, decimals: 1 },
    firepower: { label: '火力', lowerBetter: false, decimals: 0 },
    energyCapacity: { label: '能源上限', lowerBetter: false, decimals: 0 },
    energyRegen: { label: '回能', lowerBetter: false, decimals: 0 },
    energyDemand: { label: '能耗', lowerBetter: true, decimals: 0 },
};

function makeComparison(
    before: AssemblyStats,
    after: AssemblyStats,
    previousPartName: string,
): HangarComparison {
    const positive: string[] = [];
    const negative: string[] = [];
    for (const key of Object.keys(METRIC_CONFIG) as Array<keyof AssemblyStats>) {
        const delta = after[key] - before[key];
        if (Math.abs(delta) < 0.0001) {
            continue;
        }
        const config = METRIC_CONFIG[key];
        const beneficial = config.lowerBetter ? delta < 0 : delta > 0;
        const magnitude = config.decimals > 0
            ? Math.abs(delta).toFixed(config.decimals)
            : String(Math.abs(Math.round(delta)));
        const text = `${config.label} ${delta > 0 ? '+' : '-'}${magnitude}`;
        (beneficial ? positive : negative).push(text);
    }
    return { previousPartName, positive, negative };
}

function summarizePart(part: PartModel): string {
    switch (part.category) {
        case 'CORE':
            return `能源 ${part.energyCapacity} · 回能 ${part.energyRegen}`;
        case 'UPPER':
            return `耐久 ${part.hp} · 装甲 ${part.armor}`;
        case 'LOWER':
            return `载重 ${part.carryCapacity} · 速度 ${part.speed.toFixed(1)}`;
        case 'WEAPON':
            return `火力 ${part.firepower} · 能耗 ${part.energyDemand}`;
        default:
            return `耐久 ${part.hp} · 能耗 ${part.energyDemand}`;
    }
}
