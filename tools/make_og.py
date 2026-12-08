import math, pathlib, sys
from PIL import Image, ImageDraw, ImageFont

# ---- ツールごとに変えるところ ----
OUT = "og.png"
NAME = ["トグルクランプ", "締圧力計算機"]
SUBTITLE = ["リンク寸法から、ハンドル角ごとの", "締圧力と操作力を求める"]
CHIPS = [["4節リンク", "仮想仕事", "死点越え"], ["締圧力 / 操作力", "カタログ値の換算"]]
FIG_W = 400
EN = "--en" in sys.argv
if EN:
    sys.argv.remove("--en")
    OUT = "og-en.png"
    NAME = ["Toggle Clamp", "Force", "Calculator"]
    SUBTITLE = ["Clamping force and handle force", "at each handle angle"]
    CHIPS = [["Four-bar linkage", "Virtual work"], ["Over-center", "Catalog conversion"]]
LABELS = {"dc": "Dead center", "f": "Clamping force", "phi": "Handle angle"} if EN else {"dc": "死点", "f": "締圧力", "phi": "ハンドル角"}


def figure(d, font):
    # 横軸はハンドル角、縦軸は締圧力。当たってから死点で最大になり、死点を越えたロック位置で少し下がる
    base, amp, x0, xd, xe = 360, 270, 90, 300, 372
    curve = [(x, amp * (1 - ((xd - x) / (xd - x0)) ** 2)) for x in range(x0, xe + 1, 2)]
    d.polygon([(x0 * K, base * K)] + [(x * K, (base - f) * K) for x, f in curve] + [(xe * K, base * K)], fill=(255, 255, 255, 34))
    d.line([(0, base * K), (x0 * K, base * K)] + [(x * K, (base - f) * K) for x, f in curve], fill=(225, 235, 246), width=4 * K, joint="curve")
    d.line([(0, base * K), (FIG_W * K, base * K)], fill=(255, 255, 255, 90), width=2 * K)
    d.line([(0, 30 * K), (0, base * K)], fill=(255, 255, 255, 90), width=2 * K)
    for y in range(46, base, 12):
        d.line([(xd * K, y * K), (xd * K, min(y + 6, base) * K)], fill=(255, 255, 255, 150), width=2 * K)
    xl, fl = curve[-1]
    r = 7
    d.ellipse([(xl - r) * K, (base - fl - r) * K, (xl + r) * K, (base - fl + r) * K], fill=(255, 255, 255))
    lf = font("Regular", 20)
    d.text((xd * K, 22 * K), LABELS["dc"], font=lf, fill=SOFT, anchor="mm")
    d.text((14 * K, 30 * K), LABELS["f"], font=lf, fill=SOFT, anchor="lt")
    d.text((FIG_W * K, (base + 16) * K), LABELS["phi"], font=lf, fill=SOFT, anchor="rt")


# ---- ここから下は QC Workbench の og 画像で共通（qc-workbench-new-tool の references/images.md） ----
REPO = pathlib.Path(__file__).resolve().parent.parent
FONT_DIRS = [pathlib.Path(sys.argv[1])] if len(sys.argv) > 1 else [pathlib.Path("C:/Windows/Fonts"), pathlib.Path.home() / ".fonts"]
FONT_FILES = {"Regular": ["BIZUDPGothic-Regular.ttf", "BIZ-UDGothicR.ttc"], "Bold": ["BIZUDPGothic-Bold.ttf", "BIZ-UDGothicB.ttc"]}
TOP, BOTTOM = (29, 92, 150), (26, 83, 136)
SOFT = (222, 232, 244)
K = 2
MARGIN, GAP = 72, 48


def font(weight, size):
    for d in FONT_DIRS:
        for name in FONT_FILES[weight]:
            path = d / name
            if not path.exists():
                continue
            for index in range(4):
                try:
                    f = ImageFont.truetype(str(path), size * K, index=index)
                except OSError:
                    break
                if f.getname()[0] == "BIZ UDPGothic":
                    return f
    sys.exit(f"BIZ UDPGothic（{weight}）が見つからない。フォントのフォルダを引数で指定する")


def main():
    W, H = 1200 * K, 630 * K
    im = Image.new("RGB", (W, H))
    g = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        g.line([(0, y), (W, y)], fill=tuple(round(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3)))

    left = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(left)
    d.text((0, 0), "QC Workbench", font=font("Regular", 28), fill=SOFT)
    y = 44
    for line in NAME:
        d.text((-2 * K, y * K), line, font=font("Bold", 66), fill=(255, 255, 255))
        y += 80
    y += 16
    for line in SUBTITLE:
        d.text((0, y * K), line, font=font("Regular", 27), fill=SOFT)
        y += 42
    y += 26
    pf = font("Regular", 22)
    for row in CHIPS:
        x = 0
        for name in row:
            w = d.textlength(name, font=pf) + 40 * K
            d.rounded_rectangle([x, y * K, x + w, (y + 46) * K], radius=23 * K, fill=(255, 255, 255, 28), outline=(255, 255, 255, 110), width=2 * K)
            d.text((x + 20 * K, (y + 9) * K), name, font=pf, fill=(255, 255, 255))
            x += w + 12 * K
        y += 56

    right = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    figure(ImageDraw.Draw(right), font)

    lb, rb = left.getbbox(), right.getbbox()
    M = MARGIN * K
    lx, ly = M - lb[0], (H - (lb[3] - lb[1])) // 2 - lb[1]
    rx, ry = W - M - rb[2], (H - (rb[3] - rb[1])) // 2 - rb[1]
    assert lb[2] + lx + GAP * K <= rb[0] + rx, "左の文字と右の図が近すぎる"
    assert ly + lb[1] >= M // 2, "上下の余白が狭すぎる"
    im.paste(left, (lx, ly), left)
    im.paste(right, (rx, ry), right)
    im.resize((1200, 630), Image.LANCZOS).save(REPO / OUT, optimize=True)
    print(f"{OUT} を書き出した")


if __name__ == "__main__":
    main()
