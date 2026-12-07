import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-projectile-test-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/BattleManager.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { BattleManager } = require(path.join(output, 'managers/BattleManager.js'));
    const { WeaponCatalog } = require(path.join(output, 'managers/WeaponCatalog.js'));
    assert.equal(WeaponCatalog.get('BULLET').projectileSpeed, 360);
    assert.equal(WeaponCatalog.get('SHELL').projectileSpeed, 300);
    assert.equal(WeaponCatalog.get('MISSILE').projectileSpeed, 120);
    assert.ok(
        WeaponCatalog.get('MISSILE').projectileMaxSpeed
            > WeaponCatalog.get('MISSILE').projectileSpeed,
        '导弹必须有独立最高速度',
    );
    assert.ok(
        WeaponCatalog.get('MISSILE').projectileAcceleration > 0,
        '导弹必须配置正向加速度',
    );
    assert.equal(WeaponCatalog.get('LASER').projectileSpeed, 2400);
    assert.ok(
        WeaponCatalog.get('LASER').maxAge >= 0.8,
        '激光可见时间至少保持 800 毫秒',
    );
    assert.ok(
        WeaponCatalog.get('LASER').projectileSpeed > WeaponCatalog.get('MISSILE').projectileSpeed * 3,
        '激光速度应明显高于普通弹药',
    );
    for (const kind of ['BULLET', 'SHELL', 'MISSILE', 'LASER', 'ENERGY', 'FLAME']) {
        const visual = WeaponCatalog.get(kind).visual;
        const minimumWidth = kind === 'LASER' ? 44 : 32;
        const minimumHeight = kind === 'LASER' ? 18 : 30;
        assert.ok(
            visual.projectileWidth >= minimumWidth
                && visual.projectileHeight >= minimumHeight,
            `${kind} 弹道显示尺寸过小: ${visual.projectileWidth}x${visual.projectileHeight}`,
        );
    }
    const battle = new BattleManager('STRESS');
    const peak = {
        BULLET: 0,
        SHELL: 0,
        MISSILE: 0,
        LASER: 0,
        ENERGY: 0,
        FLAME: 0,
        TOTAL: 0,
    };
    let muzzleEvents = 0;
    for (let tick = 0; tick < 15 * 30; tick += 1) {
        const events = battle.update(1 / 15);
        muzzleEvents += events.filter((event) => event.type === 'MUZZLE').length;
        const projectiles = battle.battlefield.projectiles;
        peak.TOTAL = Math.max(peak.TOTAL, projectiles.length);
        for (const kind of ['BULLET', 'SHELL', 'MISSILE', 'LASER', 'ENERGY', 'FLAME']) {
            peak[kind] = Math.max(
                peak[kind],
                projectiles.filter((projectile) => projectile.kind === kind).length,
            );
        }
    }

    console.log('弹道峰值明细', peak, '炮口事件', muzzleEvents);
    assert.ok(peak.ENERGY >= 1, '玩家主机甲应生成大口径能量弹');
    assert.ok(peak.FLAME >= 1, '敌方主机甲应生成火焰弹');
    assert.ok(peak.BULLET >= 4, `普通子弹数量不足: ${peak.BULLET}`);
    assert.ok(peak.SHELL >= 2, `炮弹数量不足: ${peak.SHELL}`);
    assert.ok(peak.MISSILE >= 1, `导弹数量不足: ${peak.MISSILE}`);
    assert.ok(peak.LASER >= 1, `激光数量不足: ${peak.LASER}`);
    assert.ok(peak.TOTAL <= 256, `同时活动弹道超过对象池容量: ${peak.TOTAL}`);
    assert.ok(muzzleEvents > 100, `炮口事件数量不足: ${muzzleEvents}`);
    console.log(
        `弹道流量校验通过：峰值 ${peak.TOTAL}，`
        + `BULLET ${peak.BULLET} / SHELL ${peak.SHELL} / MISSILE ${peak.MISSILE}`
        + ` / LASER ${peak.LASER} / ENERGY ${peak.ENERGY} / FLAME ${peak.FLAME}，`
        + `炮口事件 ${muzzleEvents}`,
    );
} finally {
    rmSync(output, { recursive: true, force: true });
}
