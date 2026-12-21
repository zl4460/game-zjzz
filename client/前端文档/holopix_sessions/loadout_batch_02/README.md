# 两槽位装备第二批 Holopix 会话

更新时间：2026-12-21

本批对应目录 `p0.3`，正式引入：

- `armor-track-badger`：履带山狸装甲，接受源图 `raw/armor-track-badger-south-c8.jpg`。
- `weapon-laser-helix`：棱镜激光炮，接受源图 `raw/weapon-laser-helix-south-c6.jpg`。
- `weapon-cannon-rail`：蓄能磁轨炮，接受源图 `raw/weapon-cannon-rail-south-c6.jpg`。

本批共生成 20 张候选：

- 激光 6 张，第 6 张 `ACCEPT`。
- 磁轨炮 6 张，第 6 张 `ACCEPT`。
- 履带山狸 8 张，第 8 张 `ACCEPT`。

每张原始图均在 `critiques/round-1/` 下有独立 Markdown 和带 SHA-256 的 JSON
评审。失败候选保留在 `raw/`，不进入透明化或正式目录。

## 关键生成经验

Holopix 页面会保留上一轮的“原图参考”。本批前 6 张底盘中，参考图仍是一把
带轮组的长炮，因此模型持续生成“底盘 + 炮管/机械臂”的混合体；第 1～6 张
全部未采用。生成器新增 `clear_reference`，在生成前点击 `.cd-ref-remove`，
第 7、8 张才恢复为纯履带空炮座。

后续批次必须在生成前确认 `.cd-ref-remove` 不存在或已执行，否则不能开始
候选生产。

## 透明化与八方向

- 装甲以真实空炮座中心为旋转原点生成 8 方向帧和 `2048×1024` 图集。
- 武器以圆形底座中心为旋转轴，炮口朝画面正下方，不烘焙光束、火花、烟雾、
  弹丸或尾焰。
- 装甲源图使用 `clean_shadow` 遮罩参数，去除蓝灰接触阴影并补回中央空炮座
  盖板，避免旋转后产生游离阴影块。

重建命令：

```bash
python3 client/前端文档/tools/images/build_loadout_batch_assets.py --batch 02
node client/前端文档/tools/tests/verify_loadout_assets.mjs
```
