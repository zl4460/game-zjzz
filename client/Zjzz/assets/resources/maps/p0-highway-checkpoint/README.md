# P0-01 公路检查站

第一张正式战斗地图模板，逻辑尺寸 `2400×1350`。

## 文件

- `p0-highway-checkpoint.tmx`：Tiled 地图，包含地形、碰撞、任务标记、Prefab 标记和巡逻路线。
- `../themes/industrial-wasteland-v2/ground.jpg`：Holopix 重新生成的干净工业废土底图，只保留道路、场坪、弹坑、岩壁和排水渠。
- `p0-highway-checkpoint.runtime.json`：由 TMX 编译出的 Cocos 运行时地图数据。
- `../../../config/stages/p0-01-highway-checkpoint.json`：首关任务、敌人、奖励和世界边界。

## 地图结构

- 左下：玩家进入区。
- 中央：工业仓库、维修棚和主路交火区。
- 右中：公路检查站和侧翼绕行区。
- 右上：任务撤离区。

## 任务

1. 沿主路或左侧碎石路推进。
2. 消灭 3 波共 15 台巡逻机甲、第 3 波敌方主机甲和赤焰精英 Boss。
3. 玩家主机甲进入右上撤离区。

地图本身不包含固定三波刷怪逻辑。敌人由 Stage JSON 配置，Tiled 对象层只提供空间标记。

## 运行时导入链

1. Tiled TMX 保存 `collision / markers / navigation / routes` 等对象层。
2. `tools/maps/compile_stage_map.py` 把 TMX 和 Stage JSON 编译为
   `p0-highway-checkpoint.runtime.json`。
3. `StageAssetManager` 加载 Stage 与运行时地图，`StageManager` 校验字段和标记。
4. `MapElementView` 为 `elements` 中的每个建筑、路障和装饰物实例化独立节点；
   有 `prefab` 属性时加载预制体，没有预制体时保留可检查的配置节点。
5. `NavigationManager` 根据带 `collision: true` 的同一份元素配置建立
   24 像素 RTS 导航格，不再维护第二份建筑位置数据。
6. 地图元素带 `visible` 和 `sprite` 配置；Holopix 生成的建筑、路障和道具
   作为独立 Sprite 节点在运行时叠加，底图不重复烘焙这些物体。
7. 编队移动使用流场绕开建筑、岩壁和水渠，轨迹路点只负责巡逻。

导航调试图：`client/前端文档/holopix_sessions/p0_highway_checkpoint_nav_overlay.png`。

当前运行时地图包含 19 个元素：7 个参与碰撞的建筑/水域/岩壁，
12 个路障、闸门、塔、集装箱、燃油罐、炮塔和装饰物。其中 16 个元素
启用可见 Sprite，3 个地形碰撞元素由干净底图直接表达。修改 TMX 后重新编译，
元素数量、位置、碰撞和导航会在下一次战斗初始化时一起更新。

## 美术

当前底图来自 Holopix 画布 `https://holopix.cn/board/437707`，
模型组合为“全能编辑 V3.5 极速版 + 低清贴图复古三维”，输出 2048×1152 后
缩放到 2400×1350。底图刻意移除建筑与道具，由 12 个透明动态元素叠加。
元素源图与最终预览保存在 `client/前端文档/holopix_sessions/`。

原始生成记录：

- `p0_highway_checkpoint_map_v1.png`
- `p0_highway_checkpoint_map_v1_clean.png`
- `p0_highway_checkpoint_map_v2.png`
- `p0_highway_checkpoint_map_v3_isometric.png`
- `p0_highway_checkpoint_map_v4_2dstyle.png`
- `p0_highway_checkpoint_topdown_input.png`
- `p0_highway_checkpoint_clean_base_v2.png`
- `p0_industrial_buildings_v2.png`
- `p0_industrial_props_v2.png`
- `p0_industrial_selected_elements_v2.png`
- `p0_highway_checkpoint_dynamic_preview_v2.png`

v1/v2 是写实场景方向，v3 偏可爱卡通，v4 和官方生成器版本保留了烘焙建筑。
v2 动态元素方案改用干净底图，主路、侧翼、检查站、撤离区和水渠都被保留，
建筑与掩体全部由运行时节点表达。`WarTestView` 加载
`themes/industrial-wasteland-v2/ground`，旧 `battlefield_empty` 只作为加载失败回退。
此前 4K 画布再次生成时出现过 `/responses` 413；本轮改用 1024×576、约
60 KB 的输入图和简短描述，在同一官方模板上成功输出两张结果。

## 编辑约定

- `ground`：连续地图背景。
- `collision`：不可通行建筑、岩壁和大型掩体。
- `markers`：出生、巡逻、检查站和撤离点。
- `props`：后续替换为 Cocos Prefab 的炮塔、路障、仓库和掩体。
- `routes`：AI 巡逻和任务路线。

不要把动态机甲、弹道、特效或可破坏建筑直接烘焙到最终玩家状态层。

## 重新生成与校验

```bash
python3 client/前端文档/tools/maps/build_holopix_map_assets_v2.py
python3 client/前端文档/tools/maps/compile_stage_map.py \
  client/Zjzz/assets/resources/config/stages/p0-01-highway-checkpoint.json \
  client/Zjzz/assets/resources/maps/p0-highway-checkpoint/p0-highway-checkpoint.tmx \
  client/Zjzz/assets/resources/maps/p0-highway-checkpoint/p0-highway-checkpoint.runtime.json
node client/前端文档/tools/tests/verify_stage_navigation.mjs
```
