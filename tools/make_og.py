from qcw_og import EN, K, SOFT, render

OUT = "og.png"
NAME = ["トグルクランプ", "締圧力計算機"]
SUBTITLE = ["リンク寸法から、ハンドル角ごとの", "締圧力と操作力を求める"]
CHIPS = [["4節リンク", "仮想仕事", "死点越え"], ["締圧力 / 操作力", "カタログ値の換算"]]
FIG_W = 400
if EN:
    OUT = "og-en.png"
    NAME = ["Toggle Clamp", "Force", "Calculator"]
    SUBTITLE = ["Clamping force and handle force", "at each handle angle"]
    CHIPS = [["Four-bar linkage", "Virtual work"], ["Over-center", "Catalog conversion"]]
LABELS = {"dc": "Dead center", "f": "Clamping force", "phi": "Handle angle"} if EN else {"dc": "死点", "f": "締圧力", "phi": "ハンドル角"}


def figure(d, font):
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


render(OUT, NAME, SUBTITLE, CHIPS, figure)
