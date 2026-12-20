# 装甲战争项目协作说明

开始任何改动前，必须先阅读：

- `client/前端文档/开发会话交接-装甲战争-两槽位重建.md`
- `client/前端文档/两槽位装甲战斗与八方向资源规范-v0.1.md`
- `client/前端文档/UI系统完整度与缺口清单.md`
- `client/前端文档/两槽位新窗口续作与技能工作流.md`

仅在回看 `main` 六部位版本时，再读取：

- `client/前端文档/开发会话交接-装甲战争-机库.md`
- `client/前端文档/机库系统设计-v0.1.md`

## 工作方式

- 使用中文沟通。
- 用户要求按步骤推进：每一步实现、验证、提交并推送，再进入下一步。
- 完成代码后至少运行：
  - `node "/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/Resources/app.asar.unpacked/node_modules/typescript/bin/tsc" -p client/Zjzz/tsconfig.json --noEmit --skipLibCheck`
  - `cd client/Zjzz && npm run verify`
- `cd server/ZjzzServer && /tmp/apache-maven-3.9.9/bin/mvn test`
- 只暂存本次任务文件，提交后推送当前分支。

## 不要提交

- `client/前端文档/holopix提示词.md`
- `client/前端文档/ui_concept_exploration_v2/主城概念图.jpg`
- `client/前端文档/ui_concept_exploration_v2/主城概念图1.jpg`
- `client/前端文档/ui_concept_exploration_v2/机库概念图.jpg`

## 分支与当前阶段

- `main`：`cb2acaf`，六部位机库、26 部件、六槽位强化与芯片完整版本，
  作为历史可玩快照保留。
- 当前分支：`rebuild/weapon-armor-8dir`。
- 新分支目标：只保留一个装甲和一个武器，重建数值、强化、芯片、机库与
  八方向战斗资源。
- 当前进度：两槽位设计 v0.1、客户端/服务端新模型、纯规则、第一套资源、
  玩家主机甲战斗接入、两槽位机库和服务端权威持久化已经完成。机库只显示
  装甲/武器两个槽位、共享强化和芯片页，通过 `/api/v1/loadout/*` 读取与修改
  服务端蓝图；本地 `zjzz.loadout.v2` 仅保留最后一次服务端快照作为离线只读缓存。
  钱包和校准芯片沿用同一资源账本，六家族芯片使用独立库存，开战写入
  `loadout-2slot-v1` 权威快照。

射速/穿甲两个新芯片家族图标也已完成并接入正式路径。连接本地 H2 服务端的
Cocos 端到端验收已经完成，覆盖服务端同步、装甲/武器 Lv.3 共享强化、芯片
嵌入、重进机库恢复、两槽位开战、八方向移动与独立炮塔射击、失败结算及资源
回写。首批扩展批次已把目录升级到 `p0.2`：新增轮式轻型、悬浮标准、履带重装
3 件装甲，以及火神机炮、喷火器、蜂群导弹舱、破城能量炮 4 门武器，当前共
4 装甲 / 5 武器，全部完成透明化、枢轴、图集、兼容矩阵和实机机库检查。
下一步进入第二批资源，优先重新设计激光武器配方并继续补充武器变体。非人形
武器独立旋转；人形固定武器与行走图后续另开阶段。

最近功能基线是 `68e6a47`（后续如只有文档提交，以 `git log -3` 为准）。
新窗口先进入 `两槽位新窗口续作与技能工作流.md`：按阶段使用游戏设计、设计
评审、数值经济、UI/HUD 和视觉资产评审五个 skills，不要把技能流程当作每个
小改动的额外仪式。

## 开发服务端

本机系统 MySQL 8.4 启动异常，当前开发验收使用项目已有 H2 配置：

```bash
cd server/ZjzzServer
/tmp/apache-maven-3.9.9/bin/mvn spring-boot:run \
  -Dspring-boot.run.useTestClasspath=true \
  '-Dspring-boot.run.arguments=--spring.config.location=file:src/test/resources/application-test.yml --spring.sql.init.schema-locations=file:src/test/resources/schema-h2.sql'
```

服务端监听 `http://127.0.0.1:8080`。H2 是内存库，进程重启后数据重置。
沙箱内可能禁止监听 8080，需要在获准的外层执行环境启动。
