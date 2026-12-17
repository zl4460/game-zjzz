package com.zjzz.server.manager;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.model.ItemCatalog;
import com.zjzz.server.model.ItemDefinition;
import com.zjzz.server.model.PartAssemblyCatalog;
import com.zjzz.server.model.PartAssemblyDefinition;
import com.zjzz.server.model.PartCatalog;
import com.zjzz.server.model.PartDefinition;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

/**
 * 静态部件目录的唯一服务端入口。
 * 当前从 classpath JSON 读取，后续可替换为配置平台而不影响 Controller。
 */
@Service
public class CatalogManager {

    private final PartCatalog catalog;
    private final ItemCatalog itemCatalog;
    private final PartAssemblyCatalog assemblyCatalog;
    private final Map<String, PartDefinition> partsById = new LinkedHashMap<>();
    private final Map<String, ItemDefinition> itemsById = new LinkedHashMap<>();
    private final Map<String, PartAssemblyDefinition> assemblyById =
            new LinkedHashMap<>();

    public CatalogManager(ObjectMapper objectMapper) {
        ClassPathResource resource = new ClassPathResource("content/parts.p0.json");
        try (InputStream input = resource.getInputStream()) {
            this.catalog = objectMapper.readValue(input, PartCatalog.class);
        } catch (IOException error) {
            throw new IllegalStateException("无法加载部件目录", error);
        }
        ClassPathResource itemResource = new ClassPathResource(
                "content/items.p0.json"
        );
        try (InputStream input = itemResource.getInputStream()) {
            this.itemCatalog = objectMapper.readValue(input, ItemCatalog.class);
        } catch (IOException error) {
            throw new IllegalStateException("无法加载物品目录", error);
        }
        ClassPathResource assemblyResource = new ClassPathResource(
                "content/part-assembly.p0.json"
        );
        try (InputStream input = assemblyResource.getInputStream()) {
            this.assemblyCatalog = objectMapper.readValue(
                    input,
                    PartAssemblyCatalog.class
            );
        } catch (IOException error) {
            throw new IllegalStateException("无法加载部件装配目录", error);
        }
        for (PartDefinition part : catalog.getParts()) {
            if (!PartGrowthRules.isPartQuality(part.getQuality())) {
                throw new IllegalStateException(
                        "部件品质无效：" + part.getId()
                );
            }
            if (!PartGrowthRules.isPartTier(part.getTier())) {
                throw new IllegalStateException(
                        "部件等阶无效：" + part.getId()
                );
            }
            PartDefinition previous = partsById.put(part.getId(), part);
            if (previous != null) {
                throw new IllegalStateException("部件 ID 重复：" + part.getId());
            }
        }
        for (ItemDefinition item : itemCatalog.getItems()) {
            if (item.getId() == null || item.getId().trim().isEmpty()) {
                throw new IllegalStateException("物品定义缺少 ID");
            }
            if (item.getIcon() == null || item.getIcon().trim().isEmpty()) {
                throw new IllegalStateException(
                        "物品定义缺少图标：" + item.getId()
                );
            }
            ItemDefinition previous = itemsById.put(item.getId(), item);
            if (previous != null) {
                throw new IllegalStateException("物品 ID 重复：" + item.getId());
            }
        }
        validateAssemblyCatalog();
    }

    public PartCatalog catalog() {
        return catalog;
    }

    public ItemCatalog itemCatalog() {
        return itemCatalog;
    }

    public PartAssemblyCatalog assemblyCatalog() {
        return assemblyCatalog;
    }

    public PartDefinition find(String partId) {
        return partId == null ? null : partsById.get(partId);
    }

    public PartAssemblyDefinition findAssembly(String partId) {
        return partId == null ? null : assemblyById.get(partId);
    }

    public ItemDefinition findItem(String itemId) {
        return itemId == null ? null : itemsById.get(itemId);
    }

    private void validateAssemblyCatalog() {
        if (assemblyCatalog.getVersion() == null
                || assemblyCatalog.getVersion().trim().isEmpty()) {
            throw new IllegalStateException("部件装配目录缺少版本");
        }
        for (PartAssemblyDefinition part : assemblyCatalog.getParts()) {
            if (part.getPartId() == null || part.getPartId().trim().isEmpty()) {
                throw new IllegalStateException("部件装配定义缺少 ID");
            }
            PartAssemblyDefinition previous = assemblyById.put(
                    part.getPartId(),
                    part
            );
            if (previous != null) {
                throw new IllegalStateException(
                        "部件装配定义重复：" + part.getPartId()
                );
            }
            validateAssemblyEntry(part);
        }
        if (!partsById.keySet().equals(assemblyById.keySet())) {
            throw new IllegalStateException(
                    "部件装配目录必须与 26 件部件目录精确对应"
            );
        }
    }

    private void validateAssemblyEntry(PartAssemblyDefinition part) {
        String partId = part.getPartId();
        if (!Set.of("S", "M", "L").contains(part.getSizeClass())) {
            throw new IllegalStateException("部件尺寸等级无效：" + partId);
        }
        String expectedCapacity = "S".equals(part.getSizeClass())
                ? "LIGHT"
                : "L".equals(part.getSizeClass()) ? "HEAVY" : "STANDARD";
        if (!expectedCapacity.equals(part.getMountCapacity())) {
            throw new IllegalStateException("部件安装等级与尺寸不符：" + partId);
        }
        Set<String> mountClasses = Set.of(
                "POWER_CORE",
                "TURRET",
                "CHASSIS",
                "COMMAND_TURRET",
                "HUMANOID_CHASSIS",
                "HUMANOID_UPPER",
                "WEAPON",
                "HEAVY_WEAPON",
                "UTILITY",
                "TOP_SENSOR"
        );
        if (!mountClasses.contains(part.getMountClass())) {
            throw new IllegalStateException("部件挂点类型无效：" + partId);
        }
        validateAssemblyLabels(partId, "provides", part.getProvides());
        validateAssemblyLabels(partId, "requires", part.getRequires());
        validateAssemblyLabels(partId, "occupies", part.getOccupies());
        validateAssemblyLabels(
                partId,
                "requiresClear",
                part.getRequiresClear()
        );
        validateAssemblyLabels(
                partId,
                "clearanceZones",
                part.getClearanceZones()
        );
        Set<String> expectedClearance = new LinkedHashSet<>();
        expectedClearance.addAll(part.getOccupies());
        expectedClearance.addAll(part.getRequiresClear());
        if (!expectedClearance.equals(
                new HashSet<>(part.getClearanceZones())
        )) {
            throw new IllegalStateException(
                    "部件占位区域与 clearanceZones 不一致：" + partId
            );
        }
    }

    private void validateAssemblyLabels(
            String partId,
            String field,
            java.util.List<String> labels
    ) {
        if (labels.stream().anyMatch(
                label -> label == null || label.trim().isEmpty()
        )) {
            throw new IllegalStateException(
                    "部件装配标签为空：" + partId + "." + field
            );
        }
        if (new HashSet<>(labels).size() != labels.size()) {
            throw new IllegalStateException(
                    "部件装配标签重复：" + partId + "." + field
            );
        }
    }
}
