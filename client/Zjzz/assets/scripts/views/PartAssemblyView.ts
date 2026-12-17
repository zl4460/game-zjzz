import {
    PartAssemblyBounds,
    PartAssemblyPoint,
} from '../models/PartAssemblyModel';
import { BlueprintSelection } from '../models/BlueprintModel';
import { GrowthSlot } from '../models/PartGrowthModel';
import {
    getPartAssemblyEntry,
    PART_ASSEMBLY_SLOT_ORDER,
    PART_ASSEMBLY_SLOT_RULES,
    validatePartAssemblyCompatibility,
    PartAssemblyCompatibilityIssue,
} from '../managers/PartAssemblyCatalog';

export interface PartAssemblyRenderModule {
    readonly slot: GrowthSlot;
    readonly partId: string;
    readonly spritePath: string;
    readonly usesFallback: boolean;
    readonly mount: PartAssemblyPoint;
    readonly anchor: PartAssemblyPoint;
    readonly zIndex: number;
    readonly allowedBounds: PartAssemblyBounds;
    readonly scale: number;
    readonly flipX: boolean;
}

export interface PartAssemblyRenderPlan {
    readonly modules: readonly PartAssemblyRenderModule[];
    readonly compatibilityIssues: readonly PartAssemblyCompatibilityIssue[];
}

/**
 * 机库与战斗共用的装配视图模型。
 * 未生成独占资源时明确回退到六张旧槽位图；资源就绪后直接切换同一路径。
 */
export class PartAssemblyView {
    resolve(
        selection: BlueprintSelection,
        facing: -1 | 1 = 1,
        fallbackVariant: 'enemy0' | 'enemy1' = 'enemy0',
    ): PartAssemblyRenderPlan {
        const modules: PartAssemblyRenderModule[] = [];
        for (const slot of PART_ASSEMBLY_SLOT_ORDER) {
            const rule = PART_ASSEMBLY_SLOT_RULES[slot];
            const partId = selectionForSlot(selection, rule.slot);
            if (!partId) {
                continue;
            }
            const selected = getPartAssemblyEntry(partId);
            if (!selected) {
                continue;
            }
            const usesFallback = selected.assetState !== 'READY';
            modules.push({
                slot: selected.slot,
                partId,
                spritePath: usesFallback
                    ? fallbackSpritePath(
                        fallbackVariant,
                        selected.slot,
                    )
                    : selected.spritePath,
                usesFallback,
                mount: selected.mount,
                anchor: selected.anchor,
                zIndex: selected.zIndex,
                allowedBounds: selected.allowedBounds,
                scale: 1,
                flipX: facing < 0,
            });
        }
        modules.sort((left, right) => left.zIndex - right.zIndex);
        return {
            modules,
            compatibilityIssues: validatePartAssemblyCompatibility(selection),
        };
    }
}

function fallbackSpritePath(
    variant: 'enemy0' | 'enemy1',
    slot: GrowthSlot,
): string {
    const spriteSlot = slot === 'primaryWeapon'
        ? 'primary'
        : slot === 'secondaryWeapon'
            ? 'secondary'
            : slot;
    return `ui/hero/xiongying_${variant}_${spriteSlot}_0/spriteFrame`;
}

function selectionForSlot(
    selection: BlueprintSelection,
    slot: GrowthSlot,
): string | null {
    return selection[slot] ?? null;
}
