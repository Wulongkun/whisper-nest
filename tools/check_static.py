#!/usr/bin/env python3
"""Lightweight static checks for the mini program (no WeChat DevTools required)."""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MP = ROOT / "miniprogram"
CF = ROOT / "cloudfunctions"

errors = []
warnings = []


def check_json_files():
    for path in list(ROOT.glob("*.json")) + list(MP.rglob("*.json")) + list(CF.rglob("*.json")):
        if "node_modules" in path.parts:
            continue
        try:
            json.loads(path.read_text(encoding="utf-8-sig"))
        except Exception as exc:
            errors.append(f"JSON invalid: {path.relative_to(ROOT)}: {exc}")


def check_js_syntax():
    for path in list(MP.rglob("*.js")) + list(CF.rglob("*.js")) + list((ROOT / "tools").glob("*.py")):
        if path.suffix != ".js" or "node_modules" in path.parts:
            continue
        result = subprocess.run(["node", "--check", str(path)], capture_output=True, text=True)
        if result.returncode != 0:
            errors.append(f"JS syntax error: {path.relative_to(ROOT)}\n{result.stderr.strip()}")


def check_wxml(path):
    text = path.read_text(encoding="utf-8")
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    tokens = re.findall(r"<(/?)([A-Za-z][\w-]*)([^>]*)>", text)
    stack = []
    void_tags = {"image", "input", "textarea", "icon", "progress", "slider", "switch", "checkbox", "radio", "import", "include"}
    for closing, tag, attrs in tokens:
        self_closing = attrs.rstrip().endswith("/")
        if closing:
            if not stack or stack[-1][0] != tag:
                errors.append(f"WXML tag mismatch in {path.relative_to(ROOT)}: unexpected </{tag}> (stack: {[t for t, _ in stack[-3:]]})")
                return
            stack.pop()
        elif self_closing or tag in void_tags:
            continue
        else:
            stack.append((tag, attrs))
    if stack:
        errors.append(f"WXML unclosed tags in {path.relative_to(ROOT)}: {[t for t, _ in stack]}")
    # detect common typo namespaces
    for m in re.finditer(r"\b([a-z]{2,}):(if|elif|else|for|key|for-item|for-index)\b", text):
        if m.group(1) != "wx":
            errors.append(f"WXML typo namespace '{m.group(1)}:' in {path.relative_to(ROOT)}")
    # static asset references
    for ref in re.findall(r'src="(/assets/[^"{}]+)"', text):
        if not (MP / ref.lstrip("/")).exists():
            errors.append(f"Missing asset referenced in {path.relative_to(ROOT)}: {ref}")


def check_wxss(path):
    text = path.read_text(encoding="utf-8")
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    depth = 0
    for i, ch in enumerate(text):
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth < 0:
                errors.append(f"WXSS extra closing brace in {path.relative_to(ROOT)} near char {i}")
                return
    if depth != 0:
        errors.append(f"WXSS unbalanced braces in {path.relative_to(ROOT)}: depth={depth}")


def check_wxml_expressions():
    expressions = []
    for path in MP.rglob("*.wxml"):
        text = path.read_text(encoding="utf-8")
        text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
        for match in re.finditer(r"\{\{(.*?)\}\}", text, flags=re.S):
            expressions.append([path.relative_to(ROOT).as_posix(), match.group(1).strip()])
    script = (
        "const list=JSON.parse(require('fs').readFileSync(0,'utf8'));"
        "const bad=[];"
        "for(const [file,expr] of list){try{new Function('scope','with(scope){return ('+expr+');}');}"
        "catch(err){bad.push(file+' :: '+expr+' -> '+err.message);}}"
        "console.log(JSON.stringify(bad));"
    )
    result = subprocess.run(
        ["node", "-e", script],
        input=json.dumps(expressions),
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        errors.append(f"WXML expression checker failed: {result.stderr.strip()}")
        return
    for item in json.loads(result.stdout.strip() or "[]"):
        errors.append(f"WXML expression syntax error: {item}")


def check_assets():
    assets = {p.relative_to(MP).as_posix().lstrip("/") for p in (MP / "assets").rglob("*.png")}
    for key in ["bear", "bunny", "cat", "chick", "fox", "frog"]:
        need = f"assets/avatars/avatar-{key}.png"
        if need not in assets:
            errors.append(f"Missing avatar asset: {need}")
    for key in ["sweet", "love", "warm", "miss", "sunny", "night", "cheer"]:
        need = f"assets/moods/mood-{key}.png"
        if need not in assets:
            errors.append(f"Missing mood asset: {need}")
    used = set()
    for path in list(MP.rglob("*.wxml")) + list(MP.rglob("*.js")) + list(MP.rglob("*.wxss")):
        text = path.read_text(encoding="utf-8")
        for m in re.findall(r"/assets/[A-Za-z0-9_\-/]+\.png", text):
            used.add(m.lstrip("/"))
    for ref in sorted(used):
        if ref not in assets:
            errors.append(f"Missing referenced asset: {ref}")
    unused = sorted(a for a in assets if a not in used and not a.startswith("assets/avatars/") and not a.startswith("assets/moods/"))
    if unused:
        warnings.append("Unused assets: " + ", ".join(unused))


def check_pages():
    app = json.loads((MP / "app.json").read_text(encoding="utf-8"))
    for page in app["pages"]:
        for ext in (".js", ".json", ".wxml", ".wxss"):
            if not (MP / (page + ext)).exists():
                errors.append(f"Missing page file: {page}{ext}")
    for path in (MP / "components").rglob("*.json"):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            for comp in (data.get("usingComponents") or {}).values():
                target = MP / comp.lstrip("/")
                if not any((target.parent / (target.name + ext)).exists() for ext in (".js", ".json", ".wxml", ".wxss")):
                    # usingComponents path may point to folder/index or folder
                    if not (MP / comp.lstrip("/") / "index.js").exists() and not Path(str(target) + ".js").exists():
                        errors.append(f"Missing component for {path.relative_to(ROOT)}: {comp}")
        except Exception:
            pass


def main():
    check_json_files()
    check_js_syntax()
    for path in MP.rglob("*.wxml"):
        check_wxml(path)
    check_wxml_expressions()
    for path in MP.rglob("*.wxss"):
        check_wxss(path)
    check_assets()
    check_pages()
    for w in warnings:
        print("WARN:", w)
    if errors:
        for e in errors:
            print("ERROR:", e)
        print(f"\n{len(errors)} error(s)")
        sys.exit(1)
    print("Static checks passed.")


if __name__ == "__main__":
    main()
