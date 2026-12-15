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
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-joystick-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(
            projectRoot,
            'assets/scripts/utils/DynamicJoystickModel.ts',
        ),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const { DynamicJoystickModel } = require(
        path.join(output, 'DynamicJoystickModel.js'),
    );
    const joystick = new DynamicJoystickModel();
    joystick.begin(7, { x: 260, y: -120 });
    assert.deepEqual(joystick.center, { x: 260, y: -120 });
    assert.deepEqual(joystick.direction, { x: 0, y: 0 });

    joystick.move(7, { x: 340, y: -120 }, 80, 7);
    assert.deepEqual(joystick.direction, { x: 1, y: 0 });
    assert.deepEqual(joystick.center, { x: 260, y: -120 });

    joystick.move(7, { x: 420, y: 40 }, 80, 7);
    assert.ok(Math.hypot(joystick.thumb.x, joystick.thumb.y) <= 80.001);
    assert.ok(joystick.direction.x > 0 && joystick.direction.y > 0);

    joystick.move(99, { x: -500, y: 0 }, 80, 7);
    assert.ok(joystick.direction.x > 0, '其他触摸 ID 不得改变当前方向');

    assert.equal(joystick.end(7), true);
    assert.deepEqual(joystick.direction, { x: 0, y: 0 });
    assert.equal(joystick.touchId, null);

    console.log('动态摇杆固定中心、拖拽归一化、半径限制、多点隔离和松手清零校验通过');
} finally {
    rmSync(output, { recursive: true, force: true });
}
