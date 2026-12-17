# 装甲战争项目协作说明

开始任何改动前，必须先阅读：

- `client/前端文档/开发会话交接-装甲战争-机库.md`
- `client/前端文档/机库系统设计-v0.1.md`
- `client/前端文档/UI系统完整度与缺口清单.md`

## 工作方式

- 使用中文沟通。
- 用户要求按步骤推进：每一步实现、验证、提交并推送，再进入下一步。
- 完成代码后至少运行：
  - `node "/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc" -p client/Zjzz/tsconfig.json --noEmit --skipLibCheck`
  - `cd client/Zjzz && npm run verify`
  - `cd server/ZjzzServer && /tmp/apache-maven-3.9.16/bin/mvn test`
- 只暂存本次任务文件，提交后执行 `git push origin main`。

## 不要提交

- `client/前端文档/holopix提示词.md`
- `client/前端文档/ui_concept_exploration_v2/主城概念图.jpg`
- `client/前端文档/ui_concept_exploration_v2/主城概念图1.jpg`
- `client/前端文档/ui_concept_exploration_v2/机库概念图.jpg`

## 当前阶段

机库数据闭环、六槽位共享强化、品质/等阶、芯片详情确认交互、物品/芯片
正式图标、26 个部件装配契约、共享装配视图骨架和逐件兼容设计文档已经完成。
26 个部件 Icon 已接入机库，512 装配 Sprite 也已按契约生成到正式资源目录。
下一步是让 `BattleCommander` 加载这些 Sprite、切换 `READY` 并做批量组合验收。
Lv.3/Lv.5 特殊战斗效果继续挂起，不得在机库视觉验收前启用或宣传为已生效。

## 开发服务端

本机系统 MySQL 8.4 启动异常，当前开发验收使用项目已有 H2 配置：

```bash
cd server/ZjzzServer
/tmp/apache-maven-3.9.16/bin/mvn spring-boot:run \
  -Dspring-boot.run.useTestClasspath=true \
  '-Dspring-boot.run.arguments=--spring.config.location=file:src/test/resources/application-test.yml --spring.sql.init.schema-locations=file:src/test/resources/schema-h2.sql'
```

服务端监听 `http://127.0.0.1:8080`。H2 是内存库，进程重启后数据重置。
沙箱内可能禁止监听 8080，需要在获准的外层执行环境启动。
