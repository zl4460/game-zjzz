# 工业废土动态地图主题 v2

本目录保存 2026-12-08 通过 Holopix 画布
`https://holopix.cn/board/437707` 实际生成的正式底图与动态元素。

## 底图

- `ground.jpg`：由 Holopix 2048×1152 输出缩放到 2400×1350。
- 只包含道路、场坪、弹坑、岩壁、排水渠和建筑地基，不包含建筑与道具。
- 供 `WarTestView` 通过
  `maps/themes/industrial-wasteland-v2/ground/spriteFrame` 加载。

## 动态元素

建筑：

- `warehouse`
- `small_warehouse`
- `repair_shed`
- `guard_tower`
- `checkpoint_gate`
- `concrete_wall`

道具：

- `road_barrier`
- `crates`
- `fuel_tank`
- `turret`
- `rock_cluster`
- `concrete_barrier`

所有 PNG 均已去除图集的白色背景、裁掉透明留白并生成 Cocos SpriteFrame meta。
`manifest.json` 记录元素到资源文件的映射。

## 运行时

`p0-highway-checkpoint.tmx` 的 `props` 和 `collision` 对象通过 `sprite`
与 `visible` 属性引用本目录。编译后的 `runtime.json` 由 `MapElementView`
在战斗初始化阶段创建独立节点；`collision: true` 的对象继续同时参与流场碰撞。

最终合成预览：

`client/前端文档/holopix_sessions/p0_highway_checkpoint_dynamic_preview_v2.png`
