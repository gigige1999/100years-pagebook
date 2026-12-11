#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""百年孤独 · 立体书 —— 小红书小工具（xhs）打包脚本。

用法（项目根目录）：
    python3 packaging/build_xhs.py            # 生成 dist-xhs/ + 百年孤独-立体书-xhs.zip，并跑自检
    python3 packaging/build_xhs.py --no-zip   # 只生成目录（本地起服务调试用）

按 minitool-zip-builder 规范（zip-artifact-spec / device-capabilities / cross-platform-h5）：
  · index.html 在 zip 根目录，压缩的是目录内容而不是目录本身
  · 纯离线：去掉平台 SDK 外链，去掉 importmap（容器 CSP 不允许内联脚本），
    JS 里的裸模块名（three / papercraft/*）改写成包内相对路径
  · 脚本全部外置，无内联 <script>、无行内事件
  · viewport 带 viewport-fit=cover，安全区用 env() + fallback
  · 默认横屏：竖屏宿主由 orient.js + mobile.css 整页旋转 90°
  · 只带运行所需文件：不含 LICENSE、README、星匣清单、.DS_Store、*.map
"""
import os
import re
import shutil
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PKG = os.path.join(ROOT, "packaging", "xhs")
OUT = os.path.join(ROOT, "dist-xhs")
ZIP = os.path.join(ROOT, "百年孤独-立体书-xhs.zip")

TITLE = "百年孤独 · 立体书"
ZIP_NAME = "百年孤独-立体书-xhs.zip"

# 包内只放这些（白名单）：相对 src/ 与 lib/ 的模块，import 路径改写后才成立
SRC_FILES = sorted(f for f in os.listdir(os.path.join(ROOT, "src")) if f.endswith(".js"))
LIB_FILES = ["paperkit-2d.js", "paperkit-3d.js", "paper-motion.js", "paper-music.js", "paper-sound.js"]
VENDOR_FILES = ["three.module.js", "three.core.js"]


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


# ---------------------------------------------------------------- HTML
def build_html(src):
    h = src

    # 1) 去掉 importmap：容器不执行内联脚本，裸模块名在 JS 里改写为相对路径
    h, n = re.subn(r'\n?<!--[^\n]*-->\n?<script type="importmap">.*?</script>\n?', "\n", h, flags=re.S)
    if n == 0:
        h, n = re.subn(r'\n?<script type="importmap">.*?</script>\n?', "\n", h, flags=re.S)
    assert n == 1, "importmap not found"

    # 2) 去掉平台 SDK 外链（离线包不联网）
    h, n = re.subn(r'\n?<!--[^\n]*星匣[^\n]*-->\n?<script src="https://[^"]*sdk\.iife\.js"></script>\n?', "\n", h)
    if n == 0:
        h, n = re.subn(r'\n?<script src="https://[^"]*sdk\.iife\.js"></script>\n?', "\n", h)
    assert n == 1, "sdk script not found"

    # 3) viewport：真机安全区 + 禁缩放
    h, n = re.subn(
        r'<meta name="viewport" content="[^"]*">',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, '
        'user-scalable=no, viewport-fit=cover">',
        h,
    )
    assert n == 1, "viewport not found"

    # 4) 横屏适配样式 + 脚本（经典脚本，先于 module 执行）
    h = h.replace(
        "</head>",
        '  <link rel="stylesheet" href="./mobile.css">\n'
        '  <script src="./js/orient.js"></script>\n'
        "</head>",
    )

    # 5) 入口保持相对路径
    h = h.replace('src="./src/main.js"', 'src="./src/main.js"')
    assert "http://" not in h and "https://" not in h, "html still has external url"
    return h


# ---------------------------------------------------------------- JS
def rewrite_js(src, depth):
    """把裸模块名改成包内相对路径。depth = 文件所在的目录层级（src/ 与 lib/ 都是 1）。"""
    up = "../" * depth
    s = src.replace("from 'three'", "from '%svendor/three.module.js'" % up)
    s = s.replace('from "three"', 'from "%svendor/three.module.js"' % up)
    s = s.replace("from 'papercraft/", "from '%slib/" % up)
    s = s.replace('from "papercraft/', 'from "%slib/' % up)
    # 裸名字符串 import（import 'xxx'）
    s = s.replace("import 'three'", "import '%svendor/three.module.js'" % up)
    return s


# ---------------------------------------------------------------- 构建
def build():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(os.path.join(OUT, "js"))
    os.makedirs(os.path.join(OUT, "src"))
    os.makedirs(os.path.join(OUT, "lib"))
    os.makedirs(os.path.join(OUT, "vendor"))

    write(os.path.join(OUT, "index.html"), build_html(read(os.path.join(ROOT, "index.html"))))
    shutil.copy(os.path.join(PKG, "mobile.css"), os.path.join(OUT, "mobile.css"))
    shutil.copy(os.path.join(PKG, "orient.js"), os.path.join(OUT, "js", "orient.js"))

    for name in SRC_FILES:
        write(os.path.join(OUT, "src", name), rewrite_js(read(os.path.join(ROOT, "src", name)), 1))
    for name in LIB_FILES:
        write(os.path.join(OUT, "lib", name), rewrite_js(read(os.path.join(ROOT, "lib", name)), 1))
    for name in VENDOR_FILES:
        shutil.copy(os.path.join(ROOT, "vendor", name), os.path.join(OUT, "vendor", name))

    # zip：压缩目录内容，index.html 在根
    if os.path.exists(ZIP):
        os.remove(ZIP)
    entries = []
    for base, dirs, names in os.walk(OUT):
        dirs.sort()
        for nme in sorted(names):
            if nme == ".DS_Store":
                continue
            full = os.path.join(base, nme)
            entries.append((os.path.relpath(full, OUT).replace(os.sep, "/"), full))
    entries.sort(key=lambda t: (t[0] != "index.html", t[0]))
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for arc, full in entries:
            z.write(full, arc)
    return entries


# ---------------------------------------------------------------- 自检
ALLOWED_EXT = {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".woff", ".woff2", ".json"}
BANNED_JS = [
    (r"\bfetch\s*\(", "网络请求 fetch"),
    (r"XMLHttpRequest", "XMLHttpRequest"),
    (r"new\s+WebSocket|new\s+EventSource|new\s+RTCPeerConnection", "实时通信"),
    (r"new\s+(Shared)?Worker\s*\(", "Web Worker"),
    (r"\beval\s*\(", "eval"),
    (r"new\s+Function\s*\(", "new Function"),
    (r"WebAssembly\.", "WebAssembly"),
    (r"navigator\.clipboard", "剪贴板"),
    (r"getDisplayMedia|requestFullscreen|webkitRequestFullscreen", "全屏（容器统一管理）"),
    (r"window\.open\s*\(", "打开新窗口"),
    (r"navigator\.geolocation|DeviceMotionEvent|DeviceOrientationEvent", "定位 / 传感器"),
    (r"navigator\.serviceWorker", "Service Worker"),
]


def strip_comments(src):
    """去掉注释，但**保留换行**，这样报出来的行号和原文件对得上。

    只处理块注释与整行 // 注释：URL 里的 "//" 不能被当成注释切掉，否则外部地址会漏检。
    """
    def blank(m):
        return re.sub(r"[^\n]", " ", m.group(0))
    src = re.sub(r"/\*.*?\*/", blank, src, flags=re.S)
    src = re.sub(r"(?m)^[ \t]*//[^\n]*", blank, src)
    return src


def audit():
    fails, warns = [], []
    info = []

    with zipfile.ZipFile(ZIP) as z:
        names = z.namelist()
        info.append("zip 文件数：%d" % len(names))
        # 1 结构与类型
        if "index.html" not in names:
            fails.append("index.html 不在 zip 根目录")
        if any(n.startswith("/") or ".." in n for n in names):
            fails.append("存在绝对路径或越级路径")
        bad_ext = [n for n in names if os.path.splitext(n)[1].lower() not in ALLOWED_EXT]
        if bad_ext:
            fails.append("含不支持的文件类型：%s" % ", ".join(bad_ext[:6]))
        junk = [n for n in names if n.endswith(".map") or ".DS_Store" in n or "node_modules" in n]
        if junk:
            fails.append("含开发垃圾文件：%s" % ", ".join(junk[:6]))
        # 2 逐文件扫外部引用 / 禁用 API
        #    vendor/ 是 three.js 官方发行版：里面有大量「文档链接注释」和从不执行的
        #    FileLoader（fetch/XHR）代码路径，静态扫描必然误报；它是否真的联网由
        #    运行期检查（见 packaging/verify_xhs.py 的 CDP 网络断言）负责。
        allowed_hits = []
        for n in names:
            if not n.endswith((".html", ".css", ".js")):
                continue
            if n.startswith("vendor/"):
                continue
            raw = z.read(n).decode("utf-8", "replace")
            txt = strip_comments(raw)
            raw_lines = raw.splitlines()
            for m in re.finditer(r"https?://[^\s'\"<>)]+", txt):
                url = m.group(0)
                lineno = txt[: m.start()].count("\n")
                raw_line = raw_lines[lineno] if lineno < len(raw_lines) else ""
                # 只当字符串用（不加载）的地址，用 AUDIT_ALLOW 就地标注
                if "AUDIT_ALLOW" in raw_line:
                    allowed_hits.append("%s:%d 外部地址（AUDIT_ALLOW，仅作字符串）%s" % (n, lineno + 1, url[:48]))
                    continue
                fails.append("%s 含外部地址 %s" % (n, url[:70]))
            if n.endswith(".js"):
                for pat, label in BANNED_JS:
                    for m in re.finditer(pat, txt):
                        hit = m.group(0)
                        line = txt[: m.start()].count("\n") + 1
                        # 少数调用只在「非容器」分支里执行（容器里走不进去），文件里会用
                        # AUDIT_ALLOW <调用> 明确标注；其余一律算失败。
                        key = re.sub(r"\s*\($", "", hit.strip())
                        if ("AUDIT_ALLOW %s" % key) in raw:
                            allowed_hits.append("%s:%d %s（AUDIT_ALLOW，仅非容器分支）" % (n, line, hit))
                            continue
                        fails.append("%s:%d 使用禁用能力（%s）" % (n, line, label))
        # 3 index.html 规则
        html = z.read("index.html").decode("utf-8")
        if "<!doctype html>" not in html.lower():
            fails.append("index.html 缺 <!DOCTYPE html>")
        if 'lang="zh-CN"' not in html:
            fails.append('index.html 缺 lang="zh-CN"')
        if not re.search(r'charset\s*=\s*["\']?utf-8', html, re.I):
            fails.append("index.html 缺 charset")
        if "viewport-fit=cover" not in html:
            fails.append("viewport 缺 viewport-fit=cover")
        if "<base" in html.lower():
            fails.append("index.html 含 <base>")
        if "<iframe" in html.lower() or "<object" in html.lower():
            fails.append("index.html 含 iframe / object")
        if re.search(r'\son[a-z]+\s*=', html):
            fails.append("index.html 含行内事件")
        inline = [m for m in re.finditer(r"<script(?![^>]*\bsrc=)[^>]*>", html)]
        if inline:
            fails.append("index.html 含 %d 处内联 <script>" % len(inline))
        if 'target="_blank"' in html or "download=" in html:
            fails.append("index.html 含外链 / 下载行为")
        # 4 引用可达
        refs = re.findall(r'(?:src|href)="([^"]+)"', html)
        for r in refs:
            if r.startswith("data:"):
                continue          # data: 图片由规范允许（这里是空的 favicon 占位）
            if r.startswith(("http:", "https:", "//", "#")):
                fails.append("index.html 引用了外部资源 %s" % r)
                continue
            rel = r.lstrip("./")
            if rel and rel not in names:
                fails.append("index.html 引用的 %s 不在 zip 内" % r)
        info.append("index.html 引用：%d 处，全部在包内" % len([r for r in refs if not r.startswith(("data:", "#"))]))
        for a in allowed_hits:
            info.append("放行：" + a)
        # 5 import 图完整（裸模块名残留 = 运行时会 404）
        for n in names:
            if not n.endswith(".js"):
                continue
            txt = z.read(n).decode("utf-8", "replace")
            for m in re.finditer(r"from\s+['\"]([^'\"]+)['\"]", txt):
                spec = m.group(1)
                if not (spec.startswith("./") or spec.startswith("../")):
                    fails.append("%s 残留裸模块名 import '%s'" % (n, spec))
                    continue
                base = os.path.dirname(n)
                target = os.path.normpath(os.path.join(base, spec)).replace(os.sep, "/")
                if target not in names:
                    fails.append("%s 引用的 %s 不在 zip 内" % (n, spec))
        # 6 体积
        total = sum(zi.file_size for zi in z.infolist())
        zip_size = os.path.getsize(ZIP)
        info.append("解压后 %.2f MB / zip %.2f MB" % (total / 1048576, zip_size / 1048576))
        if total > 4 * 1048576:
            warns.append("解压后超过 4MB（规范推荐 < 2MB 的包体，WebGL 项目会大一些）")
    return fails, warns, info


def main():
    no_zip = "--no-zip" in sys.argv[1:]
    if no_zip:
        if os.path.isdir(OUT):
            shutil.rmtree(OUT)
        build.__globals__["ZIP"] = ZIP  # 保持签名
    entries = build()
    print("生成 %s：%d 个文件" % (os.path.relpath(OUT, ROOT), len(entries)))
    for arc, _ in entries:
        print("  ", arc)
    fails, warns, info = audit()
    print("\n自检：")
    for line in info:
        print("  ·", line)
    for w in warns:
        print("  ! %s" % w)
    if fails:
        print("\nFAIL（%d）：" % len(fails))
        for f in fails:
            print("  ✗", f)
        return 1
    print("\nPASS：%s（%.1f KB）" % (ZIP_NAME, os.path.getsize(ZIP) / 1024.0))
    return 0


if __name__ == "__main__":
    sys.exit(main())
