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
26 个部件 Icon、512 装配 Sprite、共享运行时加载、`READY` 状态、尺寸分级
归一化、批量组合验收、服务端装配兼容校验和共享槽位 Lv.3/Lv.5 里程碑均已
完成。里程碑效果只取决于共享槽位等级，副武器和辅助槽未安装部件时不激活；
不得重新绑定到单件部件等级。机库视觉验收已完成一轮修正：全部部件统一朝右，
预览机甲挂到 `PreviewPanel/PreviewAnchor`，主武器最前、副武器在上身之后，
候选卡和冲突详情已调整。下一步是在刷新后的 1334×750 实机预览中做最终视觉
复核。以下静态动态特效已清理：炮口闪光、枪口火焰、导弹烟尾、推进喷焰和
供弹粒子不得烘焙进正式素材；`upper-command` 已改为无人指挥炮塔，旧人形胸甲
方案废弃。副武器改为机身上后侧挂点 `(40,100)`，主武器挂点 `(104,53)`。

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
