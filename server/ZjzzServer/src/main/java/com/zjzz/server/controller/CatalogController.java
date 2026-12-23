package com.zjzz.server.controller;

import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.manager.CatalogManager;
import com.zjzz.server.manager.BattleRewardManager;
import com.zjzz.server.manager.CampaignCatalogManager;
import com.zjzz.server.manager.LoadoutCatalogManager;
import com.zjzz.server.model.BattleRewardCatalog;
import com.zjzz.server.model.ItemCatalog;
import com.zjzz.server.model.LoadoutCatalog;
import com.zjzz.server.model.PartCatalog;
import com.zjzz.server.model.CampaignCatalog;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/catalog")
public class CatalogController {

    private final CatalogManager catalogManager;
    private final BattleRewardManager battleRewards;
    private final LoadoutCatalogManager loadoutCatalog;
    private final CampaignCatalogManager campaignCatalog;

    public CatalogController(
            CatalogManager catalogManager,
            BattleRewardManager battleRewards,
            LoadoutCatalogManager loadoutCatalog,
            CampaignCatalogManager campaignCatalog
    ) {
        this.catalogManager = catalogManager;
        this.battleRewards = battleRewards;
        this.loadoutCatalog = loadoutCatalog;
        this.campaignCatalog = campaignCatalog;
    }

    @GetMapping("/parts")
    public PartCatalog parts() {
        return catalogManager.catalog();
    }

    @GetMapping("/items")
    public ItemCatalog items() {
        return catalogManager.itemCatalog();
    }

    @GetMapping("/battle-rewards")
    public ApiSuccessResponse<BattleRewardCatalog> battleRewards(
            HttpServletRequest request
    ) {
        return ApiResponses.success(battleRewards.catalog(), request);
    }

    @GetMapping("/loadout")
    public LoadoutCatalog loadout() {
        return loadoutCatalog.catalog();
    }

    @GetMapping("/campaign")
    public CampaignCatalog campaign() {
        return campaignCatalog.catalog();
    }
}
