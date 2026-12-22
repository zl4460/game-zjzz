import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const repositoryRoot = path.resolve(clientRoot, '..');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-loadout-rules-'));

function closeTo(actual, expected, message) {
    assert.ok(
        Math.abs(actual - expected) < 0.0001,
        `${message}：期望 ${expected}，实际 ${actual}`,
    );
}

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/LoadoutRules.ts'),
        path.join(projectRoot, 'assets/scripts/managers/LoadoutCatalogManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const rules = require(path.join(output, 'managers/LoadoutRules.js'));
    const { LoadoutCatalogManager } = require(
        path.join(output, 'managers/LoadoutCatalogManager.js'),
    );

    const clientConfigPath = path.join(
        projectRoot,
        'assets/config/loadout.p0.json',
    );
    const resourceConfigPath = path.join(
        projectRoot,
        'assets/resources/config/loadout.p0.json',
    );
    const serverConfigPath = path.join(
        repositoryRoot,
        'server/ZjzzServer/src/main/resources/content/loadout.p0.json',
    );
    const clientConfigText = readFileSync(clientConfigPath, 'utf8');
    assert.equal(
        clientConfigText,
        readFileSync(resourceConfigPath, 'utf8'),
        '客户端 config 与 resources/config 必须完全一致',
    );
    assert.equal(
        clientConfigText,
        readFileSync(serverConfigPath, 'utf8'),
        '客户端与服务端装备目录必须完全一致',
    );

    const catalog = new LoadoutCatalogManager();
    catalog.load(JSON.parse(clientConfigText));
    assert.equal(catalog.version, 'p0.3');
    assert.equal(catalog.allArmors.length, 5);
    assert.equal(catalog.allWeapons.length, 7);
    const armor = catalog.findArmor('armor-track-test');
    const weapon = catalog.findWeapon('weapon-cannon-test');
    assert.ok(armor);
    assert.ok(weapon);
    assert.equal('category' in armor, false, '新装甲不能再包含旧部件 category');
    assert.equal('mass' in armor, false, '新装甲不能再包含旧重量字段');
    assert.equal('category' in weapon, false, '新武器不能再包含旧部件 category');
    assert.equal(armor.visual.assetState, 'READY');
    assert.equal(weapon.visual.assetState, 'READY');
    assert.deepEqual(armor.visual.directionOrder, [
        'S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW',
    ]);
    assert.equal(armor.visual.frameWidth, 512);
    assert.equal(armor.visual.frameHeight, 512);
    assert.deepEqual(armor.visual.turretPivot, { x: 0.5, y: 0.5 });
    assert.equal(weapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(Object.keys(weapon.visual.directionFrames).length, 8);
    closeTo(weapon.visual.pivot.x, 0.5, '默认重炮枢轴 X');
    closeTo(weapon.visual.pivot.y, 0.5, '默认重炮枢轴 Y');
    closeTo(weapon.visual.muzzleOffset.x, 0.68, '默认重炮 S 炮口偏移 X');
    closeTo(weapon.visual.muzzleOffset.y, -176.02, '默认重炮 S 炮口偏移 Y');
    assert.equal(
        catalog.allWeapons.every(
            (item) => item.visual.renderMode === 'EIGHT_DIR',
        ),
        true,
        '正式目录中的武器必须全部使用八方向独立帧',
    );
    const energyBreakerWeapon = catalog.findWeapon('weapon-energy-breaker');
    assert.ok(energyBreakerWeapon);
    assert.equal(energyBreakerWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(
        Object.keys(energyBreakerWeapon.visual.directionFrames).length,
        8,
    );
    assert.equal(
        Object.keys(energyBreakerWeapon.visual.directionMuzzleOffsets).length,
        8,
    );
    closeTo(
        energyBreakerWeapon.visual.directionMuzzleOffsets.S.y,
        -175.24,
        '破城能量炮 S 炮口偏移 Y',
    );
    const vulcanWeapon = catalog.findWeapon('weapon-autocannon-vulcan');
    assert.ok(vulcanWeapon);
    assert.equal(vulcanWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(
        Object.keys(vulcanWeapon.visual.directionFrames).length,
        8,
    );
    assert.equal(
        Object.keys(vulcanWeapon.visual.directionMuzzleOffsets).length,
        8,
    );
    closeTo(vulcanWeapon.visual.pivot.x, 0.5, '火神机炮枢轴 X');
    closeTo(vulcanWeapon.visual.pivot.y, 0.5, '火神机炮枢轴 Y');
    closeTo(
        vulcanWeapon.visual.directionMuzzleOffsets.S.y,
        -184.2,
        '火神机炮 S 炮口偏移 Y',
    );
    const missileWeapon = catalog.findWeapon('weapon-missile-swarm');
    assert.ok(missileWeapon);
    assert.equal(missileWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(
        Object.keys(missileWeapon.visual.directionFrames).length,
        8,
    );
    assert.equal(
        Object.keys(missileWeapon.visual.directionMuzzleOffsets).length,
        8,
    );
    closeTo(missileWeapon.visual.pivot.x, 0.5, '导弹舱枢轴 X');
    closeTo(missileWeapon.visual.pivot.y, 0.5, '导弹舱枢轴 Y');
    closeTo(
        missileWeapon.visual.directionMuzzleOffsets.S.y,
        -139.4,
        '导弹舱 S 发射口偏移 Y',
    );
    const railWeapon = catalog.findWeapon('weapon-cannon-rail');
    assert.ok(railWeapon);
    assert.equal(railWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(
        Object.keys(railWeapon.visual.directionFrames).length,
        8,
    );
    assert.equal(
        Object.keys(railWeapon.visual.directionMuzzleOffsets).length,
        8,
    );
    closeTo(
        railWeapon.visual.directionMuzzleOffsets.S.y,
        -182.36,
        '磁轨炮 S 炮口偏移 Y',
    );
    const flameWeapon = catalog.findWeapon('weapon-flame-bellows');
    assert.ok(flameWeapon);
    assert.equal(flameWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(
        Object.keys(flameWeapon.visual.directionFrames).length,
        8,
    );
    assert.equal(
        Object.keys(flameWeapon.visual.directionMuzzleOffsets).length,
        8,
    );
    closeTo(
        flameWeapon.visual.directionMuzzleOffsets.S.y,
        -169.44,
        '喷火器 S 喷口偏移 Y',
    );
    const laserWeapon = catalog.findWeapon('weapon-laser-helix');
    assert.ok(laserWeapon);
    assert.equal(laserWeapon.visual.renderMode, 'EIGHT_DIR');
    assert.equal(
        Object.keys(laserWeapon.visual.directionFrames).length,
        8,
    );
    assert.equal(
        Object.keys(laserWeapon.visual.directionMuzzleOffsets).length,
        8,
    );
    closeTo(laserWeapon.visual.pivot.x, 0.5, '激光炮枢轴 X');
    closeTo(laserWeapon.visual.pivot.y, 0.5, '激光炮枢轴 Y');
    closeTo(
        laserWeapon.visual.directionMuzzleOffsets.S.x,
        -1.21,
        '激光炮 S 炮口偏移 X',
    );
    closeTo(
        laserWeapon.visual.directionMuzzleOffsets.S.y,
        -158.18,
        '激光炮 S 炮口偏移 Y',
    );
    const resourcePath = (runtimePath) => path.join(
        projectRoot,
        'assets/resources',
        `${runtimePath}.png`,
    );
    const runtimePaths = [
        ...catalog.allArmors.flatMap((item) => [
            item.visual.displaySouth,
            item.visual.eightDirectionAtlas,
            ...Object.values(item.visual.directionFrames),
        ]),
        ...catalog.allWeapons.flatMap((item) => (
            item.visual.renderMode === 'EIGHT_DIR'
                ? [
                    item.visual.southSprite,
                    item.visual.eightDirectionAtlas,
                    ...Object.values(item.visual.directionFrames),
                ]
                : [item.visual.southSprite]
        )),
    ];
    assert.equal(runtimePaths.length, 120);
    assert.equal(new Set(runtimePaths).size, 115);
    for (const runtimePath of runtimePaths) {
        assert.ok(runtimePath.startsWith('ui/'), `资源路径应位于 ui/：${runtimePath}`);
        assert.equal(
            existsSync(resourcePath(runtimePath)),
            true,
            `资源不存在：${runtimePath}`,
        );
        assert.equal(
            existsSync(`${resourcePath(runtimePath)}.meta`),
            true,
            `资源缺少 Cocos meta：${runtimePath}`,
        );
    }

    assert.deepEqual(rules.getLoadoutUpgradeCost(2), {
        targetLevel: 2,
        metal: 60,
        crystal: 0,
        calibrationChips: 1,
    });
    assert.deepEqual(rules.getLoadoutUpgradeCost(5), {
        targetLevel: 5,
        metal: 360,
        crystal: 3,
        calibrationChips: 7,
    });
    assert.deepEqual(rules.getLoadoutUpgradeCost(6), {
        targetLevel: 6,
        metal: 472,
        crystal: 3,
        calibrationChips: 8,
    });
    assert.equal(rules.getLoadoutUpgradeCost(9999)?.targetLevel, 9999);
    assert.equal(rules.getLoadoutUpgradeCost(10000), null);
    assert.equal(rules.getLoadoutSocketUnlockLevel(0), 3);
    assert.equal(rules.getLoadoutSocketUnlockLevel(1), 5);
    assert.equal(rules.getLoadoutSocketUnlockLevel(2), -1);

    const chips = rules.getLoadoutChipDefinitions();
    assert.equal(chips.length, 30);
    assert.equal(
        rules.loadoutChipsForSlot('weapon').length,
        15,
        '武器应有 3 家族 × 5 品质',
    );
    assert.equal(
        rules.loadoutChipsForSlot('armor').length,
        15,
        '装甲应有 3 家族 × 5 品质',
    );
    const chipValue = (chipId, stat) => {
        const chip = rules.getLoadoutChipDefinition(chipId);
        assert.ok(chip, `缺少 ${chipId}`);
        return chip.effects.find((effect) => effect.stat === stat)?.value;
    };
    closeTo(
        chipValue('chip-weapon-firepower-common', 'damagePercent'),
        0.05,
        '制式火力芯片',
    );
    closeTo(
        chipValue('chip-weapon-firepower-prototype', 'damagePercent'),
        0.20,
        '原型火力芯片',
    );
    closeTo(
        chipValue('chip-weapon-rate-prototype', 'fireRatePercent'),
        0.20,
        '原型射速芯片',
    );
    closeTo(
        chipValue('chip-weapon-penetration-prototype', 'penetrationFlat'),
        20,
        '原型穿甲芯片',
    );
    closeTo(
        chipValue('chip-armor-hp-prototype', 'hpPercent'),
        0.20,
        '原型耐久芯片',
    );
    closeTo(
        chipValue('chip-armor-armor-prototype', 'armorRatingFlat'),
        25,
        '原型装甲芯片',
    );
    closeTo(
        chipValue('chip-armor-energy-prototype', 'energyCapacityPercent'),
        0.25,
        '原型能源芯片',
    );
    closeTo(
        chipValue('chip-armor-energy-prototype', 'energyRegenPercent'),
        0.12,
        '原型能源芯片回复',
    );
    assert.equal(
        rules.loadoutAcceptsChip('weapon', 'chip-weapon-firepower-common'),
        true,
    );
    assert.equal(
        rules.loadoutAcceptsChip('armor', 'chip-weapon-firepower-common'),
        false,
    );
    assert.equal(
        rules.loadoutAcceptsChip('armor', 'chip-armor-hp-common'),
        true,
    );

    const basicArmor = rules.resolveLoadoutArmorStats(armor, 1);
    const basicWeapon = rules.resolveLoadoutWeaponStats(weapon, 1);
    assert.deepEqual(basicArmor, {
        maxHp: 1000,
        armorRating: 30,
        moveSpeed: 120,
        energyCapacity: 100,
        energyRegen: 12,
    });
    assert.deepEqual(basicWeapon, {
        damage: 90,
        attackInterval: 1.2,
        attackRange: 315,
        penetration: 25,
        energyCostPerShot: 20,
        projectileSpeed: 300,
        projectileRadius: 7,
    });

    const armorLevelFive = rules.resolveLoadoutArmorStats(armor, 5, [
        'chip-armor-hp-prototype',
        'chip-armor-armor-prototype',
    ]);
    assert.deepEqual(armorLevelFive, {
        maxHp: 1520,
        armorRating: 59.8,
        moveSpeed: 120,
        energyCapacity: 112,
        energyRegen: 13.44,
    });
    const energyArmor = rules.resolveLoadoutArmorStats(armor, 5, [
        'chip-armor-energy-prototype',
        'chip-armor-energy-prototype',
    ]);
    assert.deepEqual(energyArmor, {
        maxHp: 1320,
        armorRating: 34.8,
        moveSpeed: 120,
        energyCapacity: 162,
        energyRegen: 16.32,
    });

    const weaponLevelFive = rules.resolveLoadoutWeaponStats(weapon, 5, [
        'chip-weapon-firepower-prototype',
        'chip-weapon-penetration-prototype',
    ]);
    assert.deepEqual(weaponLevelFive, {
        damage: 133.2,
        attackInterval: 1.2,
        attackRange: 315,
        penetration: 48,
        energyCostPerShot: 20,
        projectileSpeed: 300,
        projectileRadius: 7,
    });
    const rapidWeapon = rules.resolveLoadoutWeaponStats(weapon, 1, [
        'chip-weapon-rate-prototype',
        'chip-weapon-rate-prototype',
    ]);
    closeTo(rapidWeapon.attackInterval, 0.86, '双射速芯片间隔');

    const prototypeArmor = {
        ...armor,
        quality: 'PROTOTYPE',
        tier: 'III',
    };
    const prototypeWeapon = {
        ...weapon,
        quality: 'PROTOTYPE',
        tier: 'III',
    };
    assert.deepEqual(
        rules.resolveLoadoutArmorStats(prototypeArmor, 6),
        {
            maxHp: 2023.74,
            armorRating: 53.02,
            moveSpeed: 180.96,
            energyCapacity: 170.4,
            energyRegen: 20.45,
        },
    );
    assert.deepEqual(
        rules.resolveLoadoutWeaponStats(prototypeWeapon, 6),
        {
            damage: 176.44,
            attackInterval: 1.2,
            attackRange: 315,
            penetration: 42.53,
            energyCostPerShot: 20,
            projectileSpeed: 300,
            projectileRadius: 7,
        },
    );

    const growth = {
        slotLevels: { armor: 5, weapon: 5 },
        itemSockets: {
            [armor.id]: [null, null],
            [weapon.id]: [null, null],
        },
    };
    const milestones = rules.resolveLoadoutMilestones(
        armor,
        weapon,
        growth,
    );
    assert.deepEqual(milestones, {
        armorTier: 5,
        weaponTier: 5,
        incomingDamageScale: 0.92,
        emergencyShieldRatio: 0.2,
        emergencyShieldSeconds: 8,
        weaponDamageScale: 1.12,
        everyNthShot: 4,
        nthShotScale: 1.6,
    });
    assert.equal(
        rules.resolveLoadoutMilestones(null, null, growth).armorTier,
        0,
    );
    assert.equal(
        rules.resolveLoadoutMilestones(null, null, growth).weaponTier,
        0,
    );

    assert.deepEqual(
        rules.validateLoadoutCompatibility(armor, weapon, basicArmor),
        [],
    );
    const heavyWeapon = {
        ...weapon,
        requiredMount: 'HEAVY',
    };
    assert.ok(
        rules.validateLoadoutCompatibility(armor, heavyWeapon, basicArmor)
            .some((issue) => issue.code === 'MOUNT_TOO_LOW'),
    );
    const energyHungryWeapon = {
        ...weapon,
        base: { ...weapon.base, energyCostPerShot: 120 },
    };
    assert.ok(
        rules.validateLoadoutCompatibility(
            armor,
            energyHungryWeapon,
            basicArmor,
        ).some((issue) => issue.code === 'ENERGY_CAPACITY_TOO_LOW'),
    );

    const wheel = catalog.findArmor('armor-wheel-dart');
    const hover = catalog.findArmor('armor-hover-kite');
    const bulwark = catalog.findArmor('armor-track-bulwark');
    const vulcan = catalog.findWeapon('weapon-autocannon-vulcan');
    const flame = catalog.findWeapon('weapon-flame-bellows');
    const missile = catalog.findWeapon('weapon-missile-swarm');
    const breaker = catalog.findWeapon('weapon-energy-breaker');
    const badger = catalog.findArmor('armor-track-badger');
    const laser = catalog.findWeapon('weapon-laser-helix');
    const rail = catalog.findWeapon('weapon-cannon-rail');
    for (const item of [
        wheel,
        hover,
        bulwark,
        vulcan,
        flame,
        missile,
        breaker,
        badger,
        laser,
        rail,
    ]) {
        assert.ok(item, '首批扩展装备缺少目录项');
        assert.equal(item.visual.assetState, 'READY');
    }
    const issueCodes = (armorItem, weaponItem) => rules
        .validateLoadoutCompatibility(
            armorItem,
            weaponItem,
            rules.resolveLoadoutArmorStats(armorItem, 1),
        )
        .map((issue) => issue.code);
    assert.deepEqual(issueCodes(wheel, vulcan), []);
    assert.deepEqual(issueCodes(wheel, flame), []);
    assert.deepEqual(issueCodes(hover, weapon), []);
    assert.deepEqual(issueCodes(bulwark, breaker), []);
    assert.deepEqual(issueCodes(badger, laser), []);
    assert.deepEqual(issueCodes(wheel, laser), []);
    assert.deepEqual(issueCodes(hover, rail), []);
    assert.ok(issueCodes(badger, rail).includes('MOUNT_TOO_LOW'));
    assert.ok(issueCodes(wheel, weapon).includes('MOUNT_TOO_LOW'));
    assert.ok(issueCodes(hover, breaker).includes('MOUNT_TOO_LOW'));
    assert.ok(issueCodes(hover, missile).includes('ENERGY_CAPACITY_TOO_LOW'));
    assert.ok(issueCodes(armor, breaker).includes('MOUNT_TOO_LOW'));
    const bipedArmor = {
        ...armor,
        movementType: 'BIPED',
        weaponMountMode: 'FIXED_EIGHT_DIR',
    };
    const unsupportedCodes = rules.validateLoadoutCompatibility(
        bipedArmor,
        weapon,
        basicArmor,
    ).map((issue) => issue.code);
    assert.ok(unsupportedCodes.includes('UNSUPPORTED_MOVEMENT_TYPE'));
    assert.ok(unsupportedCodes.includes('UNSUPPORTED_WEAPON_MOUNT_MODE'));
    assert.throws(
        () => rules.resolveLoadoutWeaponStats(
            weapon,
            1,
            ['chip-armor-hp-common'],
        ),
        /不能嵌入 weapon 装备/,
    );

    const shotFour = rules.resolveLoadoutShotDamage({
        weapon: basicWeapon,
        targetArmor: basicArmor,
        attackerMilestones: milestones,
        defenderMilestones: milestones,
        firedShotNumber: 4,
    });
    closeTo(shotFour.outgoingDamage, 161.28, '第四发强化前伤害');
    closeTo(shotFour.effectiveArmor, 5, '穿透后装甲');
    closeTo(shotFour.afterArmorDamage, 153.6, '装甲减免后伤害');
    closeTo(shotFour.finalDamage, 141.31, '复合装甲减伤后伤害');
    const shotThree = rules.resolveLoadoutShotDamage({
        weapon: basicWeapon,
        targetArmor: basicArmor,
        attackerMilestones: milestones,
        defenderMilestones: milestones,
        firedShotNumber: 3,
    });
    closeTo(shotThree.outgoingDamage, 100.8, '第三发伤害');

    console.log('两槽位装甲、武器、强化、芯片与减伤规则校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
