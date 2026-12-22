# 装甲战争项目协作说明

开始任何改动前，必须先阅读：

- `client/前端文档/开发会话交接-装甲战争-两槽位重建.md`
- `client/前端文档/两槽位装甲战斗与八方向资源规范-v0.1.md`
- `client/前端文档/UI系统完整度与缺口清单.md`
- `client/前端文档/两槽位新窗口续作与技能工作流.md`
- `client/前端文档/UI回溯验收与重做门禁-v0.1.md`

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
回写。目录现为 `p0.3`：共 5 件装甲 / 7 门武器，第二批新增履带山狸、棱镜
激光炮和蓄能磁轨炮，全部通过 Holopix 原始图门禁、透明化、八方向/枢轴图集、
自动资产校验和 Cocos 实机验收。装备按章节进度解锁；车体朝向进入受击结算；
主城奖励目录由服务端统一提供，胜利结算发放校准芯片。战斗 HUD 常驻耐久、
能量、里程碑和最近受击方向，主城/机库入口只在暂停态出现并需二次确认。
每局结算会把构筑、胜负时长、发射/耗能、空能等待、有效输出、移动和正侧背
承伤写入本地 `zjzz.battle-telemetry.v1`，用于后续平衡验收。
`analyze_loadout_p03.mjs` 与 `verify_loadout_balance.mjs` 使用真实战斗运行时
对决突击/炮兵/Boss 固定靶，门禁激光、磁轨炮和重装爆发位的职责边界。
战斗顶部/暂停控制提供 88×88 隐形触控区与 8 像素间距；机库底部主操作提升到
88 高触控区，视觉底图不随之膨胀。
芯片成长采用确定性里程碑：1-1/1-2/1-3 首通分别发每家族改良/精工/尖端芯片，
1-3 第 5 次通关发每家族原型芯片；主城预览与结算共用服务端奖励目录 `p0.4`。
旧 UI 在每个 UI/HUD 阶段节点先按 `game-ui-hud-interface-review` 做回溯验收；
整体框架不符合主流游戏习惯时必须先向用户确认重做方案，确认前不得重排或调用
Holopix UI 扩展器。当前两槽位版本回溯结论为 Needs Work、无需整套重做。
增量收口已加入真实战斗状态条、候选区两侧翻页、候选冲突摘要和正式暂停面板；
1334×750 已复验，剩余设备矩阵未完成前不得把总门禁提升为 Pass。
下一阶段是第二批实机观感打磨、激光/磁轨炮平衡实测和第三批机制型武器立项。
装甲与武器采用 Holopix 独立八方向图；不得用单张图旋转冒充八个独立方向。
轮式飞镖装甲与当前全部 7 门武器已使用独立八方向图；标准重炮测试武器、
双联火神机炮、蜂群导弹舱、破城能量炮、近距喷火器、棱镜激光炮和蓄能磁轨炮
均已切换到 `EIGHT_DIR`。武器视觉的 `renderMode`、`pivot`、`muzzleOffset`
兼容字段和连续旋转分支已经移除；装甲的 `weaponMountMode = ROTATING` 表示
非人形炮塔安装座，继续保留。
人形固定武器与行走图后续另开阶段。

最近功能提交以 `git log -5` 为准；2026-12-20/21 前置修复与 `p0.3` 批次
连续提交均在本分支。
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
