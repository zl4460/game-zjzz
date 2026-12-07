import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-combat-assets-'));
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';

try {
    const configPath = path.join(
        projectRoot,
        'assets/resources/config/unit-combat.p0.json',
    );
    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    assert.equal(config.version, 'p0.1');
    for (const faction of ['PLAYER', 'ENEMY']) {
        assert.ok(config.commanders[faction]?.muzzles);
        assert.ok(Number.isFinite(config.commanders[faction]?.hitPoint?.x));
        assert.ok(Number.isFinite(config.commanders[faction]?.hitPoint?.y));
    }
    for (const role of ['ASSAULT', 'CANNON', 'MISSILE', 'LASER']) {
        assert.ok(config.minions[role]?.muzzles);
        assert.ok(Number.isFinite(config.minions[role]?.hitPoint?.x));
    }
    assert.ok(config.boss?.muzzles);

    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/managers/WeaponCatalog.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });
    const require = createRequire(import.meta.url);
    const { WEAPONS } = require(path.join(output, 'managers/WeaponCatalog.js'));
    const expected = {
        BULLET: 'bullet',
        SHELL: 'shell',
        MISSILE: 'missile',
        LASER: 'laser',
        ENERGY: 'energy',
        FLAME: 'flame',
    };
    for (const [kind, file] of Object.entries(expected)) {
        assert.equal(WEAPONS[kind].soundPath, `audio/weapons/${file}`);
        const audioPath = path.join(
            projectRoot,
            `assets/resources/audio/weapons/${file}.mp3`,
        );
        assert.ok(existsSync(audioPath), `缺少 ${file}.mp3`);
        assert.ok(statSync(audioPath).size > 1000, `${file}.mp3 文件为空`);
    }

    console.log('单位战斗坐标与六类武器音效配置校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
