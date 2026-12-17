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
    HangarChipDetailViewModel,
    HangarComparison,
    HangarPartPreviewViewModel,
    HangarSlot,
    HangarView,
} from '../views/HangarView';
import { PartGrowthSnapshot } from '../models/PartGrowthModel';
import {
    getPartAssemblyEntry,
    PartAssemblyCompatibilityIssue,
    validatePartAssemblyCompatibility,
} from '../managers/PartAssemblyCatalog';
import {
    acceptsChip,
    CALIBRATION_CHIP_ID,
    getChipDefinition,
    getChipDefinitions,
    getSocketUnlockLevel,
    getUpgradeCost,
    MAX_SLOT_LEVEL,
    PART_QUALITY_LABELS,
    partQualityLabel,
} from '../managers/PartGrowthRules';
import { SLOT_MILESTONES } from '../models/SlotMilestoneModel';

const SLOT_LABELS: Record<HangarSlot, string> = {
    core: '核心',
    upper: '上身',
    lower: '下身',
    primaryWeapon: '主武器',
    secondaryWeapon: '副武器',
    aux: '辅助',
};
const SLOT_ORDER: readonly HangarSlot[] = [
    'core',
    'upper',
    'lower',
    'primaryWeapon',
    'secondaryWeapon',
    'aux',
];

/**
 * 机库控制器。负责槽位切换、合法部件循环、属性刷新和本地保存。
 */
export class HangarController {
    private activeSlot: HangarSlot = 'core';
    private chipSocketIndex = 0;
    private selectedChipId: string | null = null;
    private previewPartId: string | null = null;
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

    get activePartId(): string | null {
        return this.blueprint.selection[this.activeSlot];
    }

    get activeSlotKey(): HangarSlot {
        return this.activeSlot;
    }

    get selectedChip(): string | null {
        return this.selectedChipId;
    }

    get selectedChipSocket(): number {
        return this.chipSocketIndex;
    }

    get previewedPart(): string | null {
        return this.previewPartId;
    }

    initialize(): void {
        this.refresh();
    }

    refreshView(): void {
        // 部件强化或芯片变化后，服务端保存的旧权威属性不再对应当前状态。
        this.blueprint.authoritativeStats = null;
        this.selectedChipId = null;
        this.refresh();
    }

    selectSlot(slot: HangarSlot): void {
        this.activeSlot = slot;
        this.chipSocketIndex = 0;
        this.selectedChipId = null;
        this.previewPartId = null;
        this.lastComparison = null;
        this.refresh();
    }

    selectChipSocket(socketIndex: number): void {
        if (socketIndex !== 0 && socketIndex !== 1) {
            return;
        }
        this.chipSocketIndex = socketIndex;
        this.selectedChipId = null;
        this.refresh();
    }

    selectChip(chipId: string): void {
        const chip = getChipDefinition(chipId);
        if (!chip) {
            return;
        }
        this.selectedChipId = chipId;
        this.refresh();
    }

    cyclePart(direction: 1 | -1): void {
        const options = this.optionsForSlot(this.activeSlot);
        if (options.length === 0) {
            return;
        }
        const currentId = this.previewPartId
            ?? this.blueprint.selection[this.activeSlot];
        const currentIndex = options.findIndex((part) => part.id === currentId);
        const nextIndex = currentIndex < 0
            ? (direction > 0 ? 0 : options.length - 1)
            : (currentIndex + direction + options.length) % options.length;
        this.selectCandidate(options[nextIndex].id);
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
        this.selectedChipId = null;
        this.previewPartId = null;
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
        if (!this.catalog.get(partId)) {
            return;
        }
        const previousValidation = this.validateCurrent();
        const previewSelection = {
            ...this.blueprint.selection,
            [this.activeSlot]: partId,
        };
        const previewValidation = this.assembly.validate(
            this.blueprint.cloneWithSelection(previewSelection),
            ownedIds,
            this.growthSnapshot(),
        );
        this.previewPartId = partId;
        this.selectedChipId = null;
        this.lastComparison = makeComparison(
            previousValidation.stats,
            previewValidation.stats,
            this.catalog.get(
                this.blueprint.selection[this.activeSlot] ?? '',
            )?.name ?? '原配置',
        );
        this.refresh();
    }

    confirmCandidate(): boolean {
        const previewId = this.previewPartId;
        if (!previewId) {
            return false;
        }
        const selection = {
            ...this.blueprint.selection,
            [this.activeSlot]: previewId,
        };
        const errors = this.validateSelection(selection);
        if (errors.length > 0) {
            this.view.showSaveStatus(errors[0]);
            return false;
        }
        this.selectPart(this.activeSlot, previewId);
        return true;
    }

    cancelCandidate(): void {
        this.previewPartId = null;
        this.lastComparison = null;
        this.refresh();
    }

    isValid(): boolean {
        return this.validateCurrent().valid;
    }

    save(): boolean {
        const validation = this.validateCurrent();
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
        const validation = this.validateCurrent();
        const options = this.optionsForSlot(this.activeSlot);
        const selectedId = this.blueprint.selection[this.activeSlot];
        const currentStats = this.blueprint.authoritativeStats ?? validation.stats;
        const selectedPart = this.catalog.get(selectedId ?? '') ?? null;
        const currentSlotLevel = player
            ? player.slotLevel(this.activeSlot)
            : 1;
        const milestones = SLOT_MILESTONES[this.activeSlot].map(
            (milestone) => ({
                ...milestone,
                unlocked: currentSlotLevel >= milestone.level,
            }),
        );
        const sockets = [0, 1].map((index) => {
            const unlockLevel = getSocketUnlockLevel(index);
            const chipId = selectedId && player
                ? player.chipAt(selectedId, index)
                : null;
            const chip = getChipDefinition(chipId);
            return {
                index,
                unlockLevel,
                unlocked: Boolean(selectedId)
                    && currentSlotLevel >= unlockLevel,
                chipId,
                chipName: chip?.name ?? '',
            };
        });
        const chipOptions = selectedPart
            ? getChipDefinitions()
                .filter((chip) => acceptsChip(selectedPart, chip))
                .map((chip) => ({
                    chip,
                    count: player?.itemQuantity(chip.id) ?? 0,
                }))
            : [];
        const selectedSocket = sockets[this.chipSocketIndex] ?? null;
        const selectedChipDefinition = getChipDefinition(this.selectedChipId);
        const selectedChipOption = chipOptions.find(
            (option) => option.chip.id === this.selectedChipId,
        ) ?? null;
        let chipDetail: HangarChipDetailViewModel | null = null;
        if (selectedPart && selectedId && selectedChipDefinition) {
            const currentChip = getChipDefinition(selectedSocket?.chipId);
            const replacementSockets: Record<
                string,
                Record<string, string>
            > = {};
            for (const partKey of Object.keys(growth?.partSockets ?? {})) {
                replacementSockets[partKey] = {
                    ...(growth?.partSockets[partKey] ?? {}),
                };
            }
            replacementSockets[selectedId] = {
                ...(replacementSockets[selectedId] ?? {}),
                [String(this.chipSocketIndex)]: selectedChipDefinition.id,
            };
            const previewValidation = this.assembly.validate(
                this.blueprint,
                player?.ownedPartIds,
                {
                    slotLevels: { ...(growth?.slotLevels ?? {}) },
                    partSockets: replacementSockets,
                },
            );
            let reason = '';
            if (!selectedSocket?.unlocked) {
                reason = `芯片槽 ${this.chipSocketIndex === 0 ? 'A' : 'B'} `
                    + `需要 ${SLOT_LABELS[this.activeSlot]}槽 Lv.${selectedSocket?.unlockLevel ?? 3} 解锁`;
            } else if (!acceptsChip(selectedPart, selectedChipDefinition)) {
                reason = '当前部件不支持该类型芯片';
            } else if ((selectedChipOption?.count ?? 0) <= 0) {
                reason = '芯片库存不足';
            } else if (currentChip?.id === selectedChipDefinition.id) {
                reason = '当前槽位已嵌入该芯片';
            }
            chipDetail = {
                chip: selectedChipDefinition,
                icon: selectedChipDefinition.icon,
                qualityLabel:
                    PART_QUALITY_LABELS[selectedChipDefinition.quality],
                inventoryCount: selectedChipOption?.count ?? 0,
                currentChip,
                actionLabel: currentChip ? '替换' : '嵌入',
                canConfirm: reason.length === 0,
                reason,
                comparison: makeComparison(
                    validation.stats,
                    previewValidation.stats,
                    currentChip?.name ?? '空槽',
                ),
            };
        }
        const upgradeCost = currentSlotLevel < MAX_SLOT_LEVEL
            ? getUpgradeCost(currentSlotLevel + 1)
            : null;
        let upgradeAffordable = false;
        let upgradeReason = '';
        if (!upgradeCost) {
            upgradeReason = '已达到安全等级上限';
        } else {
            const metal = player?.wallet.metal ?? 0;
            const crystal = player?.wallet.crystal ?? 0;
            const chips = player?.itemQuantity(CALIBRATION_CHIP_ID) ?? 0;
            const missing: string[] = [];
            if (metal < upgradeCost.metal) {
                missing.push(`金属 ${metal}/${upgradeCost.metal}`);
            }
            if (crystal < upgradeCost.crystal) {
                missing.push(`晶体 ${crystal}/${upgradeCost.crystal}`);
            }
            if (chips < upgradeCost.calibrationChips) {
                missing.push(`校准芯片 ${chips}/${upgradeCost.calibrationChips}`);
            }
            upgradeAffordable = missing.length === 0;
            upgradeReason = missing.length > 0
                ? `材料不足：${missing.join(' · ')}`
                : '';
        }
        let upgradeComparison: HangarComparison | null = null;
        if (selectedId && selectedPart && upgradeCost) {
            const upgradedGrowth: PartGrowthSnapshot = {
                slotLevels: {
                    ...(growth?.slotLevels ?? {}),
                    [this.activeSlot]: currentSlotLevel + 1,
                },
                partSockets: growth?.partSockets ?? {},
            };
            const upgradedValidation = this.assembly.validate(
                this.blueprint,
                player?.ownedPartIds,
                upgradedGrowth,
            );
            upgradeComparison = makeComparison(
                validation.stats,
                upgradedValidation.stats,
                `Lv.${currentSlotLevel}`,
            );
        }
        const slotSummaries = SLOT_ORDER.map((slot) => {
            const partId = this.blueprint.selection[slot];
            const part = this.catalog.get(partId ?? '') ?? null;
            const level = player ? player.slotLevel(slot) : 1;
            let socketText = '';
            for (const index of [0, 1]) {
                const unlockLevel = getSocketUnlockLevel(index);
                const prefix = index === 0 ? 'A' : 'B';
                const glyph = !partId || level < unlockLevel
                    ? '×'
                    : player?.chipAt(partId, index) ? '◆' : '○';
                socketText += `${prefix}${glyph}`;
            }
            return {
                slot,
                label: SLOT_LABELS[slot],
                partName: part?.name ?? '未选择',
                level,
                socketText,
            };
        });
        const candidates = options.map((part): HangarCandidateViewModel => {
            const candidateBlueprint = this.blueprint.clone();
            candidateBlueprint.selection[this.activeSlot] = part.id;
            candidateBlueprint.authoritativeStats = null;
            const candidateErrors = this.validateSelection(
                candidateBlueprint.selection,
                candidateBlueprint,
            );
            const owned = !player?.ownedPartIds
                || player.ownedPartIds.has(part.id);
            const selected = part.id === selectedId;
            const previewed = part.id === this.previewPartId;
            return {
                id: part.id,
                name: part.name,
                qualityLabel: partQualityLabel(part),
                tier: part.tier,
                owned,
                selected,
                previewed,
                valid: owned && candidateErrors.length === 0,
                interfaceLevel: part.interfaceLevel,
                statsSummary: summarizePart(part),
                stateLabel: !owned
                    ? '未拥有'
                    : selected
                        ? '已装备'
                        : candidateErrors.length === 0
                            ? '可替换'
                            : '装配冲突',
            };
        });
        const previewPart = this.catalog.get(this.previewPartId ?? '');
        let partPreview: HangarPartPreviewViewModel | null = null;
        if (this.previewPartId && previewPart) {
            const previewSelection = {
                ...this.blueprint.selection,
                [this.activeSlot]: previewPart.id,
            };
            const previewErrors = this.validateSelection(previewSelection);
            if (previewPart.id === selectedId) {
                previewErrors.unshift('当前槽位已装备该部件');
            }
            const assemblyEntry = getPartAssemblyEntry(previewPart.id);
            partPreview = {
                id: previewPart.id,
                name: previewPart.name,
                qualityLabel: partQualityLabel(previewPart),
                tier: previewPart.tier,
                sizeClass: assemblyEntry?.sizeClass ?? 'M',
                mountClass: assemblyEntry?.mountClass ?? '',
                statsSummary: summarizePart(previewPart),
                actionLabel: selectedId ? '替换当前部件' : '安装部件',
                canConfirm: previewErrors.length === 0,
                reason: previewErrors.join('；'),
                comparison: this.lastComparison,
            };
        }
        this.view.render({
            blueprintName: this.blueprint.name,
            activeSlot: this.activeSlot,
            slotLabel: SLOT_LABELS[this.activeSlot],
            selectedPartName: selectedPart?.name ?? '未选择',
            selectedPartMeta: selectedPart
                ? `${partQualityLabel(selectedPart)} · ${selectedPart.tier} 等阶`
                : '',
            candidateIndex: Math.max(
                0,
                options.findIndex((part) => part.id === selectedId),
            ),
            candidateCount: options.length,
            selection: { ...this.blueprint.selection },
            stats: currentStats,
            availableParts: options,
            slotSummaries,
            candidates,
            comparison: this.lastComparison,
            partPreview,
            slotLevel: currentSlotLevel,
            milestones,
            sockets,
            chipSocketIndex: this.chipSocketIndex,
            selectedChipId: this.selectedChipId,
            chipDetail,
            canRemoveChip: Boolean(
                selectedSocket?.unlocked && selectedSocket.chipId,
            ),
            chipOptions,
            upgradeCost,
            upgradeAffordable,
            upgradeReason,
            upgradeComparison,
        });
        this.view.showValidation(validation.errors);
    }

    private growthSnapshot(): PartGrowthSnapshot | undefined {
        return this.players.player?.partGrowthSnapshot();
    }

    private validateCurrent() {
        const validation = this.assembly.validate(
            this.blueprint,
            this.players.player?.ownedPartIds,
            this.growthSnapshot(),
        );
        const compatibilityErrors = validatePartAssemblyCompatibility(
            this.blueprint.selection,
        ).map((issue) => this.compatibilityError(issue));
        return {
            ...validation,
            valid: validation.valid && compatibilityErrors.length === 0,
            errors: [...validation.errors, ...compatibilityErrors],
        };
    }

    private validateSelection(
        selection: BlueprintSelection,
        blueprint = this.blueprint.cloneWithSelection(selection),
    ): string[] {
        const validation = this.assembly.validate(
            blueprint,
            this.players.player?.ownedPartIds,
            this.growthSnapshot(),
        );
        const assemblyIssues = validatePartAssemblyCompatibility(selection)
            .map((issue) => this.compatibilityError(issue));
        return [...validation.errors, ...assemblyIssues];
    }

    private compatibilityError(
        issue: PartAssemblyCompatibilityIssue,
    ): string {
        const partName = this.catalog.get(issue.partId)?.name ?? '当前部件';
        if (issue.code === 'MOUNT_OCCUPIED') {
            const blocker = this.catalog.get(issue.otherPartId ?? '')?.name
                ?? '其他部件';
            return `${partName}与${blocker}争夺顶部辅助位；建议：`
                + `移除${blocker}或更换不占用顶部区域的辅助设备`;
        }
        if (issue.message.includes('hip-ring')) {
            return `${partName}需要髋环连接；建议：搭配四足底盘，`
                + '或改用普通炮塔式上身';
        }
        if (issue.message.includes('waist-ring')) {
            return `${partName}需要稳定腰环；建议：搭配四足底盘，`
                + '或改用普通炮塔式上身';
        }
        if (issue.message.includes('heavy-chassis-socket')) {
            return `${partName}需要重型底盘接口；建议：`
                + '搭配履带底盘或四足底盘';
        }
        if (issue.message.includes('heavy-primary-socket')) {
            return `${partName}需要重武器座；建议：`
                + '改用普通炮塔式上身，或更换轻中型主武器';
        }
        return `${partName}存在结构冲突；建议：${issue.suggestion}`;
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
