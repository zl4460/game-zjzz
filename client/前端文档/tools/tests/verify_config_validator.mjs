import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
    mkdtempSync,
    readFileSync,
    rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const clientRoot = path.resolve(import.meta.dirname, '../../..');
const projectRoot = path.join(clientRoot, 'Zjzz');
const compiler = process.env.COCOS_TSC
    ?? '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc';
const output = mkdtempSync(path.join(tmpdir(), 'zjzz-config-test-'));

try {
    execFileSync(process.execPath, [
        compiler,
        path.join(projectRoot, 'assets/scripts/utils/ConfigValidator.ts'),
        '--module',
        'commonjs',
        '--target',
        'es2020',
        '--skipLibCheck',
        '--outDir',
        output,
    ], { stdio: 'inherit' });

    const require = createRequire(import.meta.url);
    const {
        ConfigValidationError,
        ConfigValidator,
    } = require(path.join(output, 'utils/ConfigValidator.js'));
    const catalog = JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/config/parts.p0.json'),
        'utf8',
    ));

    assert.equal(ConfigValidator.validatePartCatalog(catalog).parts.length, 26);
    const runtimeCatalog = JSON.parse(readFileSync(
        path.join(projectRoot, 'assets/resources/config/parts.p0.json'),
        'utf8',
    ));
    const serverCatalog = JSON.parse(readFileSync(
        path.resolve(
            projectRoot,
            '../../server/ZjzzServer/src/main/resources/content/parts.p0.json',
        ),
        'utf8',
    ));
    assert.deepEqual(runtimeCatalog, catalog, '运行资源与客户端部件目录必须一致');
    assert.deepEqual(serverCatalog, catalog, '服务端部件目录必须与客户端一致');

    const duplicate = structuredClone(catalog);
    duplicate.parts[1].id = duplicate.parts[0].id;
    assert.throws(
        () => ConfigValidator.validatePartCatalog(duplicate),
        (error) => error instanceof ConfigValidationError
            && error.issues.some((issue) => issue.includes('id 重复')),
    );

    const missing = structuredClone(catalog);
    delete missing.parts[0].mass;
    missing.parts[2].armor = Number.NaN;
    assert.throws(
        () => ConfigValidator.validatePartCatalog(missing),
        (error) => error instanceof ConfigValidationError
            && error.issues.some((issue) => issue.includes('mass'))
            && error.issues.some((issue) => issue.includes('armor')),
    );

    const invalidWeapon = structuredClone(catalog);
    delete invalidWeapon.parts.find(
        (part) => part.category === 'WEAPON',
    ).weaponType;
    assert.throws(
        () => ConfigValidator.validatePartCatalog(invalidWeapon),
        (error) => error instanceof ConfigValidationError
            && error.issues.some((issue) => issue.includes('weaponType')),
    );

    const invalidRarity = structuredClone(catalog);
    invalidRarity.parts[0].quality = 'LEGENDARY';
    invalidRarity.parts[1].tier = 'IV';
    assert.throws(
        () => ConfigValidator.validatePartCatalog(invalidRarity),
        (error) => error instanceof ConfigValidationError
            && error.issues.some((issue) => issue.includes('quality'))
            && error.issues.some((issue) => issue.includes('tier')),
    );

    console.log('部件配置运行时校验通过：正常、重复 ID、缺失字段、武器槽位及品质等阶均符合预期');
} finally {
    rmSync(output, { recursive: true, force: true });
}
