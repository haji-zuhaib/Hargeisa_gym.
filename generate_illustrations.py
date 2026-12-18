#!/usr/bin/env python3
"""Generate the Hargeisa Gym illustration set (exercise guides, banners).

Every image is an original vector drawing built from a small pictogram
athlete (forward/inverse kinematics) plus simple equipment shapes, so the
whole set shares one visual style and stays tiny (about 4 KB per image).

Usage:  python3 tools/generate_illustrations.py [project_root]
Output: assets/exercises/ex-01.svg ... ex-20.svg
        assets/banners/hero.svg, day-mon.svg ... day-fri.svg, rest.svg
"""
import math
import sys
from pathlib import Path

ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
EX_DIR = ROOT / "assets" / "exercises"
BN_DIR = ROOT / "assets" / "banners"
EX_DIR.mkdir(parents=True, exist_ok=True)
BN_DIR.mkdir(parents=True, exist_ok=True)

# ── Palette ────────────────────────────────────────────────────────────────
TEAL, MINT = "#27d6a2", "#9af3d7"
SKIN, SKIN_FAR = "#e8f5ef", "#6f988a"
SHIRT, SHIRT_FAR = "#1fb88f", "#137a60"
SHORTS, SHORTS_FAR = "#2a4a40", "#1a3029"
SHOE = "#d6fff1"
EQ, EQ_STROKE, METAL = "#26392f", "#4f7c69", "#b9cbc3"
PLATE = "#15231e"
FLOOR_Y = 500          # floor line
ANKLE_Y = 490          # ankle height when the foot is flat on the floor
THIGH = SHIN = 100
TORSO = 120
UPPER, FORE = 70, 64

# ── Geometry helpers ───────────────────────────────────────────────────────
def d(a):
    return (math.cos(math.radians(a)), math.sin(math.radians(a)))

def add(p, q):
    return (p[0] + q[0], p[1] + q[1])

def pt(o, a, l):
    v = d(a)
    return (o[0] + v[0] * l, o[1] + v[1] * l)

def lerp(p, q, t):
    return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)

def P(p):
    return f"{p[0]:.1f},{p[1]:.1f}"

def ik(hip, ankle, side=1):
    """Two-bone IK. Returns (knee, ankle) with the knee bent forward (+x)."""
    dx, dy = ankle[0] - hip[0], ankle[1] - hip[1]
    dist = math.hypot(dx, dy)
    reach = min(dist, THIGH + SHIN - 0.5)
    ux, uy = dx / dist, dy / dist
    a = reach / 2
    h = math.sqrt(max(THIGH ** 2 - a ** 2, 0))
    mx, my = hip[0] + ux * a, hip[1] + uy * a
    knee = (mx + side * uy * h, my - side * ux * h)
    return knee, (hip[0] + ux * reach, hip[1] + uy * reach)

def limb(points, width, color, opacity=1):
    op = f' opacity="{opacity}"' if opacity != 1 else ""
    pts = " ".join(P(p) for p in points)
    return (f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="{width}" '
            f'stroke-linecap="round" stroke-linejoin="round"{op}/>')

def circle(c, r, fill, stroke=None, sw=0):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
    return f'<circle cx="{c[0]:.1f}" cy="{c[1]:.1f}" r="{r}" fill="{fill}"{s}/>'


class Scene:
    """Layered drawing surface for one exercise."""

    def __init__(self):
        self.glows, self.back, self.fig, self.front, self.arrows = [], [], [], [], []

    # -- overlays ----------------------------------------------------------
    def glow(self, x, y, rx=40, ry=None, rot=0):
        ry = ry or rx
        self.glows.append(
            f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx}" ry="{ry}" fill="{TEAL}" opacity=".6" '
            f'filter="url(#blur)" transform="rotate({rot} {x:.1f} {y:.1f})"/>')

    def arrow(self, path):
        self.arrows.append(
            f'<path d="{path}" fill="none" stroke="{TEAL}" stroke-width="5" stroke-linecap="round" '
            f'marker-end="url(#ah)"/>')

    # -- equipment ---------------------------------------------------------
    def _put(self, svg, layer):
        (self.front if layer == "front" else self.back).append(svg)

    def rect(self, x, y, w, h, fill=EQ, stroke=EQ_STROKE, rx=6, rot=0, layer="back"):
        t = f' transform="rotate({rot} {x + w / 2:.1f} {y + h / 2:.1f})"' if rot else ""
        self._put(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" '
                  f'fill="{fill}" stroke="{stroke}" stroke-width="2"{t}/>', layer)

    def rrect(self, c, w, h, rot=0, **kw):
        self.rect(c[0] - w / 2, c[1] - h / 2, w, h, rot=rot, **kw)

    def line(self, p, q, w=10, color=EQ, layer="back", stroke=None):
        if stroke:
            self._put(limb([p, q], w + 4, stroke), layer)
        self._put(limb([p, q], w, color), layer)

    def plate(self, c, r=42, layer="back"):
        self._put(
            f'<g>{circle(c, r, PLATE, TEAL, 4)}{circle(c, round(r * .62), "none", "#2f5a4a", 3)}'
            f'{circle(c, round(r * .2), METAL)}</g>', layer)

    def pulley(self, c, r=15, layer="back"):
        self._put(circle(c, r, "#1a2c25", METAL, 3) + circle(c, 4, METAL), layer)

    def cable(self, *pts, layer="back"):
        self._put(limb(pts, 3, "#c3d3cb"), layer)

    def post(self, x, y1, y2, w=34, layer="back"):
        self.rect(x - w / 2, y1, w, y2 - y1, layer=layer)

    def stack(self, x, y, w, h, layer="back"):
        self.rect(x, y, w, h, layer=layer)
        yy = y + 12
        while yy < y + h - 6:
            self._put(f'<line x1="{x + 6}" y1="{yy}" x2="{x + w - 6}" y2="{yy}" stroke="{EQ_STROKE}" stroke-width="2"/>', layer)
            yy += 14

    def dumbbell_end(self, c, r=24, layer="back"):
        self.plate(c, r, layer)

    def dumbbell_side(self, c, half=22, layer="front"):
        x, y = c
        self.line((x - half, y), (x + half, y), 8, METAL, layer)
        for sx in (x - half, x + half):
            self.rrect((sx, y), 12, 42, fill=PLATE, stroke=TEAL, rx=4, layer=layer)

    def bench(self, x1, x2, top, legs=(0.12, 0.88)):
        self.rect(x1, top, x2 - x1, 24, rx=10)
        for f in legs:
            lx = x1 + (x2 - x1) * f
            self.rect(lx - 7, top + 24, 14, FLOOR_Y - top - 24, rx=3)

    def back_pad(self, hip, torso, length=170, off=30, w=26):
        n = d(torso - 90)
        d0 = d(torso)
        a = (hip[0] + n[0] * off - d0[0] * 20, hip[1] + n[1] * off - d0[1] * 20)
        b = (hip[0] + n[0] * off + d0[0] * length, hip[1] + n[1] * off + d0[1] * length)
        self.line(a, b, w, "#2e463b", stroke=EQ_STROKE)
        return a, b

    def seat(self, hip, w=110, x_off=-50):
        self.rect(hip[0] + x_off, hip[1] + 19, w, 22, rx=9)
        self.rect(hip[0] + x_off + w / 2 - 7, hip[1] + 41, 14, FLOOR_Y - hip[1] - 41, rx=3)

    # -- the athlete -------------------------------------------------------
    def person(self, H, torso, *, ankle=None, far_ankle=None, thigh=90, shin=90, foot=0, toe=34,
               upper=90, fore=90, far_arm=None, far_arm_off=(-12, -3), head_tilt=0,
               far_leg_off=(-16, 0), side=1):
        S = pt(H, torso, TORSO)
        if ankle is not None:
            K, A = ik(H, ankle, side)
            Kf, Af = ik(H, far_ankle or add(A, far_leg_off), side)
        else:
            K = pt(H, thigh, THIGH)
            A = pt(K, shin, SHIN)
            Kf, Af = add(K, far_leg_off), add(A, far_leg_off)
        T, Tf = pt(A, foot, toe), pt(Af, foot, toe)
        E = pt(S, upper, UPPER)
        W = pt(E, fore, FORE)
        fu, ff = far_arm or (upper, fore)
        Sf = add(S, far_arm_off)
        Ef = pt(Sf, fu, UPPER)
        Wf = pt(Ef, ff, FORE)
        head = pt(S, torso + head_tilt, 46)
        neck = pt(S, torso + head_tilt, 18)
        g = self.fig
        # far side (dimmed)
        g.append(limb([H, Kf, Af], 26, SKIN_FAR))
        g.append(limb([H, lerp(H, Kf, .62)], 31, SHORTS_FAR))
        g.append(limb([Af, Tf], 15, SHOE, .55))
        g.append(limb([Sf, Ef, Wf], 17, SKIN_FAR))
        g.append(limb([Sf, lerp(Sf, Ef, .5)], 22, SHIRT_FAR))
        g.append(circle(Wf, 10, SKIN_FAR))
        # torso
        g.append(limb([H, S], 38, SHIRT))
        g.append(limb([H, lerp(H, S, .2)], 38, SHORTS))
        g.append(limb([S, neck], 13, SKIN))
        # near leg
        g.append(limb([H, K, A], 26, SKIN))
        g.append(limb([H, lerp(H, K, .62)], 31, SHORTS))
        g.append(limb([A, T], 15, SHOE))
        # head
        g.append(circle(head, 24, SKIN))
        # near arm
        g.append(limb([S, E, W], 17, SKIN))
        g.append(limb([S, lerp(S, E, .5)], 22, SHIRT))
        g.append(circle(W, 10, SKIN))
        return dict(H=H, S=S, K=K, A=A, E=E, W=W, head=head)

    def front_person(self, cx=400, upper=-12, fore=-2, ghost=None):
        """Front-view athlete with symmetric arms (angles measured for the right arm)."""
        g = self.fig
        sh_r, sh_l = (cx + 56, 180), (cx - 56, 180)
        # legs
        for sx in (-1, 1):
            hip = (cx + sx * 22, 330)
            ank = (cx + sx * 30, 482)
            g.append(limb([hip, lerp(hip, ank, .5), ank], 28, SKIN))
            g.append(limb([hip, (hip[0] + sx * 3, 372)], 34, SHORTS))
            g.append(f'<ellipse cx="{ank[0] + sx * 4}" cy="492" rx="22" ry="9" fill="{SHOE}"/>')
        # torso
        g.append(f'<path d="M{cx - 58},176 Q{cx},160 {cx + 58},176 L{cx + 36},300 L{cx - 36},300 Z" '
                 f'fill="{SHIRT}" stroke="{SHIRT}" stroke-width="14" stroke-linejoin="round"/>')
        g.append(f'<path d="M{cx - 38},296 L{cx + 38},296 L{cx + 44},350 L{cx - 44},350 Z" '
                 f'fill="{SHORTS}" stroke="{SHORTS}" stroke-width="10" stroke-linejoin="round"/>')
        g.append(limb([(cx, 168), (cx, 150)], 14, SKIN))
        g.append(circle((cx, 126), 24, SKIN))
        arms = [(upper, fore, 1)]
        if ghost:
            arms = [(ghost[0], ghost[1], .28)] + arms
        wrists = []
        for u, f, op in arms:
            for sx, sh in ((1, sh_r), (-1, sh_l)):
                ua = u if sx == 1 else 180 - u
                fa = f if sx == 1 else 180 - f
                E = pt(sh, ua, UPPER)
                W = pt(E, fa, FORE)
                g.append(limb([sh, E, W], 17, SKIN, op))
                g.append(limb([sh, lerp(sh, E, .45)], 22, SHIRT, op))
                g.append(circle(W, 10, SKIN) if op == 1 else "")
                if op == 1:
                    wrists.append(W)
                else:
                    self.back.append(circle(W, 18, PLATE, TEAL, 2).replace('/>', ' opacity=".35"/>'))
        return wrists

    # -- render ------------------------------------------------------------
    def inner(self):
        return "".join(self.glows + self.back + self.fig + self.front + self.arrows)


DEFS = f"""<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#10271f"/><stop offset="1" stop-color="#07110f"/></linearGradient>
<radialGradient id="spot" cx=".5" cy=".55" r=".55"><stop offset="0" stop-color="{TEAL}" stop-opacity=".22"/><stop offset="1" stop-color="{TEAL}" stop-opacity="0"/></radialGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16342a"/><stop offset="1" stop-color="#07110f"/></linearGradient>
<pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#27d6a2" opacity=".12"/></pattern>
<filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="16"/></filter>
<marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="{TEAL}"/></marker>
</defs>"""


def backdrop(w=800, h=600, floor=FLOOR_Y):
    return (f'<rect width="{w}" height="{h}" fill="url(#bg)"/><rect width="{w}" height="{h}" fill="url(#dots)"/>'
            f'<rect width="{w}" height="{h}" fill="url(#spot)"/>'
            f'<rect y="{floor}" width="{w}" height="{h - floor}" fill="url(#floor)"/>'
            f'<line x1="0" y1="{floor}" x2="{w}" y2="{floor}" stroke="{TEAL}" stroke-opacity=".4" stroke-width="2"/>')


def exercise_svg(scene, number, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="60 30 680 510" role="img" aria-label="{title}">'
            f'<title>{title}</title>{DEFS}{backdrop()}{scene.inner()}'
            f'<text x="720" y="524" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="15" '
            f'font-weight="700" letter-spacing="4" fill="{MINT}" opacity=".45">HARGEISA GYM · {number:02d}</text></svg>')


# ── The 20 exercises ───────────────────────────────────────────────────────
EXERCISES = []

def exercise(title):
    def deco(fn):
        EXERCISES.append((title, fn))
        return fn
    return deco


@exercise("Barbell Bench Press")
def ex01(s):
    H = (520, 388)
    s.glow(432, 372, 48, 36)
    s.rect(272, 300, 14, 200, rx=3); s.rect(272, 296, 40, 10, rx=4)          # rack
    s.bench(300, 600, H[1] + 19)
    s.plate((400, 254), 46)
    s.person(H, 180, ankle=(600, ANKLE_Y), far_ankle=(585, ANKLE_Y), upper=-90, fore=-90, foot=0)
    s.arrow("M470,335 L470,240")


@exercise("Incline Dumbbell Press")
def ex02(s):
    H = (430, 380)
    t = -128
    s.glow(372, 318, 40, 34)
    a, b = s.back_pad(H, t, 175, 32)
    s.seat(H, 100, -60)
    s.rect(b[0] - 45, b[1] + 20, 14, FLOOR_Y - b[1] - 20, rx=3, rot=-8)
    p = s.person(H, t, ankle=(525, ANKLE_Y), upper=-68, fore=-80)
    s.dumbbell_end(p["W"], 26)
    s.arrow("M470,330 Q505,230 458,150")


@exercise("Cable Chest Fly")
def ex03(s):
    s.rect(150, 110, 52, 390, rx=6); s.stack(158, 330, 36, 160)
    p = s.person((400, 300), -84, ankle=(445, ANKLE_Y), far_ankle=(352, ANKLE_Y),
                 upper=25, fore=-20, far_arm_off=(-8, -2))
    s.pulley((204, 150))
    s.cable((204, 150), p["W"], layer="back")
    s.glow(425, 215, 44, 36)
    s.arrow("M470,285 Q560,285 575,215")


@exercise("Rope Triceps Pushdown")
def ex04(s):
    s.rect(498, 80, 60, 420, rx=6); s.rect(430, 84, 100, 22, rx=6)
    s.stack(506, 340, 44, 150)
    p = s.person((400, 300), -86, ankle=(405, ANKLE_Y), far_ankle=(385, ANKLE_Y), upper=98, fore=75)
    s.pulley((440, 105))
    s.cable((440, 105), p["W"])
    s.line(p["W"], add(p["W"], (-14, 26)), 5, METAL, "front"); s.line(p["W"], add(p["W"], (16, 24)), 5, METAL, "front")
    s.glow(396, 220, 20, 40)
    s.arrow("M478,250 L478,335")


@exercise("Overhead Triceps Extension")
def ex05(s):
    s.glow(392, 150, 22, 38)
    p = s.person((400, 300), -90, ankle=(410, ANKLE_Y), far_ankle=(388, ANKLE_Y), upper=-95, fore=150)
    s.dumbbell_end(p["W"], 28, "front")
    s.arrow("M330,118 C318,70 372,40 420,50")


@exercise("Lat Pulldown")
def ex06(s):
    H = (410, 382)
    s.rect(262, 56, 38, 444, rx=6); s.rect(262, 48, 210, 24, rx=6)
    s.stack(180, 330, 78, 160)
    s.seat(H, 120, -60)
    p = s.person(H, -98, ankle=(512, ANKLE_Y), far_ankle=(498, ANKLE_Y), upper=115, fore=-35)
    s.pulley((428, 76))
    s.cable((428, 76), p["W"])
    s.line((p["W"][0] - 6, p["W"][1]), (p["W"][0] + 6, p["W"][1]), 12, METAL, "front")
    k = p["K"]
    s.line((k[0] - 28, k[1] - 26), (k[0] + 12, k[1] - 26), 22, "#2e463b", "front", EQ_STROKE)
    s.line((k[0] + 12, k[1] - 26), (k[0] + 52, k[1] - 26), 8, EQ, "back")
    s.glow(386, 262, 30, 44)
    s.arrow("M470,150 L470,250")


@exercise("Seated Cable Row")
def ex07(s):
    H = (290, 462)
    s.rect(600, 300, 70, 200, rx=6); s.stack(612, 330, 46, 160)
    s.rect(224, 481, 130, 19, rx=8)
    s.rect(492, 420, 16, 80, rx=4, rot=-12)
    p = s.person(H, -94, ankle=(480, ANKLE_Y), far_ankle=(470, ANKLE_Y), upper=98, fore=-8)
    s.pulley((606, p["W"][1]))
    s.cable(p["W"], (606, p["W"][1]))
    s.line((p["W"][0], p["W"][1] - 10), (p["W"][0], p["W"][1] + 10), 8, METAL, "front")
    s.glow(268, 405, 24, 44)
    s.arrow("M470,370 L380,370")


@exercise("Bent-Over Barbell Row")
def ex08(s):
    H = (330, 310)
    s.glow(388, 276, 44, 26, -20)
    p = s.person(H, -22, ankle=(352, ANKLE_Y), far_ankle=(332, ANKLE_Y), upper=150, fore=70, head_tilt=14)
    s.plate(p["W"], 44)
    s.arrow("M490,420 L490,330")


@exercise("Dumbbell Biceps Curl")
def ex09(s):
    s.glow(412, 214, 18, 38)
    p = s.person((400, 298), -90, ankle=(405, ANKLE_Y), far_ankle=(386, ANKLE_Y), upper=88, fore=-55)
    s.dumbbell_end(p["W"], 26, "front")
    s.arrow("M462,278 Q515,246 498,184")


@exercise("Hammer Curl")
def ex10(s):
    s.glow(440, 245, 36, 22, -20)
    p = s.person((400, 298), -90, ankle=(405, ANKLE_Y), far_ankle=(386, ANKLE_Y), upper=88, fore=-25)
    s.dumbbell_side(add(p["W"], (6, 0)), 22, "front")
    s.arrow("M470,300 Q530,290 520,230")


@exercise("Barbell Squat")
def ex11(s):
    H = (340, 352)
    p = s.person(H, -55, ankle=(425, ANKLE_Y), far_ankle=(408, ANKLE_Y), upper=110, fore=-72, head_tilt=20)
    s.plate(p["W"], 44)
    s.glow(392, 372, 46, 30, 30)
    s.arrow("M262,400 L262,270")
    s.rect(330, 496, 200, 8, rx=3, fill="#1a2f27", layer="back")


@exercise("Leg Press")
def ex12(s):
    H = (320, 415)
    t = -128
    a, b = s.back_pad(H, t, 175, 32)
    s.seat(H, 110, -55)
    s.rect(170, 492, 440, 8, rx=3)
    p = s.person(H, t, thigh=-65, shin=35, foot=-55, toe=34, upper=70, fore=25, far_leg_off=(-12, 4))
    c = add(p["A"], (d(35)[0] * 24, d(35)[1] * 24))
    s.line(c, (560, 500), 14, EQ, "back", EQ_STROKE)
    s.rrect(c, 22, 170, 35, fill=EQ_STROKE, stroke=METAL, rx=8, layer="front")
    s.glow(342, 368, 40, 26, -55)
    s.arrow("M520,330 L470,258")


@exercise("Leg Extension")
def ex13(s):
    H = (330, 385)
    s.rect(258, 404, 150, 22, rx=9); s.rect(318, 426, 14, 74, rx=3)
    s.back_pad(H, -100, 160, 30)
    p = s.person(H, -100, thigh=0, shin=-15, foot=-75, toe=30, upper=80, fore=20, far_leg_off=(-8, 4))
    pad = add(pt(p["K"], -15, 88), (d(-105)[0] * 14, d(-105)[1] * 14))
    s.line((pad[0] - 8, pad[1] + 4), (440, 440), 8, EQ, "back", EQ_STROKE)
    s.front.append(circle(pad, 16, "#2e463b", EQ_STROKE, 3))
    s.glow(380, 380, 42, 24)
    s.arrow("M530,428 C580,420 590,380 572,332")


@exercise("Lying Leg Curl")
def ex14(s):
    H = (540, 392)
    s.bench(380, 660, H[1] + 19, (0.1, 0.9))
    s.rect(676, 330, 26, 170, rx=5)
    p = s.person(H, 180, thigh=0, shin=-120, foot=-100, toe=30, upper=150, fore=120, far_leg_off=(-8, -6), far_arm_off=(-8, -3))
    pad = add(pt(p["K"], -120, 82), (d(-30)[0] * 17, d(-30)[1] * 17))
    s.line(pad, (689, 380), 9, EQ, "back", EQ_STROKE)
    s.front.append(circle(pad, 18, "#2e463b", EQ_STROKE, 3))
    s.rect(333, 440, 12, 60, rx=3, layer="back")
    s.glow(585, 384, 40, 24)
    s.arrow("M652,372 C690,330 650,270 600,262")


@exercise("Standing Calf Raise")
def ex15(s):
    H = (400, 252)
    s.rect(354, 482, 150, 18, rx=6)
    s.rect(458, 96, 26, 404, rx=5); s.rect(420, 98, 50, 22, rx=6)
    s.rrect((400, 112), 76, 28, fill="#2e463b", rx=12)
    p = s.person(H, -90, ankle=(404, 449), far_ankle=(386, 449), foot=45, toe=44, upper=75, fore=100)
    s.glow(392, 395, 24, 44)
    s.arrow("M366,475 L366,425")


@exercise("Seated Dumbbell Shoulder Press")
def ex16(s):
    H = (400, 382)
    s.back_pad(H, -95, 190, 32)
    s.seat(H, 110, -55)
    p = s.person(H, -95, ankle=(505, ANKLE_Y), far_ankle=(494, ANKLE_Y), upper=-78, fore=-93)
    s.dumbbell_end(p["W"], 28, "front")
    s.glow(392, 254, 34, 30)
    s.arrow("M470,230 L470,120")


@exercise("Dumbbell Lateral Raise")
def ex17(s):
    cx = 400
    wr = s.front_person(cx, upper=-12, fore=-2, ghost=(86, 92))
    for w in wr:
        s.front.append(circle(w, 20, PLATE, TEAL, 4) + circle(w, 7, METAL))
    s.glow(cx + 66, 180, 30, 30); s.glow(cx - 66, 180, 30, 30)
    s.arrow(f"M{cx + 100},300 Q{cx + 190},270 {cx + 200},212")
    s.arrow(f"M{cx - 100},300 Q{cx - 190},270 {cx - 200},212")


@exercise("Reverse Pec Deck / Rear Delt Fly")
def ex18(s):
    H = (380, 392)
    s.rect(414, 238, 24, 262, rx=5)
    s.rrect((404, 330), 26, 180, fill="#2e463b", rx=12)
    s.seat(H, 100, -45)
    p = s.person(H, -92, ankle=(462, ANKLE_Y), far_ankle=(450, ANKLE_Y), upper=4, fore=0)
    s.line((438, 276), (p["W"][0] + 6, p["W"][1]), 8, EQ, "back", EQ_STROKE)
    s.pulley((438, 276), 12, "back")
    s.line((p["W"][0], p["W"][1] - 20), (p["W"][0], p["W"][1] + 20), 10, METAL, "front")
    s.glow(368, 262, 30, 28)
    s.arrow("M560,320 L470,330")


@exercise("Kneeling Cable Crunch")
def ex19(s):
    H = (420, 380)
    s.rect(300, 494, 190, 8, rx=3, fill="#1f3a30")
    s.rect(604, 48, 56, 452, rx=6); s.rect(560, 50, 100, 22, rx=6)
    p = s.person(H, -40, thigh=90, shin=180, foot=180, toe=30, upper=20, fore=-120, head_tilt=40,
                 far_leg_off=(-6, 0))
    s.pulley((574, 78))
    s.cable((574, 78), p["W"])
    s.line(p["W"], add(p["W"], (-12, 16)), 5, METAL, "front"); s.line(p["W"], add(p["W"], (12, 14)), 5, METAL, "front")
    s.glow(478, 350, 34, 30)
    s.arrow("M606,236 Q640,320 590,372")


@exercise("Forearm Plank")
def ex20(s):
    S = (290, 420)
    H = pt(S, 11, 120)
    s.rect(180, 497, 520, 9, rx=4, fill="#1f3a30")
    s.glow(404, 436, 70, 28, 11)
    s.person(H, 191, thigh=11, shin=11, foot=40, toe=28, upper=90, fore=0, head_tilt=-20,
             far_leg_off=(-10, -3), far_arm_off=(-10, -2))
    s.arrows.append(f'<line x1="236" y1="372" x2="650" y2="454" stroke="{TEAL}" stroke-width="3" '
                    f'stroke-dasharray="3 12" stroke-linecap="round" opacity=".8"/>')


# ── Banners ────────────────────────────────────────────────────────────────
def banner_wrap(w, h, content, floor):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice" '
            f'role="img" aria-hidden="true">{DEFS}{backdrop(w, h, floor)}{content}</svg>')


def day_banner(fn, flip=False):
    s = Scene()
    fn(s)
    # Figure occupies x 200-650, y 90-500 in a 800x600 frame. Scale to a 1200x420 banner.
    sc = 0.92
    ox, oy = 470, 392 - FLOOR_Y * sc
    return banner_wrap(1200, 420, f'<g transform="translate({ox},{oy:.1f}) scale({sc})">{s.inner()}</g>'
                       f'<rect width="1200" height="420" fill="url(#scrim)"/>', int(oy + FLOOR_Y * sc)
                       ).replace("</defs>", '<linearGradient id="scrim" x1="0" x2="1"><stop offset="0" stop-color="#07110f" '
                                            'stop-opacity=".92"/><stop offset=".55" stop-color="#07110f" stop-opacity=".25"/>'
                                            '<stop offset="1" stop-color="#07110f" stop-opacity="0"/></linearGradient></defs>', 1)


def hero_banner():
    w, h = 1200, 560
    bar = '<linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f2ee"/><stop offset=".5" stop-color="#7f968c"/><stop offset="1" stop-color="#cfe0d8"/></linearGradient>'
    plates = ""
    for sx in (1, -1):
        x0 = 600 + sx * 190
        for i, (pw, ph, col) in enumerate([(46, 400, "#1a2f27"), (38, 330, "#21463a"), (30, 262, "#1a2f27"), (26, 200, "#27d6a2")]):
            x = x0 + sx * (sum(q[0] + 6 for q in [(46,), (38,), (30,), (26,)][:i])) - (pw if sx < 0 else 0) + (0 if sx > 0 else 0)
            plates += (f'<rect x="{x:.0f}" y="{280 - ph / 2:.0f}" width="{pw}" height="{ph}" rx="10" fill="{col}" '
                       f'stroke="{TEAL}" stroke-opacity="{.9 if i == 3 else .5}" stroke-width="2.5"/>')
        cx = 600 + sx * 190 + sx * 214
        plates += f'<rect x="{cx - (0 if sx > 0 else 22):.0f}" y="268" width="22" height="24" rx="4" fill="url(#metal)"/>'
    content = (f'<defs>{bar}</defs>'
               f'<ellipse cx="600" cy="290" rx="420" ry="230" fill="{TEAL}" opacity=".12" filter="url(#blur)"/>'
               f'<rect x="150" y="272" width="900" height="16" rx="8" fill="url(#metal)"/>'
               f'<rect x="590" y="272" width="20" height="16" fill="#9fb4aa"/>'
               f'{plates}'
               f'<path d="M0,470 Q300,420 600,470 T1200,450 L1200,560 L0,560Z" fill="#07110f" opacity=".7"/>')
    return banner_wrap(w, h, content, 520)


def rest_banner():
    w, h = 1200, 420
    hills = (f'<path d="M0,330 Q200,250 420,320 T820,300 T1200,310 L1200,420 L0,420Z" fill="#0d2a21"/>'
             f'<path d="M0,370 Q260,310 520,365 T1040,350 T1200,360 L1200,420 L0,420Z" fill="#123a2d"/>')
    moon = (f'<circle cx="930" cy="130" r="64" fill="#e8f5ef" opacity=".95"/>'
            f'<circle cx="958" cy="116" r="58" fill="#0e231c"/>'
            f'<circle cx="930" cy="130" r="120" fill="{TEAL}" opacity=".12" filter="url(#blur)"/>')
    stars = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{MINT}" opacity=".7"/>'
                    for x, y, r in [(740, 70, 2), (1040, 60, 2.4), (820, 150, 1.8), (1110, 170, 2), (680, 190, 1.6), (990, 230, 1.8)])
    return banner_wrap(w, h, moon + stars + hills, 420)


# ── Output ─────────────────────────────────────────────────────────────────
def main():
    for i, (title, fn) in enumerate(EXERCISES, 1):
        s = Scene()
        fn(s)
        (EX_DIR / f"ex-{i:02d}.svg").write_text(exercise_svg(s, i, title), encoding="utf-8")

    by_title = dict(EXERCISES)
    days = {"mon": "Barbell Bench Press", "tue": "Lat Pulldown", "wed": "Barbell Squat",
            "thu": "Seated Dumbbell Shoulder Press", "fri": "Incline Dumbbell Press"}
    for key, title in days.items():
        (BN_DIR / f"day-{key}.svg").write_text(day_banner(by_title[title]), encoding="utf-8")
    (BN_DIR / "hero.svg").write_text(hero_banner(), encoding="utf-8")
    (BN_DIR / "rest.svg").write_text(rest_banner(), encoding="utf-8")
    print(f"Wrote {len(EXERCISES)} exercise images and {len(days) + 2} banners to {ROOT / 'assets'}")


if __name__ == "__main__":
    main()
