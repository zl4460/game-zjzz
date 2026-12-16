# Main Hub v2 production assets

## Generation notes

- Model: Holo A3 free canvas.
- Canvas: Holopix's `3:2` option, exported at 1344x768. The platform's
  `16:9` option actually exports 1536x640 (about 2.4:1), so it was not used
  for runtime-aligned assets.
- Style model: Holopix official `科幻机甲扁平UI界面模型`.
- Raw room plates:
  - `command_room_sandtable_raw.jpg`
  - `command_room_clean_shell_raw.jpg`
- Raw component board: `ui_kit_raw.jpg`

## Processed assets

- `main_hub_background_clean.png` / `.jpg`: clean command-room background.
  The baked sandtable miniatures were replaced with the project's existing
  1-1 top-down map, warped into the tabletop perspective. Right-side console
  monitors were dimmed so the runtime mission panel can be layered over them.
- `components/`: cropped UI components from `ui_kit_raw.jpg`.
- `main_hub_layout_preview.jpg`: non-runtime layout proof combining the clean
  background, project map, real Chinese runtime text and UI components.
- `components_modular/`: runtime-oriented modular kit with separate nine-slice
  frames, solid panel fills, 20x20 item slot, text-free progress bar pieces,
  task rows, button states, independent cyan/orange glow overlays, tabs,
  stage-card states, toast background and basic system icons.
- `main_hub_layout_preview_v2.jpg`: revised layout using task rows and runtime
  progress text instead of the earlier circular node/route decoration.
- `main_hub_layout_preview_v3.jpg`: button bases no longer contain the dark
  label recess and task rows no longer contain a colored vertical accent.
- `modular_components_preview.png`: contact sheet for the modular kit.

## Reproduce

```bash
python3 client/前端文档/tools/images/build_main_hub_background_v2.py
python3 client/前端文档/tools/images/extract_main_hub_ui_kit.py
python3 client/前端文档/tools/images/build_main_hub_modular_ui.py
```
