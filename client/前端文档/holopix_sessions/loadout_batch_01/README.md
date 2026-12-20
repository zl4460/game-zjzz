# 两槽位装备第一批 Holopix 记录

依据：`client/前端文档/两槽位首批装备扩展清单-v0.1.md`

生成参数：

- 模型：`HOLO-A3 · 科幻机甲扁平UI界面模型`
- 风格权重：`0.3`
- 比例：`1:1`
- 背景：均匀纯中灰或纯黑，便于统一透明化
- 武器原图参考：`loadout_vertical_slice/raw/weapon-cannon-test-holoa3-south.jpg`
- 武器参考权重：`0.2`，只保留独立圆形底座、朝下炮管、无底盘构图与材质

资源命名：

- 装甲：`raw/armor-wheel-dart-south.jpg`、
  `raw/armor-hover-kite-south.jpg`、
  `raw/armor-track-bulwark-south.jpg`
- 武器：`raw/weapon-autocannon-vulcan-south.jpg`、
  `raw/weapon-flame-bellows-south.jpg`、
  `raw/weapon-missile-swarm-south.jpg`、
  `raw/weapon-energy-breaker-south.jpg`

所有源图保留原始 Holopix 下载版本，最终 `512×512` 透明帧、图集、Cocos
meta 和预览图由可复用脚本生成，不直接拿带背景 JPEG 作为正式资源。

装甲先由 Holopix 生成单张严格朝下、空炮座、正俯视的平台图，再由脚本按
统一中心与像素比例旋转为八个方向，避免图像模型生成的八格视角不一致。

## 当前批次结果

- 采用的装甲源图：`armor-wheel-dart-south.jpg`、
  `armor-hover-kite-south.jpg`、`armor-track-bulwark-south.jpg`。
- 采用的武器源图：`weapon-autocannon-vulcan-south.jpg`、
  `weapon-flame-bellows-south.jpg`、`weapon-missile-swarm-south.jpg`、
  `weapon-energy-breaker-south.jpg`。
- 武器使用原图参考 `weapon-cannon-test-holoa3-south.jpg`，权重 0.2-0.4，
  以约束“只有圆形旋转底座、无底盘”的构图。
- 激光武器提示持续产生发光环、烟雾或轮式底盘，故未纳入本批次；失败源图不入库。
