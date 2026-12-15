import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../..');
const uiRoot = path.join(root, 'Zjzz/assets/resources/ui');

const groups = [
    {
        folder: 'hero',
        config: 'hero_animations.json',
        pattern: /^[a-z0-9]+_enemy[01]_(lower|upper|core|primary|secondary|aux|shadow|boss)_\d+$/,
    },
    {
        folder: 'soldier',
        config: 'soldier_animations.json',
        pattern: /^[a-z0-9]+_enemy[01]$/,
    },
    {
        folder: 'bullet',
        config: 'bullet_animations.json',
        pattern: /^[a-z0-9]+_enemy[01]$/,
    },
    {
        folder: 'bullet_effect',
        config: 'bullet_effect_animations.json',
        pattern: /^(hit_[a-z0-9]+|glow)_enemy[01]$/,
    },
];

for (const group of groups) {
    const folder = path.join(uiRoot, group.folder);
    const config = JSON.parse(await readFile(path.join(folder, group.config), 'utf8'));
    assert.equal(config.version, '1.0.0', `${group.config} 版本错误`);
    assert.ok(['static', 'indexed'].includes(config.frameMode));
    assert.ok(existsSync(path.join(folder, `${group.folder}.pac`)));

    for (const [key, entry] of Object.entries(config.animations)) {
        assert.match(key, group.pattern, `${group.folder} 命名不符合规则: ${key}`);
        for (const [frameIndex, layout] of Object.entries(entry.textures)) {
            assert.ok(layout.sourceWidth > 0 && layout.sourceHeight > 0);
            assert.ok(layout.width > 0 && layout.height > 0);
            const stem = config.frameMode === 'static'
                ? key
                : `${key}_${frameIndex}`;
            assert.ok(
                existsSync(path.join(folder, `${stem}.png`)),
                `${group.folder} 缺少图片 ${stem}.png`,
            );
        }
        for (const state of ['idle', 'move', 'attack']) {
            const clip = entry.states[state];
            assert.ok(clip, `${key} 缺少 ${state}`);
            assert.ok(clip.frames.length > 0);
            assert.ok(clip.fps > 0);
            for (const frame of clip.frames) {
                assert.ok(
                    entry.textures[String(frame)],
                    `${key}.${state} 缺少第 ${frame} 帧裁切布局`,
                );
            }
        }
    }
}

const publicFiles = (await readdir(path.join(uiRoot, 'public')))
    .filter((name) => name.endsWith('.png'));
assert.deepEqual(
    publicFiles.sort(),
    [
        'bar_white.png',
        'bar_workshop_fill.png',
        'bar_workshop_track.png',
        'battlefield_empty.png',
        'button_amber.png',
        'button_blue.png',
        'button_coral.png',
        'button_dark.png',
        'button_workshop.png',
        'button_workshop_danger.png',
        'button_workshop_primary.png',
        'joystick_base.png',
        'joystick_thumb.png',
        'panel_alert.png',
        'panel_dark.png',
        'panel_workshop.png',
    ],
    'public 中仍有非 UI 图片',
);

console.log('四类动画配置、命名规则和独立目录校验通过');
