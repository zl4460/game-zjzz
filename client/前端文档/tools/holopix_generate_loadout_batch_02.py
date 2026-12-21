#!/usr/bin/env python3
"""Generate batch-02 loadout candidates through the existing Holopix Chrome tab."""

from __future__ import annotations

import json
import re
import ssl
import sys
import time
import urllib.request
from pathlib import Path

import websocket


ITEMS = (
    ("weapon-laser-helix-south", "武器：棱镜激光炮"),
    ("weapon-cannon-rail-south", "武器：蓄能磁轨炮"),
    ("armor-track-badger-south", "装甲：履带山狸装甲"),
)

SCRIPT_DIR = Path(__file__).resolve().parent
DOCS_ROOT = SCRIPT_DIR.parent
SESSION_ROOT = DOCS_ROOT / "holopix_sessions" / "loadout_batch_02"
PROMPT_PATH = SESSION_ROOT / "prompts.md"
OUTPUT_ROOT = SESSION_ROOT / "raw"


def parse_prompts(markdown: str) -> dict[str, str]:
    prompts: dict[str, str] = {}
    for section in re.split(r"^## ", markdown, flags=re.MULTILINE)[1:]:
        lines = section.splitlines()
        if not lines:
            continue
        heading = lines[0].strip()
        match = re.search(r"```text\s*\n(.*?)\n```", section, flags=re.DOTALL)
        if match:
            prompts[heading] = match.group(1).strip()
    return prompts


def find_holopix_target() -> dict:
    with urllib.request.urlopen("http://127.0.0.1:9222/json/list", timeout=5) as response:
        targets = json.load(response)
    for target in targets:
        if target.get("type") == "page" and "holopix.cn" in target.get("url", ""):
            return target
    raise RuntimeError("未找到已登录的 Holopix 页面")


class CdpSession:
    def __init__(self, target: dict):
        self.socket = websocket.create_connection(
            target["webSocketDebuggerUrl"],
            timeout=30,
        )
        self.request_id = 0

    def close(self) -> None:
        self.socket.close()

    def command(self, method: str, params: dict | None = None) -> dict:
        self.request_id += 1
        request_id = self.request_id
        self.socket.send(json.dumps({
            "id": request_id,
            "method": method,
            "params": params or {},
        }))
        while True:
            message = json.loads(self.socket.recv())
            if message.get("id") != request_id:
                continue
            if "error" in message:
                raise RuntimeError(message["error"])
            return message.get("result", {})

    def evaluate(self, expression: str):
        result = self.command("Runtime.evaluate", {
            "expression": expression,
            "returnByValue": True,
            "awaitPromise": True,
            "userGesture": True,
        })
        if result.get("exceptionDetails"):
            details = result["exceptionDetails"]
            raise RuntimeError(
                details.get("exception", {}).get("description")
                or details.get("text")
                or "Holopix 页面脚本执行失败"
            )
        return result.get("result", {}).get("value")


def read_page_state(cdp: CdpSession) -> dict:
    return cdp.evaluate(r"""(() => {
        const editor = document.querySelector('.prompt-editor');
        const button = document.querySelector('.generate_btn');
        const results = [...document.querySelectorAll('img.result-image__img')];
        const selectedModel = [
            ...document.querySelectorAll(
                '.work-detail-record-tag-row__item, .cd-lora-card__cover'
            )
        ].map((node) => node.innerText || node.getAttribute('alt') || '').join(' | ');
        return {
            editorFound: Boolean(editor),
            generateFound: Boolean(button),
            model: selectedModel,
            resultSrcs: results.map((node) => node.src.split('?')[0]),
        };
    })()""")


def set_prompt(cdp: CdpSession, prompt: str) -> dict:
    encoded = json.dumps(prompt, ensure_ascii=False)
    return cdp.evaluate(f"""(() => {{
        const editor = document.querySelector('.prompt-editor');
        if (!editor) return {{ edited: false, length: 0 }};
        editor.focus();
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(editor);
        selection.removeAllRanges();
        selection.addRange(range);
        document.execCommand('insertText', false, {encoded});
        editor.dispatchEvent(new InputEvent('input', {{
            bubbles: true,
            inputType: 'insertText',
            data: {encoded},
        }}));
        return {{
            edited: editor.innerText.trim().length > 0,
            length: editor.innerText.trim().length,
        }};
    }})()""")


def click_generate(cdp: CdpSession) -> bool:
    return bool(cdp.evaluate(r"""(() => {
        const button = document.querySelector('.generate_btn');
        if (!button || button.disabled) return false;
        button.click();
        return true;
    })()"""))


def clear_reference(cdp: CdpSession) -> bool:
    return bool(cdp.evaluate(r"""(() => {
        const button = document.querySelector('.cd-ref-remove');
        if (!button) return false;
        button.click();
        return true;
    })()"""))


def result_state(cdp: CdpSession) -> dict:
    return cdp.evaluate(r"""(() => {
        const results = [...document.querySelectorAll('img.result-image__img')];
        const button = document.querySelector('.generate_btn');
        return {
            results: results.map((node) => ({
                src: node.src.split('?')[0],
                width: node.naturalWidth,
                height: node.naturalHeight,
            })),
            buttonText: button ? button.innerText.trim() : '',
            disabled: button ? Boolean(button.disabled) : true,
            pageText: document.body.innerText.slice(-3000),
        };
    })()""")


def wait_for_result(
    cdp: CdpSession,
    previous_srcs: set[str],
    slug: str,
) -> tuple[str, str]:
    started_at = time.monotonic()
    last_state: dict = {}
    last_progress = -1
    while time.monotonic() - started_at < 240:
        time.sleep(2.5)
        last_state = result_state(cdp)
        fresh = [
            result
            for result in last_state.get("results", [])
            if result.get("src") not in previous_srcs
            and result.get("width", 0) > 0
        ]
        if fresh and not last_state.get("disabled", True):
            result = fresh[-1]
            return result["src"], f'{result["width"]}×{result["height"]}'
        text = last_state.get("pageText", "")
        if any(token in text for token in ("生成失败", "算力不足", "违规")):
            raise RuntimeError(f"{slug} Holopix 返回错误：{text[-300:]}")
        elapsed = int(time.monotonic() - started_at)
        progress = elapsed // 30
        if progress != last_progress:
            last_progress = progress
            print(
                f"[{slug}] generating · {elapsed}s · "
                f"button={last_state.get('buttonText', '')}",
                flush=True,
            )
    raise RuntimeError(
        f"{slug} 等待生成超时 · button={last_state.get('buttonText', '')}"
    )


def download(url: str) -> bytes:
    request = urllib.request.Request(url)
    context = ssl._create_unverified_context()
    with urllib.request.urlopen(request, timeout=60, context=context) as response:
        return response.read()


def main() -> int:
    args = sys.argv[1:]
    dry_run = "--dry-run" in args
    variants = 1
    start_variant = 1
    requested: list[str] = []
    index = 0
    while index < len(args):
        arg = args[index]
        if arg == "--variants":
            index += 1
            if index >= len(args):
                raise SystemExit("--variants 需要正整数")
            variants = int(args[index])
        elif arg == "--start-variant":
            index += 1
            if index >= len(args):
                raise SystemExit("--start-variant 需要正整数")
            start_variant = int(args[index])
        elif not arg.startswith("--"):
            requested.append(arg)
        index += 1
    if variants < 1 or variants > 4:
        raise SystemExit("--variants 必须在 1～4 之间")
    if start_variant < 1:
        raise SystemExit("--start-variant 必须大于 0")

    known = {slug for slug, _ in ITEMS}
    unknown = [slug for slug in requested if slug not in known]
    if unknown:
        raise SystemExit(f"未知批次资源：{', '.join(unknown)}")
    if not requested:
        raise SystemExit(
            "用法：holopix_generate_loadout_batch_02.py <slug>... "
            "[--variants N] [--dry-run]"
        )

    prompts = parse_prompts(PROMPT_PATH.read_text(encoding="utf-8"))
    targets = [(slug, heading) for slug, heading in ITEMS if slug in requested]
    for slug, heading in targets:
        prompt = prompts.get(heading)
        if not prompt:
            raise RuntimeError(f"提示词缺失：{slug} -> {heading}")
        if dry_run:
            print(
                f"{slug}: {len(prompt)} chars × {variants} candidates"
                f" from c{start_variant}"
            )
    if dry_run:
        return 0

    target = find_holopix_target()
    cdp = CdpSession(target)
    try:
        OUTPUT_ROOT.mkdir(parents=True, exist_ok=True)
        initial = read_page_state(cdp)
        if "HOLO-A3" not in initial.get("model", ""):
            raise RuntimeError(
                f"当前 Holopix 模型不是 HOLO-A3：{initial.get('model')}"
            )
        if not initial.get("editorFound") or not initial.get("generateFound"):
            raise RuntimeError("Holopix 提示词输入框或生成按钮不可用")
        if clear_reference(cdp):
            time.sleep(0.5)
            if read_page_state(cdp).get("editorFound") is not True:
                raise RuntimeError("移除参考图后提示词输入框不可用")

        for slug, heading in targets:
            prompt = prompts[heading]
            for variant in range(start_variant, start_variant + variants):
                label = f"{slug}-c{variant}"
                before = read_page_state(cdp)
                editor = set_prompt(cdp, prompt)
                if not editor.get("edited") or editor.get("length", 0) < 200:
                    raise RuntimeError(f"{label} 提示词写入失败")
                if not click_generate(cdp):
                    raise RuntimeError(f"{label} 生成按钮不可点击")
                result_src, dimensions = wait_for_result(
                    cdp,
                    set(before.get("resultSrcs") or []),
                    label,
                )
                image_bytes = download(result_src)
                output_path = OUTPUT_ROOT / f"{label}.jpg"
                output_path.write_bytes(image_bytes)
                print(
                    f"[{label}] {dimensions} · {len(image_bytes)} bytes · "
                    f"{output_path}",
                    flush=True,
                )
                time.sleep(1.5)
    finally:
        cdp.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
