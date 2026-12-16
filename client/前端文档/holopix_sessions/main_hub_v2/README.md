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
- Nine-slice sources trim only the stretchable center. Original corner cuts,
  button strokes, highlights and the 6 px glow blur stay at their design
  pixel sizes; panel inner borders use a legible 3 px steel-cyan stroke.
  Re-scaling the whole finished image is not allowed. Sources are now
  compact while preserving that rendering: buttons 48x24, task rows 48x20,
  tabs 40x20, stage cards 48x24, panel frames 48x48, progress fills 16x12,
  glows 56x56 with 24 px borders, and solid panel fill 16x16.
- Runtime raw RGBA texture data dropped from about 1012 KiB to about 183 KiB
  (about 82 percent) after preserving those 1:1 details and moving the
  204x204 item-slot preview out of `assets/resources`.
- Supply, repair and upgrade action buttons are clean 48x48 transparent PNGs
  redrawn from scratch; the earlier dirty screenshot crops were removed.
- `main_hub_layout_preview_v2.jpg`: revised layout using task rows and runtime
  progress text instead of the earlier circular node/route decoration.
- `main_hub_layout_preview_v3.jpg`: button bases no longer contain the dark
  label recess and task rows no longer contain a colored vertical accent.
  It is the current target for the persistent right-hand mission panel:
  mission name, objective rows, progress and first-clear reward stay visible
  there. The mock's close icon is intentionally not used in Cocos because this
  panel is always available rather than a dismissible modal.
- The top command bar follows the preview layout: the player nickname is the
  large left title, `主城 / 作战指挥中心` is the subtitle, and five two-line
  blocks show command level, main progress, metal, crystal and hull
  condition. Arena rating remains in the arena panel.
- `modular_components_preview.png`: contact sheet for the modular kit.

## Reproduce

```bash
python3 client/前端文档/tools/images/build_main_hub_background_v2.py
python3 client/前端文档/tools/images/extract_main_hub_ui_kit.py
python3 client/前端文档/tools/images/build_main_hub_modular_ui.py
```
