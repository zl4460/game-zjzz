package com.zjzz.server.manager;

import com.zjzz.server.model.AssemblyStats;
import com.zjzz.server.model.AssemblyValidationResult;
import com.zjzz.server.model.BlueprintSelection;
import com.zjzz.server.model.ChipDefinition;
import com.zjzz.server.model.PartAssemblyDefinition;
import com.zjzz.server.model.PartDefinition;
import com.zjzz.server.model.PartGrowthSnapshot;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 服务端权威拼装管理类。
 * 客户端只能提交部件 ID，槽位、接口、载重、能源和属性都在这里重新计算。
 */
@Service
public class AssemblyManager {

    private final CatalogManager catalog;

    public AssemblyManager(CatalogManager catalog) {
        this.catalog = catalog;
    }

    public AssemblyValidationResult validate(BlueprintSelection selection) {
        return validate(selection, null, null);
    }

    public AssemblyValidationResult validate(
            BlueprintSelection selection,
            Set<String> ownedPartIds
    ) {
        return validate(selection, ownedPartIds, null);
    }

    public AssemblyValidationResult validate(
            BlueprintSelection selection,
            Set<String> ownedPartIds,
            PartGrowthSnapshot growth
    ) {
        PartGrowthSnapshot effectiveGrowth = growth == null
                ? new PartGrowthSnapshot()
                : growth;
        List<String> errors = new ArrayList<>();
        List<PartDefinition> chosen = new ArrayList<>();

        addPart(selection.getCore(), "CORE", null, "核心", true, chosen, errors);
        addPart(selection.getUpper(), "UPPER", null, "上身", true, chosen, errors);
        addPart(selection.getLower(), "LOWER", null, "下身", true, chosen, errors);
        addPart(selection.getPrimaryWeapon(), "WEAPON", "PRIMARY", "主武器", true, chosen, errors);
        addPart(selection.getSecondaryWeapon(), "WEAPON", "SECONDARY", "副武器", false, chosen, errors);
        addPart(selection.getAux(), "AUX", null, "辅助", false, chosen, errors);

        List<String> partIds = new ArrayList<>();
        for (PartDefinition part : chosen) {
            partIds.add(part.getId());
        }
        if (new HashSet<>(partIds).size() != partIds.size()) {
            errors.add("同一部件不能占用多个槽位");
        }
        if (ownedPartIds != null) {
            for (String partId : partIds) {
                if (!ownedPartIds.contains(partId)) {
                    errors.add("未拥有部件：" + partId);
                }
            }
        }

        AssemblyStats stats = resolveStats(chosen, effectiveGrowth);
        PartDefinition lower = findCategory(chosen, "LOWER");
        PartDefinition core = findCategory(chosen, "CORE");
        PartDefinition upper = findCategory(chosen, "UPPER");

        int carryCapacity = lower == null
                ? 0
                : PartGrowthRules.effectiveCarryCapacity(
                        lower,
                        effectiveGrowth.levelOf(
                                PartGrowthRules.slotFor(lower)
                        )
                );
        if (lower != null && stats.getMass() > carryCapacity) {
            errors.add("超载：" + stats.getMass() + " / " + carryCapacity);
        }
        if (core != null && stats.getEnergyDemand() > stats.getEnergyCapacity()) {
            errors.add("能源不足：" + stats.getEnergyDemand() + " / " + stats.getEnergyCapacity());
        }

        int frameInterfaceLevel = Math.min(
                upper == null ? 0 : upper.getInterfaceLevel(),
                lower == null ? 0 : lower.getInterfaceLevel()
        );
        for (PartDefinition part : chosen) {
            boolean mountedPart = "WEAPON".equals(part.getCategory())
                    || "AUX".equals(part.getCategory());
            if (mountedPart && part.getInterfaceLevel() > frameInterfaceLevel) {
                errors.add(part.getName() + " 需要接口等级 " + part.getInterfaceLevel());
            }
        }
        validateStructuralCompatibility(chosen, errors);

        return new AssemblyValidationResult(errors.isEmpty(), errors, stats, partIds);
    }

    private void validateStructuralCompatibility(
            List<PartDefinition> chosen,
            List<String> errors
    ) {
        Set<String> provided = new HashSet<>();
        for (PartDefinition part : chosen) {
            PartAssemblyDefinition assembly = catalog.findAssembly(part.getId());
            if (assembly != null) {
                provided.addAll(assembly.getProvides());
            }
        }
        for (PartDefinition part : chosen) {
            PartAssemblyDefinition assembly = catalog.findAssembly(part.getId());
            if (assembly == null) {
                continue;
            }
            for (String requirement : assembly.getRequires()) {
                if (!provided.contains(requirement)) {
                    errors.add(
                            assembly.getPartId()
                                    + " 需要装配能力："
                                    + requirement
                                    + "；建议："
                                    + requirementSuggestion(requirement)
                    );
                }
            }
            for (String zone : assembly.getRequiresClear()) {
                for (PartDefinition candidate : chosen) {
                    if (candidate.getId().equals(assembly.getPartId())) {
                        continue;
                    }
                    PartAssemblyDefinition other = catalog.findAssembly(
                            candidate.getId()
                    );
                    if (other != null && other.getOccupies().contains(zone)) {
                        errors.add(
                                assembly.getPartId()
                                        + " 需要空置区域 "
                                        + zone
                                        + "，已被 "
                                        + other.getPartId()
                                        + " 占用；建议：移除 "
                                        + other.getPartId()
                                        + "，或更换不占用 "
                                        + zone
                                        + " 的部件"
                        );
                    }
                }
            }
        }
    }

    private String requirementSuggestion(String requirement) {
        if ("hip-ring".equals(requirement)) {
            return "请搭配 lower-quad 四足底盘，或改用普通炮塔式上身";
        }
        if ("waist-ring".equals(requirement)) {
            return "请搭配 lower-quad 四足底盘，或改用普通炮塔式上身";
        }
        if ("heavy-chassis-socket".equals(requirement)) {
            return "请搭配 lower-track 履带底盘或 lower-quad 四足底盘";
        }
        if ("heavy-primary-socket".equals(requirement)) {
            return "请改用普通炮塔式上身，或更换轻中型主武器";
        }
        return "请更换提供对应接口的部件";
    }

    private void addPart(
            String partId,
            String category,
            String weaponType,
            String label,
            boolean required,
            List<PartDefinition> chosen,
            List<String> errors
    ) {
        if (partId == null || partId.trim().isEmpty()) {
            if (required) {
                errors.add("缺少" + label);
            }
            return;
        }
        PartDefinition part = catalog.find(partId);
        boolean matches = part != null
                && category.equals(part.getCategory())
                && (weaponType == null || weaponType.equals(part.getWeaponType()));
        if (!matches) {
            errors.add(label + "槽位无效：" + partId);
            return;
        }
        chosen.add(part);
    }

    private AssemblyStats resolveStats(
            List<PartDefinition> parts,
            PartGrowthSnapshot growth
    ) {
        AssemblyStats stats = new AssemblyStats();
        for (PartDefinition part : parts) {
            int level = growth.levelOf(PartGrowthRules.slotFor(part));
            stats.setHp(stats.getHp() + PartGrowthRules.effectiveHp(part, level));
            stats.setArmor(stats.getArmor() + PartGrowthRules.effectiveArmor(part, level));
            stats.setMass(stats.getMass() + part.getMass());
            stats.setFirepower(
                    stats.getFirepower() + PartGrowthRules.effectiveFirepower(part, level)
            );
            stats.setEnergyCapacity(
                    stats.getEnergyCapacity()
                            + PartGrowthRules.effectiveEnergyCapacity(part, level)
            );
            stats.setEnergyRegen(
                    stats.getEnergyRegen()
                            + PartGrowthRules.effectiveEnergyRegen(part, level)
            );
            stats.setEnergyDemand(stats.getEnergyDemand() + part.getEnergyDemand());
            if ("LOWER".equals(part.getCategory())) {
                stats.setSpeed(PartGrowthRules.effectiveSpeed(part, level));
            }
        }
        for (PartDefinition part : parts) {
            Map<Integer, String> sockets = growth.getPartSockets().get(part.getId());
            if (sockets == null) {
                continue;
            }
            for (String chipId : sockets.values()) {
                ChipDefinition chip = PartGrowthRules.chip(chipId);
                if (chip != null) {
                    applyChip(stats, chip);
                }
            }
        }
        return stats;
    }

    private void applyChip(AssemblyStats stats, ChipDefinition chip) {
        switch (chip.getStat()) {
            case "firepower":
                stats.setFirepower(
                        stats.getFirepower() + (int) Math.round(chip.getValue())
                );
                break;
            case "armor":
                stats.setArmor(stats.getArmor() + (int) Math.round(chip.getValue()));
                break;
            case "hp":
                stats.setHp(stats.getHp() + (int) Math.round(chip.getValue()));
                break;
            case "energyCapacity":
                stats.setEnergyCapacity(
                        stats.getEnergyCapacity() + (int) Math.round(chip.getValue())
                );
                break;
            case "energyRegen":
                stats.setEnergyRegen(
                        stats.getEnergyRegen() + (int) Math.round(chip.getValue())
                );
                break;
            case "speed":
                stats.setSpeed(stats.getSpeed() + chip.getValue());
                break;
            default:
                break;
        }
    }

    private PartDefinition findCategory(List<PartDefinition> parts, String category) {
        for (PartDefinition part : parts) {
            if (category.equals(part.getCategory())) {
                return part;
            }
        }
        return null;
    }
}
