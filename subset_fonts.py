# -*- coding: utf-8 -*-
"""
字体瘦身脚本
1. 从网站源码（html/css/js）提取实际用到的所有字符
2. 加上常用汉字 + ASCII 可打印字符，作为保留字符集
3. 用 fontTools 对两个字体做子集化，并转成 woff2（体积最小）
"""
import os
import re
import glob
from fontTools.subset import Subsetter, Options
from fontTools.ttLib import TTFont

BASE = os.path.dirname(os.path.abspath(__file__))
FONT_DIR = os.path.join(BASE, "assets", "fonts")

def collect_used_chars():
    """从网站源码里收集所有用到的字符"""
    chars = set()
    # 读取 index.html / style.css / script.js
    for pattern in ["index.html", "style.css", "script.js"]:
        p = os.path.join(BASE, pattern)
        if os.path.exists(p):
            with open(p, "r", encoding="utf-8") as f:
                chars.update(f.read())
    return chars

def load_common_chars():
    """GB2312 一级汉字（3755 个最常用字）+ 二级常用字补充，覆盖日常 99% 场景"""
    chars = set()
    # 1. 读取 GB2312 一级汉字表（3755 字）
    p = os.path.join(BASE, "_common_chars.txt")
    if os.path.exists(p):
        with open(p, "r", encoding="utf-8") as f:
            chars.update(f.read())

    # 2. 补充 GB2312 二级里较常见的生僻字（人名/地名/网站可能用到）
    extra = "薇霓曜晖熙璀璨玲珑璞瑶瑾瑜璋璇玑昊晟睿哲岚霭霁宸旻琰琪琦翎翩跹鹭鸶鸯凰麒麟猊饕餮螭虬鲲鹏鹄鹳鹞鹘鹬鹫鹭鹚鹜鹣鹢鸾凤"
    chars.update(extra)
    return chars

def collect_ascii():
    """ASCII 可打印字符（英文、数字、标点、符号）"""
    return set(chr(c) for c in range(0x20, 0x7F))

def main():
    # 1. 汇总保留字符集
    used = collect_used_chars()
    common = load_common_chars()
    ascii_chars = collect_ascii()

    keep = used | common | ascii_chars
    # 去掉空白控制字符（不需要）
    keep = {c for c in keep if c not in ("\n", "\r", "\t", " ") or c == " "}
    # 补上空格
    keep.add(" ")

    print(f"保留字符总数: {len(keep)}")

    # 2. 对每个字体做子集化
    for fname in ["汇文明朝体.ttf", "汇文正楷.ttf"]:
        src = os.path.join(FONT_DIR, fname)
        if not os.path.exists(src):
            print(f"跳过（不存在）: {fname}")
            continue

        base_name = os.path.splitext(fname)[0]
        dst_woff2 = os.path.join(FONT_DIR, base_name + ".woff2")

        print(f"\n处理: {fname}")
        font = TTFont(src)

        # 配置子集化选项
        options = Options()
        options.flavor = "woff2"           # 输出 woff2
        options.desubroutinize = True       # 进一步压缩
        options.hinting = False             # 去掉 hinting（屏幕渲染现代浏览器不需要，能省体积）
        options.layout_features = ["*"]     # 保留所有 OpenType 特性（连字等）
        options.name_IDs = [0, 1, 2, 3, 4, 5, 6]  # 保留字体名称信息
        options.name_legacy = True
        options.name_languages = ["*"]
        options.notdef_outline = True       # 保留 .notdef

        subsetter = Subsetter(options=options)
        subsetter.populate(text="".join(sorted(keep)))
        subsetter.subset(font)

        font.save(dst_woff2)

        src_size = os.path.getsize(src)
        dst_size = os.path.getsize(dst_woff2)
        print(f"  原始: {src_size/1024/1024:.1f} MB")
        print(f"  瘦身后: {dst_size/1024/1024:.2f} MB")
        print(f"  压缩比: {dst_size/src_size*100:.1f}%")
        print(f"  输出: {dst_woff2}")

    print("\n完成！")

if __name__ == "__main__":
    main()
