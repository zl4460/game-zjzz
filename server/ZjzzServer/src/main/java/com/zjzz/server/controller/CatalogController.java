package com.zjzz.server.controller;

import com.zjzz.server.manager.CatalogManager;
import com.zjzz.server.manager.LoadoutCatalogManager;
import com.zjzz.server.model.ItemCatalog;
import com.zjzz.server.model.LoadoutCatalog;
import com.zjzz.server.model.PartCatalog;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/catalog")
public class CatalogController {

    private final CatalogManager catalogManager;
    private final LoadoutCatalogManager loadoutCatalog;

    public CatalogController(
            CatalogManager catalogManager,
            LoadoutCatalogManager loadoutCatalog
    ) {
        this.catalogManager = catalogManager;
        this.loadoutCatalog = loadoutCatalog;
    }

    @GetMapping("/parts")
    public PartCatalog parts() {
        return catalogManager.catalog();
    }

    @GetMapping("/items")
    public ItemCatalog items() {
        return catalogManager.itemCatalog();
    }

    @GetMapping("/loadout")
    public LoadoutCatalog loadout() {
        return loadoutCatalog.catalog();
    }
}
