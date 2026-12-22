# 两槽位装甲与武器独立八方向样片

更新时间：2026-12-22

本会话验证“由 Holopix 一次生成多个方向，再裁切归类”的流程。后续脚本只做
背景透明化、统一缩放、方向归类、图集拼版和炮口偏移测量，不旋转生成方向。

- 装甲：`HOLO-A3` 生成 `armor-wheel-dart-8dir.jpg`。模型的格子顺序与提示词
  罗盘位置不一致，按车头、前灯和尾灯实际朝向重新归类。
- 武器：`G2.5精绘` 生成 `weapon-cannon-rail-8dir.png`。源图自带透明背景，
  八个方向均为单根前伸炮管，生成后直接按画面方向裁切。
- 武器：`G2.5精绘` 生成 `weapon-flame-bellows-8dir.png`。八个方向均为单只
  前伸喷火喷嘴和左右对称燃料罐，保持未点火冷态。
- 武器：`G2.5精绘` 生成 `weapon-cannon-test-8dir.png`。八个方向均为单根
  前伸重炮炮管和宽厚炮口制退器，保持纵向比例一致。
- 武器：`G2.5精绘` 生成 `weapon-laser-helix-8dir.png`。八个方向均为圆底座、
  紧凑封闭机匣和单根短粗激光发射筒，镜片与指示灯保持冷态关闭。
- 武器：`G2.5精绘` 生成 `weapon-autocannon-vulcan-8dir.png`。八个方向均为
  圆底座和紧凑机匣，前端并列两根等长平行机炮炮管，背面保持封闭。
- 武器：`G2.5精绘` 生成 `weapon-missile-swarm-8dir.png`。八个方向均为圆底座、
  两座并排矩形发射舱和单列四个闭合圆形舱盖，保持冷态未发射。
- 武器：`G2.5精绘` 生成 `weapon-energy-breaker-8dir.png`。八个方向均为宽厚
  圆底座、重型中央机匣和单根前伸粗壮炮管，不带履带与能量发光。
- 重建命令：

```bash
python3 client/前端文档/tools/images/build_loadout_holopix_sheets.py
python3 client/前端文档/tools/tests/verify_loadout_assets.py
```

装甲底盘按 Holopix 工具用途测试后确认，“八方动画”仅适用于人形角色，不能用于
载具或武器。本会话只使用普通图片生成。
