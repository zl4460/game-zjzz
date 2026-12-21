import { LoadoutCatalogManager } from '../managers/LoadoutCatalogManager';
import { LoadoutStore } from '../managers/LoadoutStore';
import {
    loadoutAcceptsChip,
    loadoutChipsForSlot,
    getLoadoutChipDefinition,
    getLoadoutSocketUnlockLevel,
    getLoadoutUpgradeCost,
    EQUIPMENT_QUALITY_LABELS,
    resolveLoadoutStats,
    validateLoadoutCompatibility,
} from '../managers/LoadoutRules';
import {
    ArmorEquipmentDefinition,
    EffectiveArmorStats,
    EffectiveWeaponStats,
    EquipmentSlot,
    LoadoutChipDefinition,
    LoadoutEffectiveStats,
    LoadoutWeaponDefinition,
} from '../models/LoadoutModel';
import {
    cloneLoadoutProfile,
    itemIdForSlot,
    loadoutGrowthOf,
    LoadoutProfileData,
    setItemIdForSlot,
} from '../models/LoadoutProfileModel';
import {
    LoadoutBackendResult,
    LoadoutHangarBackend,
} from '../models/LoadoutBackendModel';
import {
    LoadoutCandidateViewModel,
    LoadoutHangarComparison as LoadoutComparison,
    LoadoutHangarTab,
    LoadoutHangarView,
    LoadoutHangarViewModel,
    LoadoutMilestoneViewModel,
    LoadoutPartPreviewViewModel,
    LoadoutSlotSummaryViewModel,
    LoadoutSocketViewModel,
    LoadoutUpgradeViewModel,
} from '../views/LoadoutHangarView';

const SLOT_LABELS: Readonly<Record<EquipmentSlot, string>> = Object.freeze({
    armor: '装甲',
    weapon: '武器',
});
const SLOT_ORDER: readonly EquipmentSlot[] = ['armor', 'weapon'];
const CHIP_PAGE_SIZE = 4;
const MOUNT_LABELS: Readonly<Record<string, string>> = Object.freeze({
    LIGHT: '轻型座',
    STANDARD: '标准座',
    HEAVY: '重型座',
});

const ARMOR_MILESTONES: readonly {
    level: 3 | 5;
    name: string;
    description: string;
}[] = [
    {
        level: 3,
        name: '复合装甲',
        description: '受到的最终伤害 ×0.92',
    },
    {
        level: 5,
        name: '应急力场',
        description: '耐久低于 35% 时获得 20% 护盾 8 秒，每场一次',
    },
];

const WEAPON_MILESTONES: readonly {
    level: 3 | 5;
    name: string;
    description: string;
}[] = [
    {
        level: 3,
        name: '主炮校准',
        description: '武器伤害 ×1.12',
    },
    {
        level: 5,
        name: '四发强化',
        description: '每第 4 发伤害 ×1.60',
    },
];

export type LoadoutPreviewCallback = (
    armor: ArmorEquipmentDefinition,
    weapon: LoadoutWeaponDefinition,
    effective: LoadoutEffectiveStats,
) => void;

/**
 * 两槽位机库控制器。
 * 正式流程提供服务端 backend；无 backend 的本地模式仅用于离线测试。
 */
export class LoadoutHangarController {
    private activeSlot: EquipmentSlot = 'armor';
    private activeTab: LoadoutHangarTab = 'equipment';
    private previewItemId: string | null = null;
    private selectedChipSocket = 0;
    private selectedChipId: string | null = null;
    private chipPage = 0;
    private mutationPending = false;

    constructor(
        private readonly catalog: LoadoutCatalogManager,
        private profile: LoadoutProfileData,
        private readonly store: LoadoutStore,
        private readonly view: LoadoutHangarView,
        private readonly onPreview: LoadoutPreviewCallback,
        private readonly backend: LoadoutHangarBackend | null = null,
        private readonly allowLocalMutations = true,
    ) {}

    get currentProfile(): LoadoutProfileData {
        return this.profile;
    }

    get activeSlotKey(): EquipmentSlot {
        return this.activeSlot;
    }

    get activeItemId(): string {
        return itemIdForSlot(this.profile, this.activeSlot);
    }

    get selectedChipSocketIndex(): number {
        return this.selectedChipSocket;
    }

    get selectedChip(): string | null {
        return this.selectedChipId;
    }

    initialize(): void {
        this.refresh();
    }

    selectSlot(slot: EquipmentSlot): void {
        this.activeSlot = slot;
        this.previewItemId = null;
        this.selectedChipSocket = 0;
        this.selectedChipId = null;
        this.chipPage = 0;
        this.refresh();
    }

    selectTab(tab: LoadoutHangarTab): void {
        this.activeTab = tab;
        this.refresh();
    }

    selectCandidate(itemId: string): void {
        const item = this.itemForSlot(this.activeSlot, itemId);
        if (!item) {
            return;
        }
        this.previewItemId = itemId;
        this.refresh();
    }

    cancelCandidate(): void {
        this.previewItemId = null;
        this.refresh();
    }

    cycleCandidate(direction: 1 | -1): void {
        const items = this.itemsForSlot(this.activeSlot);
        if (items.length === 0) {
            return;
        }
        const currentId = this.previewItemId
            ?? itemIdForSlot(this.profile, this.activeSlot);
        const index = items.findIndex((item) => item.id === currentId);
        const next = index < 0
            ? (direction > 0 ? 0 : items.length - 1)
            : (index + direction + items.length) % items.length;
        this.selectCandidate(items[next].id);
    }

    async confirmCandidate(): Promise<boolean> {
        const itemId = this.previewItemId;
        if (!itemId) {
            return false;
        }
        const currentId = itemIdForSlot(this.profile, this.activeSlot);
        if (itemId === currentId) {
            this.view.showStatus('当前槽位已装备该装备');
            return false;
        }
        const lockReason = this.unlockReason(itemId);
        if (lockReason) {
            this.view.showStatus(lockReason);
            return false;
        }
        const next = cloneLoadoutProfile(this.profile);
        setItemIdForSlot(next, this.activeSlot, itemId);
        const evaluation = this.evaluate(next);
        if (evaluation.errors.length > 0) {
            this.view.showStatus(evaluation.errors[0]);
            return false;
        }
        if (this.backend) {
            return this.runRemoteMutation(
                () => this.backend!.saveSelection(
                    this.activeSlot,
                    itemId,
                    this.profile,
                ),
                true,
            );
        }
        if (!this.allowLocalMutations) {
            this.showOfflineReadOnly();
            return false;
        }
        this.profile = next;
        this.store.save(this.profile);
        this.previewItemId = null;
        this.view.showStatus('装备已保存到本地蓝图');
        this.refresh();
        return true;
    }

    async upgradeActiveSlot(): Promise<boolean> {
        const level = this.profile.slotLevels[this.activeSlot];
        const cost = getLoadoutUpgradeCost(level + 1);
        if (!cost) {
            this.view.showStatus('已达到安全等级上限');
            return false;
        }
        const reason = this.upgradeBlockReason(cost);
        if (reason) {
            this.view.showStatus(reason);
            return false;
        }
        if (this.backend) {
            return this.runRemoteMutation(
                () => this.backend!.upgrade(this.activeSlot),
            );
        }
        if (!this.allowLocalMutations) {
            this.showOfflineReadOnly();
            return false;
        }
        this.profile.wallet.metal -= cost.metal;
        this.profile.wallet.crystal -= cost.crystal;
        this.profile.calibrationChips -= cost.calibrationChips;
        this.profile.slotLevels[this.activeSlot] = level + 1;
        this.store.save(this.profile);
        this.view.showStatus(`${SLOT_LABELS[this.activeSlot]}强化到 Lv.${level + 1}`);
        this.refresh();
        return true;
    }

    selectChipSocket(socketIndex: number): void {
        if (socketIndex !== 0 && socketIndex !== 1) {
            return;
        }
        this.selectedChipSocket = socketIndex;
        this.selectedChipId = null;
        this.refresh();
    }

    selectChip(chipId: string): void {
        const chip = getLoadoutChipDefinition(chipId);
        if (!chip || chip.slot !== this.activeSlot) {
            return;
        }
        this.selectedChipId = chipId;
        this.refresh();
    }

    changeChipPage(direction: -1 | 1): void {
        const count = Math.max(
            1,
            Math.ceil(loadoutChipsForSlot(this.activeSlot).length / CHIP_PAGE_SIZE),
        );
        this.chipPage = Math.max(0, Math.min(count - 1, this.chipPage + direction));
        this.refresh();
    }

    async confirmChip(): Promise<boolean> {
        const chip = getLoadoutChipDefinition(this.selectedChipId);
        if (!chip || chip.slot !== this.activeSlot) {
            return false;
        }
        const itemId = this.activeItemId;
        const unlock = getLoadoutSocketUnlockLevel(this.selectedChipSocket);
        if (this.profile.slotLevels[this.activeSlot] < unlock) {
            this.view.showStatus(`芯片槽需要 Lv.${unlock} 解锁`);
            return false;
        }
        const sockets = this.socketsFor(itemId);
        const currentId = sockets[this.selectedChipSocket];
        if (currentId === chip.id) {
            this.view.showStatus('当前芯片槽已嵌入该芯片');
            return false;
        }
        if ((this.profile.chipInventory[chip.id] ?? 0) <= 0) {
            this.view.showStatus('芯片库存不足');
            return false;
        }
        if (this.backend) {
            return this.runRemoteMutation(
                () => this.backend!.equipChip(
                    itemId,
                    this.selectedChipSocket,
                    chip.id,
                ),
            );
        }
        if (!this.allowLocalMutations) {
            this.showOfflineReadOnly();
            return false;
        }
        if (currentId) {
            this.profile.chipInventory[currentId]
                = (this.profile.chipInventory[currentId] ?? 0) + 1;
        }
        this.profile.chipInventory[chip.id]
            = (this.profile.chipInventory[chip.id] ?? 0) - 1;
        sockets[this.selectedChipSocket] = chip.id;
        this.profile.itemSockets[itemId] = sockets;
        this.store.save(this.profile);
        this.view.showStatus(`${currentId ? '替换' : '嵌入'}成功`);
        this.refresh();
        return true;
    }

    async removeChip(): Promise<boolean> {
        const itemId = this.activeItemId;
        const sockets = this.socketsFor(itemId);
        const currentId = sockets[this.selectedChipSocket];
        const unlock = getLoadoutSocketUnlockLevel(this.selectedChipSocket);
        if (
            !currentId
            || this.profile.slotLevels[this.activeSlot] < unlock
        ) {
            return false;
        }
        if (this.backend) {
            return this.runRemoteMutation(
                () => this.backend!.removeChip(
                    itemId,
                    this.selectedChipSocket,
                ),
            );
        }
        if (!this.allowLocalMutations) {
            this.showOfflineReadOnly();
            return false;
        }
        this.profile.chipInventory[currentId]
            = (this.profile.chipInventory[currentId] ?? 0) + 1;
        sockets[this.selectedChipSocket] = null;
        this.profile.itemSockets[itemId] = sockets;
        this.store.save(this.profile);
        this.view.showStatus('芯片已卸下并返还库存');
        this.refresh();
        return true;
    }

    async save(): Promise<boolean> {
        const evaluation = this.evaluate(this.profile);
        if (evaluation.errors.length > 0) {
            this.view.showStatus('蓝图不合法，无法保存');
            return false;
        }
        if (this.backend) {
            return this.runRemoteMutation(
                () => this.backend!.refresh(),
                false,
                '服务端蓝图已同步',
            );
        }
        if (!this.allowLocalMutations) {
            this.showOfflineReadOnly();
            return false;
        }
        this.store.save(this.profile);
        this.view.showStatus('蓝图已保存到本地');
        return true;
    }

    private async runRemoteMutation(
        mutate: () => Promise<LoadoutBackendResult>,
        clearCandidate = false,
        fallbackMessage = '服务端已保存',
    ): Promise<boolean> {
        if (this.mutationPending) {
            this.view.showStatus('正在同步服务端，请稍候');
            return false;
        }
        this.mutationPending = true;
        this.view.showPending?.(true, '正在同步服务端，请稍候');
        try {
            const result = await mutate();
            this.profile = cloneLoadoutProfile(result.profile);
            this.store.save(this.profile);
            if (clearCandidate) {
                this.previewItemId = null;
            }
            this.view.showStatus(
                result.message || fallbackMessage,
            );
            this.view.showPending?.(false);
            this.refresh();
            return true;
        } catch (error: unknown) {
            this.view.showPending?.(false);
            this.view.showStatus(
                remoteErrorMessage(error),
            );
            return false;
        } finally {
            this.mutationPending = false;
        }
    }

    private showOfflineReadOnly(): void {
        this.view.showStatus('服务端未连接，当前为本地缓存只读模式');
    }

    private refresh(): void {
        const armor = this.catalog.findArmor(this.profile.armorId);
        const weapon = this.catalog.findWeapon(this.profile.weaponId);
        const evaluation = this.evaluate(this.profile);
        const selectedItem = this.itemForSlot(this.activeSlot, this.activeItemId);
        const itemLevel = this.profile.slotLevels[this.activeSlot];
        const allCandidates = this.itemsForSlot(this.activeSlot);
        const candidates = allCandidates.map((item) =>
            this.candidateView(item, evaluation),
        );
        const previewProfile = this.previewItemId
            ? cloneLoadoutProfile(this.profile)
            : null;
        if (previewProfile && this.previewItemId) {
            setItemIdForSlot(previewProfile, this.activeSlot, this.previewItemId);
        }
        const previewEvaluation = previewProfile
            ? this.evaluate(previewProfile)
            : evaluation;
        const previewItem = this.previewItemId
            ? this.itemForSlot(this.activeSlot, this.previewItemId)
            : null;
        let partPreview: LoadoutPartPreviewViewModel | null = null;
        if (previewItem && previewEvaluation.effective) {
            const isCurrent = previewItem.id === this.activeItemId;
            const lockReason = this.unlockReason(previewItem.id);
            const reason = isCurrent
                ? '当前槽位已装备该装备'
                : lockReason || previewEvaluation.errors.join('；');
            partPreview = {
                id: previewItem.id,
                name: previewItem.name,
                meta: `${EQUIPMENT_QUALITY_LABELS[previewItem.quality]}`
                    + ` · ${previewItem.tier} 等阶`,
                summary: this.summarizeItem(this.activeSlot, previewItem),
                actionLabel: '替换当前装备',
                canConfirm: !isCurrent
                    && !lockReason
                    && previewEvaluation.errors.length === 0,
                reason,
                comparison: evaluation.effective
                    ? compareEffectiveStats(
                        evaluation.effective,
                        previewEvaluation.effective,
                        selectedItem?.name ?? '原配置',
                    )
                    : null,
            };
        }
        const currentEffective = evaluation.effective;
        if (armor && weapon && currentEffective) {
            this.onPreview(armor, weapon, currentEffective);
        }
        const sockets = this.socketViews();
        const selectedSocket = sockets[this.selectedChipSocket] ?? sockets[0];
        const selectedChip = getLoadoutChipDefinition(this.selectedChipId);
        const chipInventoryCount = selectedChip
            ? this.profile.chipInventory[selectedChip.id] ?? 0
            : 0;
        const currentChip = getLoadoutChipDefinition(
            selectedSocket?.chipId ?? null,
        );
        let chipReason = '';
        if (!selectedSocket?.unlocked) {
            chipReason = `芯片槽需要 Lv.${selectedSocket?.unlockLevel ?? 3} 解锁`;
        } else if (
            selectedChip
            && !loadoutAcceptsChip(this.activeSlot, selectedChip)
        ) {
            chipReason = '该芯片类型不适用于当前装备';
        } else if (selectedChip && chipInventoryCount <= 0) {
            chipReason = '芯片库存不足';
        } else if (selectedChip && currentChip?.id === selectedChip.id) {
            chipReason = '当前芯片槽已嵌入该芯片';
        }
        const allChipOptions = [...loadoutChipsForSlot(this.activeSlot)]
            .sort((left, right) => (
                qualityRank(left.quality) - qualityRank(right.quality)
                || familyRank(left.family) - familyRank(right.family)
            ));
        const pageCount = Math.max(
            1,
            Math.ceil(allChipOptions.length / CHIP_PAGE_SIZE),
        );
        this.chipPage = Math.max(0, Math.min(pageCount - 1, this.chipPage));
        const pageOptions = allChipOptions.slice(
            this.chipPage * CHIP_PAGE_SIZE,
            (this.chipPage + 1) * CHIP_PAGE_SIZE,
        );
        const upgrade = this.buildUpgradeView(evaluation.effective);
        const activeQuality = selectedItem
            ? `${EQUIPMENT_QUALITY_LABELS[selectedItem.quality]}`
                + ` · ${selectedItem.tier} 等阶`
            : '';
        const model: LoadoutHangarViewModel = {
            title: 'P1 两槽位主机甲',
            activeSlot: this.activeSlot,
            activeSlotLabel: SLOT_LABELS[this.activeSlot],
            activeTab: this.activeTab,
            selectedItemName: selectedItem?.name ?? '未选择',
            selectedItemMeta: activeQuality,
            statsLines: currentEffective
                ? effectiveStatsLines(currentEffective)
                : ['等待装备'],
            resourcesLine: `金属 ${Math.floor(this.profile.wallet.metal)}`
                + ` · 晶体 ${Math.floor(this.profile.wallet.crystal)}`
                + ` · 校准芯片 ${this.profile.calibrationChips}`,
            slotSummaries: this.slotSummaries(),
            candidates,
            candidateIndex: Math.max(
                0,
                candidates.findIndex(
                    (candidate) =>
                        candidate.id === (this.previewItemId ?? this.activeItemId),
                ),
            ),
            partPreview,
            upgrade,
            sockets,
            selectedSocketIndex: this.selectedChipSocket,
            chipOptions: pageOptions.map((chip) => ({
                id: chip.id,
                name: chip.name,
                family: chip.family,
                qualityLabel: EQUIPMENT_QUALITY_LABELS[chip.quality],
                valueText: chipValueText(chip),
                count: this.profile.chipInventory[chip.id] ?? 0,
                selected: chip.id === this.selectedChipId,
            })),
            selectedChipId: this.selectedChipId,
            chipDetail: selectedChip
                ? {
                    id: selectedChip.id,
                    name: selectedChip.name,
                    family: selectedChip.family,
                    qualityLabel: EQUIPMENT_QUALITY_LABELS[selectedChip.quality],
                    valueText: chipValueText(selectedChip),
                    inventoryCount: chipInventoryCount,
                    currentChipName: currentChip?.name ?? '空槽',
                    actionLabel: currentChip ? '替换' : '嵌入',
                    canConfirm: chipReason.length === 0,
                    canRemove: Boolean(
                        selectedSocket?.unlocked && currentChip,
                    ),
                    reason: chipReason,
                }
                : null,
            chipPage: this.chipPage,
            chipPageCount: pageCount,
            validationErrors: evaluation.errors,
        };
        this.view.render(model);
    }

    private candidateView(
        item: ArmorEquipmentDefinition | LoadoutWeaponDefinition,
        currentEvaluation: LoadoutEvaluation,
    ): LoadoutCandidateViewModel {
        const profile = cloneLoadoutProfile(this.profile);
        setItemIdForSlot(profile, this.activeSlot, item.id);
        const evaluation = this.evaluate(profile);
        const selected = item.id === this.activeItemId;
        const previewed = item.id === this.previewItemId;
        const lockReason = this.unlockReason(item.id);
        const locked = Boolean(lockReason);
        return {
            id: item.id,
            name: item.name,
            qualityLabel: EQUIPMENT_QUALITY_LABELS[item.quality],
            tier: item.tier,
            summary: this.summarizeItem(this.activeSlot, item),
            iconPath: this.activeSlot === 'armor'
                ? (item as ArmorEquipmentDefinition).visual.displaySouth
                : (item as LoadoutWeaponDefinition).visual.southSprite,
            selected,
            previewed,
            valid: !locked && evaluation.errors.length === 0,
            locked,
            stateLabel: selected
                ? '已装备'
                : locked
                    ? '未解锁'
                    : evaluation.errors.length === 0
                        ? '可替换'
                        : compactConflictLabel(evaluation.errors),
        };
    }

    private buildUpgradeView(
        currentEffective: LoadoutEffectiveStats | null,
    ): LoadoutUpgradeViewModel {
        const level = this.profile.slotLevels[this.activeSlot];
        const cost = getLoadoutUpgradeCost(level + 1);
        let positive: string[] = [];
        let negative: string[] = [];
        let nextEffective: LoadoutEffectiveStats | null = null;
        if (cost) {
            const nextProfile = cloneLoadoutProfile(this.profile);
            nextProfile.slotLevels[this.activeSlot] = level + 1;
            nextEffective = this.evaluate(nextProfile).effective;
            if (currentEffective && nextEffective) {
                const comparison = compareEffectiveStats(
                    currentEffective,
                    nextEffective,
                    `Lv.${level}`,
                );
                positive = [...comparison.positive];
                negative = [...comparison.negative];
            }
        }
        const reason = cost ? this.upgradeBlockReason(cost) : '已达到安全等级上限';
        const baseMilestones = this.activeSlot === 'armor'
            ? ARMOR_MILESTONES
            : WEAPON_MILESTONES;
        const milestones: LoadoutMilestoneViewModel[] = baseMilestones.map(
            (milestone) => ({
                ...milestone,
                unlocked: level >= milestone.level,
            }),
        );
        return {
            label: SLOT_LABELS[this.activeSlot],
            level,
            milestones,
            nextLevel: cost ? level + 1 : null,
            cost: cost
                ? {
                    metal: cost.metal,
                    crystal: cost.crystal,
                    calibrationChips: cost.calibrationChips,
                }
                : null,
            affordable: Boolean(cost && !reason),
            reason,
            positive,
            negative,
        };
    }

    private upgradeBlockReason(cost: {
        metal: number;
        crystal: number;
        calibrationChips: number;
    }): string {
        const missing: string[] = [];
        if (this.profile.wallet.metal < cost.metal) {
            missing.push(`金属 ${this.profile.wallet.metal}/${cost.metal}`);
        }
        if (this.profile.wallet.crystal < cost.crystal) {
            missing.push(`晶体 ${this.profile.wallet.crystal}/${cost.crystal}`);
        }
        if (this.profile.calibrationChips < cost.calibrationChips) {
            missing.push(
                `校准芯片 ${this.profile.calibrationChips}/${cost.calibrationChips}`,
            );
        }
        return missing.length > 0 ? `材料不足：${missing.join(' · ')}` : '';
    }

    private slotSummaries(): LoadoutSlotSummaryViewModel[] {
        return SLOT_ORDER.map((slot) => {
            const itemId = itemIdForSlot(this.profile, slot);
            const item = this.itemForSlot(slot, itemId);
            const level = this.profile.slotLevels[slot];
            const sockets = this.socketsFor(itemId);
            let socketText = '';
            for (const index of [0, 1]) {
                const unlock = getLoadoutSocketUnlockLevel(index);
                const prefix = index === 0 ? 'A' : 'B';
                const glyph = level < unlock ? '×' : sockets[index] ? '◆' : '○';
                socketText += `${prefix}${glyph}`;
            }
            return {
                slot,
                label: SLOT_LABELS[slot],
                itemName: item?.name ?? '未选择',
                qualityLine: item
                    ? `${EQUIPMENT_QUALITY_LABELS[item.quality]} · ${item.tier}`
                    : '',
                level,
                socketText,
            };
        });
    }

    private socketViews(): LoadoutSocketViewModel[] {
        const itemId = this.activeItemId;
        const sockets = this.socketsFor(itemId);
        const level = this.profile.slotLevels[this.activeSlot];
        return [0, 1].map((index) => {
            const unlockLevel = getLoadoutSocketUnlockLevel(index);
            const chip = getLoadoutChipDefinition(sockets[index]);
            return {
                index,
                label: index === 0 ? '芯片槽 A' : '芯片槽 B',
                unlockLevel,
                unlocked: level >= unlockLevel,
                chipId: chip?.id ?? null,
                chipName: chip?.name ?? '',
                chipFamily: chip?.family ?? null,
            };
        });
    }

    private socketsFor(itemId: string): [string | null, string | null] {
        const sockets = this.profile.itemSockets[itemId];
        if (!sockets) {
            return [null, null];
        }
        return sockets;
    }

    private evaluate(profile: LoadoutProfileData): LoadoutEvaluation {
        const armor = this.catalog.findArmor(profile.armorId);
        const weapon = this.catalog.findWeapon(profile.weaponId);
        if (!armor || !weapon) {
            return {
                effective: null,
                errors: ['蓝图必须同时装备一个装甲和一个武器'],
            };
        }
        const effective = resolveLoadoutStats(
            armor,
            weapon,
            loadoutGrowthOf(profile),
        );
        const issues = validateLoadoutCompatibility(
            armor,
            weapon,
            effective.armor,
        );
        return {
            effective,
            errors: issues.map((issue) => `${issue.message}；${issue.suggestion}`),
        };
    }

    private itemForSlot(
        slot: EquipmentSlot,
        itemId: string | null | undefined,
    ): ArmorEquipmentDefinition | LoadoutWeaponDefinition | null {
        return slot === 'armor'
            ? this.catalog.findArmor(itemId)
            : this.catalog.findWeapon(itemId);
    }

    private itemsForSlot(
        slot: EquipmentSlot,
    ): readonly (ArmorEquipmentDefinition | LoadoutWeaponDefinition)[] {
        return slot === 'armor'
            ? this.catalog.allArmors
            : this.catalog.allWeapons;
    }

    private unlockReason(itemId: string): string {
        if (this.allowLocalMutations) {
            return '';
        }
        return this.profile.equipmentLockReasons[itemId] ?? '';
    }

    private summarizeItem(
        slot: EquipmentSlot,
        item: ArmorEquipmentDefinition | LoadoutWeaponDefinition,
    ): string {
        if (slot === 'armor') {
            const armor = item as ArmorEquipmentDefinition;
            return `耐久 ${armor.base.maxHp} · 装甲 ${armor.base.armorRating}\n`
                + `速度 ${armor.base.moveSpeed} · `
                + `${MOUNT_LABELS[armor.mountCapacity] ?? armor.mountCapacity}`;
        }
        const weapon = item as LoadoutWeaponDefinition;
        return `伤害 ${weapon.base.damage} · 间隔 ${weapon.base.attackInterval}s\n`
            + `射程 ${weapon.base.attackRange} · `
            + `耗能 ${weapon.base.energyCostPerShot}`;
    }
}

interface LoadoutEvaluation {
    readonly effective: LoadoutEffectiveStats | null;
    readonly errors: readonly string[];
}

function remoteErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message.trim() !== '') {
        return error.message;
    }
    return '服务端同步失败，请稍后重试';
}

function compactConflictLabel(errors: readonly string[]): string {
    if (errors.some((message) => message.includes('炮塔座'))) {
        return '承载不足';
    }
    if (errors.some((message) => message.includes('能量上限'))) {
        return '能量不足';
    }
    return '装配冲突';
}

function effectiveStatsLines(effective: LoadoutEffectiveStats): string[] {
    const armor = effective.armor;
    const weapon = effective.weapon;
    return [
        `装甲  耐久 ${format(armor.maxHp)} · 装甲值 ${format(armor.armorRating)}`
            + ` · 速度 ${format(armor.moveSpeed)}`,
        `武器  伤害 ${format(weapon.damage)} · 间隔 ${format(weapon.attackInterval)}s`
            + ` · 射程 ${format(weapon.attackRange)}`,
        `能源  ${format(armor.energyCapacity)}（回能 ${format(armor.energyRegen)}）`
            + ` · 单发 ${format(weapon.energyCostPerShot)}`
            + ` · 穿甲 ${format(weapon.penetration)}`,
    ];
}

function compareEffectiveStats(
    before: LoadoutEffectiveStats,
    after: LoadoutEffectiveStats,
    previousName: string,
): LoadoutComparison {
    const positive: string[] = [];
    const negative: string[] = [];
    compareMetric(
        positive,
        negative,
        '耐久',
        before.armor.maxHp,
        after.armor.maxHp,
        false,
    );
    compareMetric(
        positive,
        negative,
        '装甲',
        before.armor.armorRating,
        after.armor.armorRating,
        false,
    );
    compareMetric(
        positive,
        negative,
        '速度',
        before.armor.moveSpeed,
        after.armor.moveSpeed,
        false,
    );
    compareMetric(
        positive,
        negative,
        '伤害',
        before.weapon.damage,
        after.weapon.damage,
        false,
    );
    compareMetric(
        positive,
        negative,
        '射速',
        before.weapon.attackInterval,
        after.weapon.attackInterval,
        true,
    );
    compareMetric(
        positive,
        negative,
        '穿甲',
        before.weapon.penetration,
        after.weapon.penetration,
        false,
    );
    compareMetric(
        positive,
        negative,
        '能耗',
        before.weapon.energyCostPerShot,
        after.weapon.energyCostPerShot,
        true,
    );
    return { previousName, positive, negative };
}

function compareMetric(
    positive: string[],
    negative: string[],
    label: string,
    before: number,
    after: number,
    lowerBetter: boolean,
): void {
    const delta = after - before;
    if (Math.abs(delta) < 0.0001) {
        return;
    }
    const beneficial = lowerBetter ? delta < 0 : delta > 0;
    const text = `${label} ${delta > 0 ? '+' : '-'}${format(Math.abs(delta))}`;
    (beneficial ? positive : negative).push(text);
}

function chipValueText(chip: LoadoutChipDefinition): string {
    return chip.effects.map((effect) => {
        const label = {
            damagePercent: '伤害',
            fireRatePercent: '射速',
            penetrationFlat: '穿甲',
            hpPercent: '耐久',
            armorRatingFlat: '装甲',
            energyCapacityPercent: '能量上限',
            energyRegenPercent: '回能',
        }[effect.stat];
        const percent = effect.stat.endsWith('Percent')
            ? `${Math.round(effect.value * 100)}%`
            : format(effect.value);
        return `${label} +${percent}`;
    }).join(' / ');
}

function format(value: number): string {
    const rounded = Math.round(value * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2)
        .replace(/0$/, '');
}

function qualityRank(quality: string): number {
    return ['STANDARD', 'IMPROVED', 'REFINED', 'ADVANCED', 'PROTOTYPE']
        .indexOf(quality);
}

function familyRank(family: string): number {
    return ['firepower', 'rate', 'penetration', 'hp', 'armor', 'energy']
        .indexOf(family);
}
