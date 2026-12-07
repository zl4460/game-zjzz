package com.zjzz.server.manager;

import com.zjzz.server.model.AssemblyStats;
import com.zjzz.server.model.AssemblyValidationResult;
import com.zjzz.server.model.BlueprintSelection;
import com.zjzz.server.model.PartDefinition;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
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
        return validate(selection, null);
    }

    public AssemblyValidationResult validate(
            BlueprintSelection selection,
            Set<String> ownedPartIds
    ) {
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

        AssemblyStats stats = resolveStats(chosen);
        PartDefinition lower = findCategory(chosen, "LOWER");
        PartDefinition core = findCategory(chosen, "CORE");
        PartDefinition upper = findCategory(chosen, "UPPER");

        if (lower != null && stats.getMass() > lower.getCarryCapacity()) {
            errors.add("超载：" + stats.getMass() + " / " + lower.getCarryCapacity());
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

        return new AssemblyValidationResult(errors.isEmpty(), errors, stats, partIds);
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

    private AssemblyStats resolveStats(List<PartDefinition> parts) {
        AssemblyStats stats = new AssemblyStats();
        for (PartDefinition part : parts) {
            stats.add(part);
        }
        return stats;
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
