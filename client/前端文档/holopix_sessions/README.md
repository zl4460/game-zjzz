# Holopix 生成记录

日期：2026-12-03  
账号状态：Holopix SVIP  
使用入口：自由画布

## 结论

本轮没有使用“八方动画”和“无限扩图”生成正式游戏资产。

- 八方动画适合后续给已完成的小兵或 Boss 做八方向展示，但当前工程只支持单朝向和武器挂点旋转。
- 无限扩图适合战场背景、宣传图和裁切补边，不适合需要严格锚点的模块 Sprite。
- 主机甲母版、六模块、小兵模板和 UI 概念图均使用自由画布生成。

## 正式候选素材

### 主机甲

- 母版与拆件总表：`main_mech_master_sheet.png`
- 拆件目录：`main_mech_parts/`
- 完整主机甲：`main_mech_parts/assembled.png`
- 六个模块：`lower.png`、`upper.png`、`core.png`、`primary.png`、`secondary.png`、`auxiliary.png`

生成参数：

- 2048×2048
- RGBA
- 透明背景
- 全能编辑 V3.5 极速版
- 2K

### 小兵

- 三种履带式小兵总表：`minion_templates_v2.png`
- 透明拆件：`minion_parts/melee.png`、`ranged.png`、`heavy.png`
- 四兵种统一风格总表：`minion_roster_v3.png`
- 四兵种最终 Sprite：`minion_assault.png`、`minion_cannon.png`、`minion_missile.png`、`minion_laser.png`

第一版 `minion_templates_v1.png` 生成了人形机甲，与主机甲的履带载具风格不一致，已废弃。

### Boss 与战斗特效

- 独立精英 Boss 原图：`boss_elite_v1.png`，透明处理后输出 192×192。
- 六类飞行弹图集：`projectile_fx_sheet_v1.png`。
- 六类命中特效图集：`hit_fx_sheet_v1.png`。
- 飞行弹和命中特效均按 3×2 固定网格裁切，生成玩家蓝色和敌方红色两个版本。

### UI

- 原始 2048×1152 概念图：`ui_concept_v2.png`
- 1334×750 游戏设计尺寸：`ui_concept_v2_1334x750.png`

第一版 `ui_concept_v1.png` 受到旧提示词污染，输出为机甲拆件图，已废弃。

## 网页操作截图

- `01-home.png`：Holopix 首页和应用中心入口
- `02-main-mech-prompt.png`：主机甲提示词
- `03-main-mech-generating.png`：生成中的网页状态
- `04-main-mech-result.png`：主机甲生成结果
- `05-ui-prompt.png`：第一次 UI 提示词
- `06-ui-prompt-clean.png`：清空污染提示词后的 UI 生成
- `07-ui-generating.png`：UI 排队和生成中的网页状态
- `08-reference-upload.png`：参考图上传后的画布
- `09-minion-prompt-v2.png`：修正后的小兵提示词
- `10-final-ui-visible.png`：生成任务结束后的 Holopix 画布，右侧创作记录同时保留 UI 与小兵结果
- `11-ui-history-selected.png`：在创作记录中定位 UI 概念图
- `12-ui-canvas-selected.png`：在网页详情中打开并检查最终 UI 概念图
- `21-model-picker.png`：HOLO 系列模型选择
- `22-a2-selected.png`：HOLO-A2 与 3D 写实场景模型权重配置
- `23-a2-battlefield-ready.png`：新战场提示词和 16:9 参数
- `24-battlefield-holo-a2-v2-result.png`：新战场生成完成
- `25-ui-model-picker.png`：重新展开 HOLO 模型系列
- `26-holo-a3-selected.png`：HOLO-A3 需要叠加风格模型
- `27-a3-ui-ready.png`：HOLO-A3、机甲扁平 UI 风格和 HUD 提示词
- `28-holo-a3-square-result.png`：第一次 UI 误用 1:1 参数的结果
- `29-holo-a3-landscape-result.png`：修正到 1344×768 后的完整 HUD
- `30-holo-a3-component-sheet-result.png`：纯 HUD 组件图集
- `31-recipe-menu.png`：在画布内查看模型配方入口
- `32-reference-uploaded-ui.png`：上传履带机甲风格参考板后的图片推词弹窗
- `33-reference-ready.png`：参考图已挂载但图片推词弹窗仍遮挡画布
- `34-holo-a3-reference-component-result.png`：参考图强约束下的组件图生成结果
- `35-empty-battlefield-holo-a2-result.png`：无单位工业废土战场底图生成完成后的画布
- `36-four-minion-roster-result.png`：四兵种量产机兵总表
- `37-elite-boss-result.png`：赤焰精英 Boss 结果
- `38-projectile-fx-result.png`：六类飞行弹图集
- `39-hit-fx-result.png`：六类命中特效图集

## HOLO-A2 / HOLO-A3 重制结论

### 战场场景

- 正式候选：`battlefield_holo_a2_v2.png`，1344×768。
- 项目尺寸版：`battlefield_holo_a2_v2_1334x750.png`，1334×750。
- 无单位底图：`empty_battlefield_holo_a2_v1.png`，1344×768；游戏内使用裁切并缩放到 1334×750 的版本。
- 模型组合：HOLO-A2 + `3D写实场景模型`，权重 0.8。
- 新图是连贯的工业废土战场，玩家蓝色履带编队与敌方红色机甲位于同一空间，已解决第一版“素材总表/设定集”问题。
- 该图是战斗场景视觉候选，不是六模块主机的严格资源母版；敌方轮廓偏人形，正式单位仍需沿用 `BattleCommander` 的履带式六模块拆分。
- 项目尺寸版从原图左侧裁切并缩放到 1334×750，已去掉右下角平台标识，画面右侧有少量损失。
- 无单位底图用于 Cocos 战场背景层；中央仍残留一个很小的维护机器轮廓，会被战斗单位覆盖，后续正式关卡底图可再次精修。

### HUD 概念

- 方形失败版：`ui_holo_a3_square_v1.jpg`，1328×1328。首次参数点击没有真正切换画幅，且出现明显现成动漫机甲特征，只保留作问题记录。
- 横屏正式候选：`ui_holo_a3_landscape_v2.jpg`，1344×768。
- 项目尺寸版：`ui_holo_a3_landscape_v2_1334x750.jpg`，1334×750。
- 模型组合：HOLO-A3 + `科幻机甲扁平UI界面模型`，风格权重 0.8。
- 横屏版的左右控制区、底部六段耐久条和右上功能按钮布局可用；但因为风格模型带出动漫头像与伪文字，不能整图贴进 Game 场景。
- 正式 Cocos UI 必须继续使用 `WarHUD.prefab`、`WarJoystick.prefab`，从概念图提炼面板、按钮、摇杆和耐久条视觉。

### 纯 UI 组件图集

- 原图：`ui_holo_a3_component_sheet_v1.jpg`，1344×768。
- 项目尺寸版：`ui_holo_a3_component_sheet_v1_1334x750.jpg`。
- 包含金属九宫格面板、按钮底色、摇杆、进度条、暂停/倍速/返回和小图标样式。
- 图中仍混入少量角色头像、武器插画和不可用字样，只能作为 prefab 美术方向与局部切图参考，使用前必须清理或重绘。

### 参考图一致性验证

- 实际上传：`style_reference_board_landscape.png`，把方形主机甲参考板居中补边到 1344×768，保证参考比例仍是横屏。
- 失败候选：`ui_holo_a3_component_sheet_v2.jpg`，1536×878。
- 实测参考图权重 `0.2` 仍会让履带主机甲主体和现成动漫元素直接占据画面，不能只靠“不要显示机甲”的提示词消除。
- 结论：HOLO 对材质和配色一致性有明显帮助，但正式系列资产应使用裁切过的纯风格色板、局部材质参考，或更低权重的参考；不要把整台机体设定板直接用于 UI 组件生成。

### 新文章功能的实际取舍

- `HOLO-A2` 用于场景资源，适合完整战场底图。
- `HOLO-A3` 用于 UI，适合 HUD 和组件设计，但必须叠加 A3 风格模型。
- 模型配方记录模型、权重和提示词，下一轮可继续沿用。
- 同一模型配方加同一参考能增强一致性；参考主体过强时会污染新题材，需要按用途准备专门的参考图。
- 八方动画和无限扩图本轮不用于正式资产。

## 官方俯视地图生成器

- 输入平面图：`p0_highway_checkpoint_topdown_input.png`，1024×576。
- 上传版：`p0_highway_checkpoint_topdown_input_upload.jpg`，约 60 KB。
- 官方参数：`V3`、`超清 4K`、`16:9`。
- 官方结果 A：`p0_highway_checkpoint_official_topdown_a.png`，4096×2304。
- 官方结果 B：`p0_highway_checkpoint_official_topdown_b.png`，4096×2304。
- 对比板：`p0_highway_checkpoint_official_topdown_comparison.png`。
- 导航层调试图：`p0_highway_checkpoint_nav_overlay.png`。
- A 保留完整的 45° 建筑体块和道路层级，作为当前 Cocos 关卡底图来源。
- B 的空地更多、相机更高，保留为备用方案。

此前 `/responses` 413 的原因是提交内容过大。把输入压到 1024×576、
约 60 KB，并使用新画布和短描述后，官方模板正常输出两张 4K 结果。
生成时会出现“处理中”和“排队中”两个任务，属于同一流程，不应重复点击。

## 后续接入

1. `aligned_*` 六模块已按 128×128 统一透明画布接入 `BattleCommander.prefab`，玩家蓝灰和敌方红灰各一套。
2. `minion_parts` 已按 64×64 底部对齐接入 `BattleMinion.prefab`，近战、远程、重装各有玩家和敌方两套帧。
3. 可重复资源生产脚本为 `tools/images/prepare_war_unit_assets.py`；修改源拆件后重新运行即可生成 PNG 与 Cocos meta。
4. UI 仍需依据 `ui_concept_v2_1334x750.png` 校正布局，再参考 `ui_holo_a3_landscape_v2_1334x750.jpg` 与组件图集统一色板和材质。
5. P0 公路检查站当前加载
   `resources/maps/p0-highway-checkpoint-2d/ground`，源图为
   `p0_highway_checkpoint_flat2d_v2.png`；旧工业底图与
   `battlefield_empty` 只作为历史候选或加载回退。
6. 预览入口直接使用 `?scene=<场景UUID>` 指定场景；`Main.scene` 的 UUID 为
   `f5d8f847-c60c-4a20-bccb-a113fe0a6c20`。

## P0 工业废土动态地图 v2

2026-12-08 在 Holopix 画布 `https://holopix.cn/board/437707` 实际完成
干净底图和两张透明元素图集生成：

- 干净底图：`p0_highway_checkpoint_clean_base_v2.png`，2048×1152。
- 建筑图集：`p0_industrial_buildings_v2.png`，2048×1152。
- 道具图集：`p0_industrial_props_v2.png`，2048×1152。
- 最终透明切图预览：`p0_industrial_selected_elements_v2.png`。
- 地图叠加预览：`p0_highway_checkpoint_dynamic_preview_v2.png`。
- Cocos 实际运行截图：`p0_highway_checkpoint_cocos_preview_v2.png`。
- 模型组合：全能编辑 V3.5 极速版 + `低清贴图复古三维`，标准 2K、16:9。

Holopix 输出的白色背景由 `tools/maps/build_holopix_map_assets_v2.py`
确定性转换为透明，最终得到 6 个建筑和 6 个道具 Sprite。它们写入
`resources/maps/themes/industrial-wasteland-v2/`，并通过 TMX 的
`sprite / visible` 属性在 `MapElementView` 中动态初始化。

## P0 Holopix Flat 2D 地图 v2 正式接入

2026-12-09 将方形 Holopix 2D 地图正式接入 Cocos 战斗：

- 源图：`p0_highway_checkpoint_flat2d_v2.png`，2048×2048。
- 运行时底图：`resources/maps/p0-highway-checkpoint-2d/ground.jpg`。
- 生产脚本：`tools/maps/build_holopix_flat2d_map.py`。
- 世界尺寸：2048×2048，与源图像素 1:1，使用跟随玩家主机甲并受边界约束的摄像机。
- 运行时渲染：Cocos `TiledMap` 组件直接加载 TMX，场景中实际存在
  `ground / collision / markers / routes / navigation` 五个图层。
- TMX 空间数据：20 个建筑、水渠、岩壁、容器和路障碰撞元素，
  16 个出生、目标、物资和路线标记。
- 渲染模式：底图 `artMode: baked`；建筑已烘焙进底图，不再叠加旧版矩形元素。
- 第一章 1-1、1-2、1-3 均使用该地图；游戏运行时直接从 TMX 对象组读取
  空间数据，runtime JSON 仅保留给纯逻辑回归和离线编译校验。
- Cocos 实际运行截图：`p0_highway_checkpoint_flat2d_v2_cocos.png`。

## P1 主城基地背景 v1

2026-12-08 在同一画布完成 P1 主城背景生成：

- 原始生成图：`p1_main_base_v1.png`，2048×1152。
- Cocos 项目尺寸：`resources/ui/MainUI/main_base.png`，1334×750。
- 模型与参数：全能编辑 V3.5 极速版、`低清贴图复古三维`、
  标准 2K、16:9。
- 画面包含中央圆形机甲升降平台、左侧维修机库、右侧指挥塔与资源仓、
  外围围墙、油罐、吊臂和通往废土探索区的公路。
- 图中不包含 UI、按钮、文字、机甲、车辆或人物，主界面面板由
  `MainUI.prefab` 独立叠加。

生成提示词核心：

```text
为《装甲战争》生成 P1 主城基地正式背景，16:9，2048×1152，
固定45度等距俯视正交视角，经典90年代RTS手绘与预渲染低多边形风格。
画面中央是带大型圆形升降平台的机库出击场，可停放履带主机甲；
左侧维修车间，右侧指挥塔与资源仓，上方一条破损公路通往废土探索区，
外围有混凝土围墙、吊臂、油罐和少量蓝橙警示灯。
画面中不要机甲、车辆、人物、UI、HUD、按钮、文字、数字、Logo、
水印、边框或素材总表。中央和下半部留出主界面面板空间。
```

## HOLO-A3 UI 模块与 MainUI v2

2026-12-08 复核了文章《Holopix自由画布 新增7大功能》和现有 HOLO 配方：

- `HOLO-A2` 面向场景、背景和游戏道具。
- `HOLO-A3` 明确面向 UI 界面和图标设计，旧配方为
  `科幻机甲扁平UI界面模型 | HOLO-A3 0.8`。
- HOLO-A3 的现有组件图包含可用的大色块、切角面板、进度条和按钮比例，
  但会带出现成 IP 角色和不可用文字，因此不能整图直接进入游戏。

MainUI v2 采用 HOLO-A3 的“深蓝科技面板 + 细蓝线框 + 橙色重点操作”视觉语言，
但界面结构全部使用 Cocos Prefab 重新实现。背景为了控制风格和可维护性，
改由 `tools/images/build_main_v2_background.py` 确定性生成
`resources/ui/MainUI/main_base_v2.png`：

- 深蓝黑几何机库和圆形升降平台。
- 中央完全留出实时主机甲站位。
- 仅保留少量导引线、蓝色灯带和橙色警示点。
- 不放写实建筑、密集地图元素、文字、按钮或伪 UI。

## 官方模板机库 UI 概念探索

2026-12-08 使用 Holopix 官方模板「生成整套界面控件」输出四套机库/装甲库
二级界面概念稿：

- A `ui_concept_exploration_v2/01-holo-command.png`：深蓝全息战术舱。
- B `ui_concept_exploration_v2/02-wasteland-workshop.png`：黄黑废土维修工坊。
- C `ui_concept_exploration_v2/03-arena-flat.png`：冰蓝白电竞卡片。
- D `ui_concept_exploration_v2/04-black-gold.png`：黑金硬核军武。
- 对比图：`ui_concept_exploration_v2/concept-sheet.png`。

官方模板生成的角色是风格占位，不能作为项目主机甲；正式机库继续使用
`BattleCommander` 六部位预制体。四套稿只确定面板比例、色彩、材质语言和信息层级。

## 官方模板主 UI 概念探索

同日使用同一官方模板重做四套真正的第一层主 UI，生成画布为
`https://holopix.cn/board/450202` 与 `https://holopix.cn/board/450238`：

- A `main_ui_concept_v1/01-holo-command-main-hub.png`：全息基地主城。
- B `main_ui_concept_v1/02-wasteland-base-overview.png`：荒原基地总览。
- C `main_ui_concept_v1/03-arena-command-center.png`：电竞战区指挥中心。
- D `main_ui_concept_v1/04-black-gold-war-room.png`：黑金夜间作战室。
- 对比图：`main_ui_concept_v1/concept-sheet.png`。

四张图均使用 2048×1152、16:9、全能编辑 V3，并关闭拆分雪碧图。画面只表现
游戏启动后的主城/任务总览，不使用机库换装、六部位装备槽或装甲库布局。

主机甲源拆件保持 1300 像素级，新增
`tools/images/prepare_main_mech_hires.py`，输出 512 画布运行时版本。
小兵不参与本次提精度。

## HOLO-A3 主城重构 v2

2026-12-15 使用 HOLO-A3 自由画布 + 官方「科幻机甲扁平UI界面模型」重做主城：

- 平台 `16:9` 档位实际输出 1536×640，本次改用 `3:2` 档位，实际输出 1344×768，
  更接近项目 1334×750 运行画幅。
- 源文件和生成说明位于 `main_hub_v2/`。
- 主背景以指挥室生成图为基础，将项目 1-1 俯视地图透视映射到中央战术桌，
  覆盖模型误生成的机甲、车辆和棋子；右侧发光屏幕区域已压暗，留给任务面板。
- `main_hub_v2/components_modular/` 将外框、纯色底板、20×20 物品格、进度条底槽/
  填充/标签牌、按钮各状态、任务行与光效拆成独立九宫格资源。
- 主城不再使用圆环节点与路线装饰，改成任务行 + 运行任务进度弹窗。
- 正式接入 `MainUI.prefab` 与 `MainApp`：主城移除大型机甲展示，机库继续使用
  六部位机甲；任务行点击后打开 `ProgressPanel`，部署按钮光效由代码独立呼吸。
