"""The gentle motion the web page applies to every point, every frame.

Every point p (with its random seed s in [0, 1)) is displaced at time t by
    p1 = p  + 0.045  flow(p, t)                       slow breathing sway
    p2 = p1 + 0.012  flow(3.7 p1 + 4, 1.9 t)          finer ripple over the surface
    p3 = p2 + 0.0035 (sin(2.3t + 90s), cos(2.9t + 70s), sin(1.7t + 50s))   grain shimmer

with the flow field
    flow(p, t) = ( sin(1.9 y + 0.55 t) + 0.6 sin(3.1 z + 1.3 x + 0.37 t),
                   sin(2.2 x + 0.47 t + 1.7) + 0.6 sin(2.7 z - 0.41 t + 0.9 y),
                   sin(2.9 x + 1.1 y + 0.43 t) + 0.6 sin(2.5 y - 0.52 t) )

Hair tips also stretch and sway:
    tip = root' + v h(t) (0.7 + 0.5 sin(1.4t + 40s)) + |v| 0.4 (sin(2.1t + 61s), cos(1.7t + 47s), sin(1.3t + 29s))
    h(t) = 1 + 0.45 sin(0.55 t)
where root' is the root moved by the same displacement as the points.

The roots (geometry/roots.py) move by the same displacement too: the flow
field is smooth, so where a stem meets its roots both move alike and the plant
sways as one piece.

The viewer runs these formulas on the graphics card (the GLSL below, the
same code as the web page's vertex shader). The NumPy functions are the
reference version, used to test the shader and for anything that needs the
moved positions on the CPU.
"""
import numpy as np

from .wind import GLSL_WIND


def flow(p, t):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    return np.stack([
        np.sin(y * 1.9 + t * 0.55) + 0.6 * np.sin(z * 3.1 + x * 1.3 + t * 0.37),
        np.sin(x * 2.2 + t * 0.47 + 1.7) + 0.6 * np.sin(z * 2.7 - t * 0.41 + y * 0.9),
        np.sin(x * 2.9 + y * 1.1 + t * 0.43) + 0.6 * np.sin(y * 2.5 - t * 0.52),
    ], axis=1)


def displace(points, seeds, t, gust=0.0, sway=1.0):
    """Sway + ripple + shimmer for an (N, 3) array of rest positions at time t
    (and the wind's lean, gust_offset, when the weather is windy). sway 0: it stands
    still (Flower Sim's staked plant; uSway in the shaders)."""
    rest = np.asarray(points, dtype=float)
    if sway <= 0.0:
        return rest.copy()
    p = rest + 0.045 * flow(rest, t)
    p = p + 0.012 * flow(p * 3.7 + 4.0, t * 1.9)
    s = seeds
    p[:, 0] += 0.0035 * np.sin(t * 2.3 + s * 90.0)
    p[:, 1] += 0.0035 * np.cos(t * 2.9 + s * 70.0)
    p[:, 2] += 0.0035 * np.sin(t * 1.7 + s * 50.0)
    if gust:
        p += gust_offset(rest, gust, t)
    return p


# --- The weather's wind (geometry/weather.py "gust", 0..1) ----------------------
# The plant leans away from the wind (+x) and sways harder, more the higher a
# point stands above the ground (h: 0 at the ground, 1 at the box's top), and
# not at all below it, so the roots stay put and meet the stem as before:
#     w = h^2,  push = 0.55 + 0.30 sin(1.3t + 0.7y) + 0.15 sin(3.1t + 2x + 1.3z)
#     offset = gust w (GUST_LEAN push, -0.08 push h, GUST_SIDE sin(2.3t + 1.5y))
from geometry.frames import GROUND, SIDE  # noqa: E402
GUST_LEAN, GUST_SIDE = 0.55, 0.12


def gust_offset(points, gust, t):
    p = np.asarray(points, dtype=float)
    h = np.maximum(p[:, 1] - GROUND, 0.0) / SIDE
    w = h * h
    push = 0.55 + 0.30 * np.sin(t * 1.3 + p[:, 1] * 0.7) + 0.15 * np.sin(t * 3.1 + p[:, 0] * 2.0 + p[:, 2] * 1.3)
    return gust * w[:, None] * np.stack([GUST_LEAN * push, -0.08 * push * h,
                                         GUST_SIDE * np.sin(t * 2.3 + p[:, 1] * 1.5)], axis=1)


GLSL_GUST = f"""
vec3 gustOffset(vec3 p, float g, float t){{
  if (g <= 0.0) return vec3(0.0);
  float h = max(p.y - ({GROUND:.4f}), 0.0) / {SIDE:.4f};
  float w = h*h;
  float push = 0.55 + 0.30*sin(t*1.3 + p.y*0.7) + 0.15*sin(t*3.1 + p.x*2.0 + p.z*1.3);
  return g * w * vec3({GUST_LEAN:.4f}*push, -0.08*push*h, {GUST_SIDE:.4f}*sin(t*2.3 + p.y*1.5));
}}
"""



def hair_tips(roots_now, vectors, seeds, t):
    """Tip positions of hairs whose (already displaced) roots are roots_now."""
    s = seeds[:, None]
    stretch = (1.0 + 0.45 * np.sin(t * 0.55)) * (0.7 + 0.5 * np.sin(t * 1.4 + s * 40.0))
    length = np.linalg.norm(vectors, axis=1, keepdims=True)
    sway = np.concatenate([
        np.sin(t * 2.1 + s * 61.0), np.cos(t * 1.7 + s * 47.0), np.sin(t * 1.3 + s * 29.0),
    ], axis=1)
    return roots_now + vectors * stretch + length * 0.4 * sway


# --- GLSL ----------------------------------------------------------------
# Inserted into VTK's vertex shader. `uT` (time) is a custom uniform that VTK
# declares itself; `seed`, `hairVec` and `hairTip` are per-vertex attributes.

GLSL_MOTION = """
vec3 flowField(vec3 p, float t){
  return vec3(
    sin(p.y*1.9 + t*0.55) + 0.6*sin(p.z*3.1 + p.x*1.3 + t*0.37),
    sin(p.x*2.2 + t*0.47 + 1.7) + 0.6*sin(p.z*2.7 - t*0.41 + p.y*0.9),
    sin(p.x*2.9 + p.y*1.1 + t*0.43) + 0.6*sin(p.y*2.5 - t*0.52));
}
vec3 displaceRest(vec3 p, float s, float t){
  p += 0.045 * flowField(p, t);
  p += 0.012 * flowField(p*3.7 + 4.0, t*1.9);
  p += 0.0035 * vec3(sin(t*2.3 + s*90.0), cos(t*2.9 + s*70.0), sin(t*1.7 + s*50.0));
  return p;
}
"""

GLSL_HAIR = """
vec3 hairOffset(vec3 v, float s, float t){
  float stretch = (1.0 + 0.45*sin(t*0.55)) * (0.7 + 0.5*sin(t*1.4 + s*40.0));
  return v*stretch + length(v)*0.4*vec3(sin(t*2.1 + s*61.0), cos(t*1.7 + s*47.0), sin(t*1.3 + s*29.0));
}
"""

# --- Changing bouquets: sand in the wind (render/wind.py) --------------------
# The wind works in screen space, but VTK moves model points: the shader gets
# the screen axes in model coordinates (the rows of the rotation, uDX/uDY/uDZ),
# finds where the moved point is on screen, and adds the wind along them.
# uPhase (0 steady, 1 leaving, 2 arriving), uFade (seconds into the phase) and
# uEdge (right screen edge, scene units) drive it.
GLSL_FADE = "out float fadeVis;\n" + GLSL_WIND
WIND = """
  float visNow;
  vec3 onScreen = vec3(dot(uDX, movedP), dot(uDY, movedP), dot(uDZ, movedP));
  vec3 wind = windOffset(onScreen, seed, uPhase, uFade, uT, uEdge, visNow);
  fadeVis = visNow;
  vec4 movedMC = vec4(movedP + wind.x*uDX + wind.y*uDY + wind.z*uDZ, 1.0);
#define vertexMC movedMC
  //VTK::PositionVC::Impl"""
# --- Lighting up one part (the part labels, render/label_view.py) -------------
# Every point and hair carries its part's number (`partId`, geometry/helpers.py
# PART_IDS; roots are all ROOTS_ID). uHi is the part lit up (0: none) and
# uHiAmt how far (0..1, it fades in and out). That part brightens toward a
# warm white; everything else dims:
#     lit:    color = mix(color, min(HI_GAIN color + HI_LIFT, 1), amount)   (keeps its hue)
#     others: color = color (1 - HI_DIM amount)
# and the lit part is drawn in front of everything, so all of it shows: its
# depth is squeezed into the nearest HI_DEPTH of the depth range (it keeps its
# own order inside, so the part still covers itself correctly):
#     z_ndc' = -1 + HI_DEPTH (z_ndc + 1)
# The page does the same (web/garden/shaders.js).
ROOTS_ID = 10
HI_GAIN, HI_LIFT, HI_DIM = 1.3, 0.08, 0.55
HI_DEPTH = 0.001
HI_DEC = "out float hiLift;\n"
# After VTK's own position code: the lit part to the front.
HI_FRONT = f"\n  if (hiLift > 0.0) gl_Position.z = -gl_Position.w + {HI_DEPTH} * (gl_Position.z + gl_Position.w);"
# The soil (geometry/soil.py) is drawn behind everything: its depth is
# squeezed into the farthest SOIL_SPAN of the range (keeping its own order,
# so its front faces hide its back ones), so whatever else is drawn, roots
# included, covers it:
#     z_ndc' = SOIL_FAR + SOIL_SPAN (z_ndc - 1) / 2       in [SOIL_FAR - SOIL_SPAN, SOIL_FAR]
# Each root gets a thin dark edge where it crosses the soil: its points are
# drawn a second time, EDGE_SCALE times as big (at least EDGE_MIN pixels more), in
# EDGE_COLOR, at depth ROOT_EDGE_Z: just in front of the soil and behind
# everything else, so the edge only shows over the soil, around the root.
SOIL_FAR, SOIL_SPAN = 0.9999, 0.01
ROOT_EDGE_Z = 0.989
EDGE_SCALE, EDGE_MIN = 2.2, 3.0
EDGE_COLOR = (0.020, 0.014, 0.010)
# The same numbers for the page's shader (build_web.py puts them in).
GLSL_HI_CONSTANTS = (f"\n#define HI_GAIN {HI_GAIN:.4f}\n#define HI_LIFT {HI_LIFT:.4f}\n#define HI_DIM {HI_DIM:.4f}\n"
                     f"#define HI_DEPTH {HI_DEPTH:.4f}\n#define ROOTS_ID {ROOTS_ID:.1f}\n"
                     f"#define SOIL_FAR {SOIL_FAR:.4f}\n#define SOIL_SPAN {SOIL_SPAN:.4f}\n"
                     f"#define ROOT_EDGE_Z {ROOT_EDGE_Z:.4f}\n#define EDGE_SCALE {EDGE_SCALE:.4f}\n#define EDGE_MIN {EDGE_MIN:.4f}\n"
                     "#define EDGE_COLOR vec3({:.4f}, {:.4f}, {:.4f})\n".format(*EDGE_COLOR))
def _hi(part):
    return f"\n  hiLift = uHi > 0.5 ? (abs({part} - uHi) < 0.5 ? uHiAmt : -uHiAmt) : 0.0;"
HI_FRAG = (f"\n  vec3 hiLit = min(ambientColor * {HI_GAIN} + {HI_LIFT}, vec3(1.0));"
           f"\n  ambientColor = hiLift > 0.0 ? mix(ambientColor, hiLit, hiLift) : ambientColor * (1.0 + {HI_DIM} * hiLift);"
           f"\n  hiLit = min(diffuseColor * {HI_GAIN} + {HI_LIFT}, vec3(1.0));"
           f"\n  diffuseColor = hiLift > 0.0 ? mix(diffuseColor, hiLit, hiLift) : diffuseColor * (1.0 + {HI_DIM} * hiLift);")

# --- Growing (geometry/growth.py, geometry/roots.py) ---------------------------
# The whole plant grows: every point, hair and root has the time it is born;
# the growth clock uGrow (seconds since the plant started growing) shows the
# points born so far and brightens the newest, so the growing tips glow for a
# moment:
#     shown = (uGrow >= born),   glow = shown (1 - smoothstep(0, uGrowGlow, uGrow - born))
# uGrowGlow = GROW_GLOW x the growth speed: the glow lasts GROW_GLOW seconds
# whatever the speed (the clock runs 2x at 2x speed). The page has the same code
# (web/garden/shaders.js).
GROW_GLOW = 0.35
GROW_DEC = "in float born;\nout float growShow;\nout float growGlow;\n"
# Once all its petals have dropped (uVital.w 1, the Garden's life cycle: geometry/lifecycle.py) the clock only runs
# back, as the plant dies back: it crumbles, each point up to CRUMBLE seconds after its neighbors (by its seed),
# without a glow, and its heads and leaves don't close again (OPEN_CLOCK).
from geometry.lifecycle import CRUMBLE  # noqa: E402
GROW = f"""
  bool gone = uVital.w >= 1.0;
  float age = uGrow - born - (gone ? {CRUMBLE:.4f} * seed : 0.0);
  growShow = step(0.0, age);
  growGlow = gone ? 0.0 : growShow * (1.0 - smoothstep(0.0, uGrowGlow, age));"""
OPEN_CLOCK = "(uVital.w >= 1.0 ? 1.0e6 : uGrow)"
GROW_COLOR = "vec3(1.0, 0.96, 0.86)"

# --- Opening (geometry/growth.py): buds swell and open, leaves unroll ---------
# Each point of a head or leaf carries its piece's pivot and axis (data
# "open"; the axis' length says which: 1 a head, 2 a leaf, 0 neither) and,
# as its born time, when the piece appeared. Its rest position is reshaped
# by how far the piece has opened, o = (uGrow - born) / HEAD_OPEN (LEAF_OPEN),
# 0..1. With d = p - pivot split into h along the axis and r across it:
#   a head: it swells from BUD_SIZE to full size over the first 60% (s), and
#           from 30% on its petals turn out (u): their reach is BUD_CLOSED of
#           its own and turned up the axis by BUD_LIFT of it while closed:
#               p' = pivot + s (a (h + (1 - u) BUD_LIFT |r|) + r mix(BUD_CLOSED, 1, u))
#   a leaf: it grows out from its base from LEAF_SIZE, and widens from
#           LEAF_FOLD of its width (folded lengthwise):
#               p' = pivot + s (a h + r mix(LEAF_FOLD, 1, ...))
# Fully open (o = 1, and whenever the plant isn't growing: uGrow is huge),
# p' = p exactly. The scale s also shortens the hairs on it. The page uses
# the same function (build_web.py puts it in); open_up is the NumPy reference.
from geometry.growth import HEAD_OPEN, LEAF_OPEN, MAX_PIECES, PIECE_CODE  # noqa: E402
BUD_SIZE, BUD_CLOSED, BUD_LIFT = 0.3, 0.22, 0.9
LEAF_SIZE, LEAF_FOLD = 0.2, 0.15
# The page (WebGL 1) has no room for pivot and axis on every point: each
# point carries its piece's number (1.., 0: none) in its code and the pieces'
# pivots and axes are uniform arrays of at most MAX_PIECES (geometry/growth.py,
# web/garden/web_entry.py pieces).
GLSL_OPEN = f"""
vec4 openUp(vec3 p, vec3 pivot, vec3 axisK, float born, float grow) {{
  float kind = length(axisK);
  if (kind < 0.5) return vec4(p, 1.0);
  vec3 a = axisK / kind;
  bool head = kind < 1.5;
  float o = clamp((grow - born) / (head ? {HEAD_OPEN:.4f} : {LEAF_OPEN:.4f}), 0.0, 1.0);
  if (o >= 1.0) return vec4(p, 1.0);   // open: exactly as built
  vec3 d = p - pivot;
  float h = dot(d, a);
  vec3 r = d - h * a;
  if (head) {{
    float s = mix({BUD_SIZE:.4f}, 1.0, smoothstep(0.0, 0.6, o));
    float u = smoothstep(0.3, 1.0, o);
    return vec4(pivot + s * (a * (h + (1.0 - u) * {BUD_LIFT:.4f} * length(r)) + r * mix({BUD_CLOSED:.4f}, 1.0, u)), s);
  }}
  float s = mix({LEAF_SIZE:.4f}, 1.0, smoothstep(0.0, 1.0, o));
  return vec4(pivot + s * (a * h + r * mix({LEAF_FOLD:.4f}, 1.0, smoothstep(0.2, 1.0, o))), s);
}}
"""


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def open_up(points, opening, born, grow):
    """GLSL_OPEN in NumPy: (positions (N, 3), scales (N,)) of these rest
    positions with their opening data (N, 6) and born times at growth clock `grow`."""
    p = np.asarray(points, dtype=float)
    opening = np.asarray(opening, dtype=float)
    pivot, axis = opening[:, :3], opening[:, 3:]
    kind = np.linalg.norm(axis, axis=1)
    moving = kind > 0.5
    a = axis / np.maximum(kind, 1e-9)[:, None]
    head = kind < 1.5
    o = np.clip((grow - np.asarray(born, dtype=float)) / np.where(head, HEAD_OPEN, LEAF_OPEN), 0.0, 1.0)
    d = p - pivot
    h = (d * a).sum(axis=1)
    r = d - h[:, None] * a
    s_head = BUD_SIZE + (1 - BUD_SIZE) * _smooth(0.0, 0.6, o)
    u = _smooth(0.3, 1.0, o)
    head_p = pivot + s_head[:, None] * (a * (h + (1 - u) * BUD_LIFT * np.linalg.norm(r, axis=1))[:, None]
                                        + r * (BUD_CLOSED + (1 - BUD_CLOSED) * u)[:, None])
    s_leaf = LEAF_SIZE + (1 - LEAF_SIZE) * _smooth(0.0, 1.0, o)
    leaf_p = pivot + s_leaf[:, None] * (a * h[:, None] + r * (LEAF_FOLD + (1 - LEAF_FOLD) * _smooth(0.2, 1.0, o))[:, None])
    moving &= o < 1.0   # open: exactly as built
    out = np.where(moving[:, None], np.where(head[:, None], head_p, leaf_p), p)
    scale = np.where(moving, np.where(head, s_head, s_leaf), 1.0)
    return out, scale


# --- Symptoms (geometry/conditions.py): how the plant shows its stress ---------
# uStress = (too wet, too dry, too cold, too hot), each 0..1. The plant wilts by
#     w = max(dry, 0.8 hot, 0.5 wet, 0.6 cold)
# (rotting roots and cold-limp leaves wilt it too): everything above the ground
# slumps outward from the stems' middle and down, more the higher it stands
# (h as in the wind's lean):  slump(p) = w h^2 (DROOP_OUT dir_xz, -DROOP_DOWN, ...)
# and each head and leaf (its pivot and axis, render/motion.py GLSL_OPEN) moves
# with its base and hangs from it: turned down about the level line across its
# axis by w DROOP_HEAD (DROOP_LEAF) radians. droop is the NumPy reference.
# Colors, by part (geometry/helpers.py PART_IDS), as amounts the fragment side
# mixes in (symptomColor): amt (yellow, brown, frost, faded), amt2 (bleach,
# purple, scorch, burn), a darkening and a frost sparkle. Each stress has its
# own signature, so the plant says what is wrong without its labels (distances
# from a piece's pivot: every flower shares one leaf model, about 0.9 long):
#   too wet   lower leaves turn yellow (in patches); the stem's foot goes dark
#             brown (rotting); the roots rot: brown and dark
#   too dry   leaves brown from their edges in (crisp tips) and dull; petals
#             dull and darken
#   too hot   pale tan scorch patches in the middle of the leaves; petal tips
#             bleach toward cream
#   too cold  leaves and stem tint purple; only hard cold (over 0.55) frosts
#             everything above the ground blue-white, with sparkles; leaves darken
# uStress2 = (hungry, overfed, wind-battered, 0), each 0..1 (geometry/conditions.py
# stress_vector2); they wilt it a little (0.4 hungry, 0.6 overfed, 0.7 wind) and:
#   hungry    the leaves yellow in a fine mottle, lowest first, the stem too;
#             the petals fade
#   overfed   leaf tips burn black-brown (fertilizer burn) on darker leaves; the
#             roots brown and darken (the soil grows a white salt crust)
#   wind      torn leaf edges brown in patches; petals bruise in brown spots
# uVital = (decline, rest, poor bloom, petal drop), each 0..1: how Flower Sim's plant fares (geometry/sim.py
# vitality; no petal drop of its own) or where the Garden's is in its life (geometry/lifecycle.py Life.look):
#   decline   a failing plant (health under 40; 1: dead) wilts by at least it,
#             its leaves and stem brown and darken, its petals fade, its roots
#             darken
#   rest      dormant: its colors muted (faded toward gray), petals and leaves
#   poor      a poor bloom, or a fading one: its petals faded
#   drop      its petals fall, one by one, the plant itself still upright; at 1 all have; the spent
#             flower every other bouquet has browns with them
from geometry.scene import ROOT as _STEMS  # noqa: E402
DROOP_OUT, DROOP_DOWN, DROOP_HEAD, DROOP_LEAF = 0.38, 0.55, 1.25, 1.05
# Shapes (render/motion.py droop): a too-dry leaf rolls up toward its upper side (its axis
# is its normal), by CURL radians per unit of distance from its base, so its tip curls most;
# a too-cold flower closes SHUT of the way back toward a bud (GLSL_OPEN's bud shape); a
# wind-battered plant leans over to one side (+x), more the higher it stands.
CURL, SHUT = 1.9, 0.75
# Torn leaves (wind-battered): the leaf is cut into cells TEAR_CELL across (by its place from
# its base, so they stay put); a cell farther out than TEAR_FROM is torn away (hidden) when its
# hash is under TEAR_MAX x the wind stress, so holes and ragged edges grow with it.
# Falling petals: petal and floret cells (SHED_CELL across) come loose one by one as the drop
# amount rises (Flower Sim's failing plant: all of it; in the Garden only the worst stress,
# 0.9..1, and at most SHED_GARDEN), each drifting down to lie flat on the soil (SHED_SPREAD out from
# the stems). The cells use a hash without sines (the same in float32 and float64).
TEAR_CELL, TEAR_FROM, TEAR_MAX = 10.0, (0.15, 0.4), 0.6
SHED_CELL, SHED_SPREAD, SHED_SHARP, SHED_GARDEN = 5.0, 0.5, 25.0, 0.25   # SHED_SHARP: a cell is on the plant or on
# the soil, except while the drop amount passes it; SHED_GARDEN: the most the Garden drops
PETAL_IDS = (1.0, 2.0)   # geometry/helpers.py PART_IDS petal, floret
LEAN_SIDE, LEAN_DOWN = 1.30, 0.25
LEAF_ID, STEM_ID = 8.0, 9.0
YELLOW, BROWN, FROST, FADED = (0.78, 0.70, 0.26), (0.42, 0.27, 0.12), (0.78, 0.88, 1.0), (0.95, 0.93, 0.88)
BLEACH, PURPLE, SCORCH, BURN = (0.98, 0.94, 0.84), (0.40, 0.22, 0.46), (0.84, 0.77, 0.55), (0.22, 0.12, 0.06)
_C = lambda c: "vec3({:.4f}, {:.4f}, {:.4f})".format(*c)  # noqa: E731
GLSL_SYMPTOM = f"""
float wiltOf(vec4 st, vec4 st2, vec4 v) {{
  return max(max(max(max(st.y, 0.8 * st.w), max(0.5 * st.x, 0.6 * st.z)), v.x), max(0.4 * st2.x, max(0.6 * st2.y, 0.7 * st2.z)));
}}
vec3 slump(vec3 p, float w, float lean) {{
  float h = max(p.y - ({GROUND:.4f}), 0.0) / {SIDE:.4f};
  vec2 out2 = p.xz - vec2({_STEMS[0]:.4f}, {_STEMS[2]:.4f});
  float r = length(out2);
  vec2 dir = r > 1e-4 ? out2 / r : vec2(0.0);
  return w * h * h * vec3(dir.x * {DROOP_OUT:.4f}, -{DROOP_DOWN:.4f}, dir.y * {DROOP_OUT:.4f})
         + lean * h * h * vec3({LEAN_SIDE:.4f}, -{LEAN_DOWN:.4f}, 0.0);
}}
vec3 turn(vec3 d, vec3 k, float ang) {{
  float c = cos(ang), s = sin(ang);
  return d * c + cross(k, d) * s + k * dot(k, d) * (1.0 - c);
}}
vec3 droop(vec3 p, vec3 pivot, vec3 axisK, vec4 st, vec4 st2, vec4 v) {{
  float w = wiltOf(st, st2, v);
  if (w <= 0.0) return p;
  float kind = length(axisK);
  if (kind < 0.5) return p + slump(p, w, st2.z);
  vec3 a = axisK / kind;
  vec3 d = p - pivot;
  float h = dot(d, a);
  vec3 r = d - h * a;
  float rl = length(r);
  if (kind > 1.5 && st.y > 0.0 && rl > 1e-4) {{   // too dry: the leaf rolls up, more toward its tip
    d = turn(d, normalize(cross(r / rl, a)), st.y * {CURL:.4f} * rl);
  }} else if (kind < 1.5 && st.z > 0.0) {{        // too cold: the flower closes back toward a bud
    float u = 1.0 - {SHUT:.4f} * st.z;
    d = a * (h + (1.0 - u) * {BUD_LIFT:.4f} * rl) + r * ({BUD_CLOSED:.4f} + {1 - BUD_CLOSED:.4f} * u);
  }}
  vec3 k = cross(a, vec3(0.0, 1.0, 0.0));
  float kl = length(k);
  k = kl > 0.1 ? k / kl : vec3(1.0, 0.0, 0.0);
  d = turn(d, k, -w * (kind < 1.5 ? {DROOP_HEAD:.4f} : {DROOP_LEAF:.4f}));
  return pivot + slump(pivot, w, st2.z) + d;
}}
float cellHash(vec3 q) {{
  vec3 p3 = fract(q * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}}
float torn(vec3 rest, float part, vec3 pivot, vec3 axisK, vec4 st2) {{   // 1: this leaf cell is torn away
  if (st2.z <= 0.0 || abs(part - {LEAF_ID:.1f}) > 0.5 || length(axisK) < 1.5) return 0.0;
  float far = smoothstep({TEAR_FROM[0]:.4f}, {TEAR_FROM[1]:.4f}, length(rest - pivot));
  return cellHash(floor((rest - pivot) * {TEAR_CELL:.4f}) + 7.0) < {TEAR_MAX:.4f} * st2.z * far ? 1.0 : 0.0;
}}
float dropOf(vec4 st, vec4 v) {{
  return max(max(v.x, v.w), {SHED_GARDEN:.4f} * smoothstep(0.9, 1.0, max(max(st.x, st.y), max(st.z, st.w))));
}}
vec3 shed(vec3 p, vec3 rest, float part, vec3 pivot, vec4 st, vec4 v) {{   // a loose petal cell falls to the soil
  if (part < {PETAL_IDS[0] - 0.5:.1f} || part > {PETAL_IDS[1] + 0.5:.1f}) return p;
  float drop = dropOf(st, v);
  if (drop <= 0.0) return p;
  vec3 cell = floor((rest - pivot) * {SHED_CELL:.4f});
  float f = clamp((drop - 0.9 * cellHash(cell + 3.0)) * {SHED_SHARP:.4f}, 0.0, 1.0);
  if (f <= 0.0) return p;
  vec2 out2 = p.xz - vec2({_STEMS[0]:.4f}, {_STEMS[2]:.4f});
  vec2 jit = vec2(cellHash(cell + 11.0), cellHash(cell + 23.0)) - 0.5;
  vec3 land = vec3(p.x + {SHED_SPREAD:.4f} * (out2.x + jit.x), {GROUND + 0.05:.4f} + 0.06 * (rest.y - pivot.y),
                   p.z + {SHED_SPREAD:.4f} * (out2.y + jit.y));
  return mix(p, land, f * f);
}}
vec4 symptomAmounts(vec3 p, float part, float s, vec3 pivot, vec3 axisK, vec4 st, vec4 st2, vec4 v, float t, out float dark, out float spark, out vec4 amt2) {{
  vec4 amt = vec4(0.0);
  amt2 = vec4(0.0);
  dark = 1.0;
  spark = 0.0;
  if (st == vec4(0.0) && st2 == vec4(0.0) && v == vec4(0.0)) return amt;   // a happy plant: nothing to do (most of the time)
  float low = 1.0 - smoothstep({GROUND + 0.4:.4f}, {GROUND + 2.2:.4f}, p.y);
  float base = 1.0 - smoothstep({GROUND + 0.05:.4f}, {GROUND + 0.6:.4f}, p.y);
  float kind = length(axisK);
  float dist = length(p - pivot);
  float edge = kind > 1.5 ? smoothstep(0.10, 0.35, dist) : 0.0;
  float tip = kind > 1.5 ? smoothstep(0.55, 0.85, dist) : 0.0;
  float mid = kind > 1.5 ? smoothstep(0.15, 0.35, dist) * (1.0 - smoothstep(0.55, 0.75, dist)) : 0.0;
  float patchy = 0.6 + 0.4 * step(0.55, fract(s * 53.0));
  float mottle = 0.55 + 0.45 * step(0.35, fract(s * 17.0));
  if (abs(part - {LEAF_ID:.1f}) < 0.5) {{
    amt.x = max(st.x * (0.25 + 0.75 * low) * patchy, 0.85 * st2.x * (0.4 + 0.6 * low) * mottle);
    amt.y = max(max(st.y * (0.25 + 0.75 * edge), 0.25 * st.w * edge), 0.6 * st2.z * edge * patchy);
    amt.w = 0.35 * st.y;
    amt2 = vec4(0.0, 0.6 * st.z, 0.8 * st.w * mid * patchy, 0.85 * st2.y * tip);
    dark = (1.0 - 0.3 * st.z) * (1.0 - 0.2 * st2.y);
  }} else if (abs(part - {STEM_ID:.1f}) < 0.5) {{
    amt.x = max(0.4 * st.x * low, 0.35 * st2.x);
    amt.y = 0.7 * st.x * base;
    amt2.y = 0.45 * st.z;
    dark = (1.0 - 0.2 * st.z) * (1.0 - 0.45 * st.x * base);
  }} else if (abs(part - {ROOTS_ID:.1f}) < 0.5) {{
    amt.y = max(0.85 * st.x, 0.5 * st2.y);
    dark = 1.0 - 0.45 * st.x - 0.2 * st2.y;
  }} else if (part > 0.5) {{
    float petalTip = kind > 0.5 ? smoothstep(0.35, 0.75, dist) : 1.0;
    amt.w = max(max(0.3 * st.w, 0.45 * st2.x), 0.3 * st.y);
    amt.y = 0.55 * st2.z * step(0.7, fract(s * 37.0));
    amt2.x = 0.8 * st.w * petalTip;
    dark = (1.0 - 0.15 * st.z) * (1.0 - 0.25 * st.y);
  }}
  if (abs(part - {ROOTS_ID:.1f}) > 0.5 && p.y > {GROUND:.4f}) {{
    amt.z = smoothstep(0.55, 1.0, st.z);
    spark = amt.z * step(0.985, fract(s * 91.0 + t * 0.35)) * 0.6;
  }}
  if (v != vec4(0.0)) {{   // failing, resting, a poor bloom
    if (abs(part - {LEAF_ID:.1f}) < 0.5) {{
      amt.y = max(amt.y, 0.75 * v.x); amt.w = max(amt.w, 0.7 * v.y); dark *= 1.0 - 0.25 * v.x - 0.15 * v.y;
    }} else if (abs(part - {STEM_ID:.1f}) < 0.5) {{
      amt.y = max(amt.y, 0.7 * v.x); amt.w = max(amt.w, 0.6 * v.y); dark *= 1.0 - 0.2 * v.x - 0.15 * v.y;
    }} else if (abs(part - {ROOTS_ID:.1f}) < 0.5) {{
      amt.y = max(amt.y, 0.6 * v.x); dark *= 1.0 - 0.3 * v.x;
    }} else if (part > 0.5) {{
      amt.y = max(amt.y, 0.75 * v.x);
      amt.w = max(amt.w, max(0.2 * v.x, max(0.6 * v.y, 0.75 * v.z))); dark *= 1.0 - 0.45 * v.x - 0.15 * v.y;
    }} else {{   // the spent flower (no part of its own) browns as the others' petals fall
      amt.y = max(amt.y, 0.75 * v.w); amt.w = max(amt.w, 0.3 * v.w); dark *= 1.0 - 0.35 * v.w;
    }}
  }}
  return amt;
}}
vec3 symptomColor(vec3 c, vec4 amt, vec4 amt2, float dark, float spark) {{
  c = mix(c, {_C(YELLOW)}, amt.x);
  c = mix(c, {_C(BROWN)}, amt.y);
  c = mix(c, {_C(SCORCH)}, amt2.z);
  c = mix(c, {_C(BURN)}, amt2.w);
  c = mix(c, {_C(PURPLE)}, amt2.y);
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, mix(vec3(g), {_C(FADED)}, 0.35), amt.w);
  c = mix(c, {_C(BLEACH)}, amt2.x);
  c *= dark;
  return mix(c, {_C(FROST)}, 0.3 * amt.z) + vec3(spark);
}}
"""


def _droop_slump(p, w, lean=0.0):
    p = np.asarray(p, dtype=float)
    h = np.maximum(p[:, 1] - GROUND, 0.0) / SIDE
    out = p[:, [0, 2]] - np.array([_STEMS[0], _STEMS[2]])
    r = np.linalg.norm(out, axis=1)
    d = np.where(r[:, None] > 1e-4, out / np.maximum(r, 1e-12)[:, None], 0.0)
    k = (w * h * h)[:, None] if np.ndim(w) else w * (h * h)[:, None]
    out = k * np.stack([d[:, 0] * DROOP_OUT, -np.full(len(p), DROOP_DOWN), d[:, 1] * DROOP_OUT], axis=1)
    return out + lean * (h * h)[:, None] * np.array([LEAN_SIDE, -LEAN_DOWN, 0.0])


def _turn(d, k, ang):
    c, s = np.cos(ang)[:, None], np.sin(ang)[:, None]
    return d * c + np.cross(k, d) * s + k * (k * d).sum(axis=1, keepdims=True) * (1 - c)


NO_VITAL = (0.0, 0.0, 0.0, 0.0)   # (the functions take Flower Sim's three too: no petal drop)
NO_STRESS2 = (0.0, 0.0, 0.0, 0.0)


def wilt_of(stress, vital=NO_VITAL, stress2=NO_STRESS2):
    wet, dry, cold, hot = stress
    hungry, overfed, wind = stress2[:3]
    return max(dry, 0.8 * hot, 0.5 * wet, 0.6 * cold, vital[0], 0.4 * hungry, 0.6 * overfed, 0.7 * wind)


def droop(points, opening, stress, vital=NO_VITAL, stress2=NO_STRESS2):
    """GLSL droop in NumPy: the rest positions (N, 3) of a plant this stressed
    (wet, dry, cold, hot; stress2: hungry, overfed, wind), with their opening data (N, 6); vital: how it
    fares (decline, rest, poor, petal drop)."""
    p = np.asarray(points, dtype=float)
    w = wilt_of(stress, vital, stress2)
    if w <= 0:
        return p.copy()
    dry, cold, lean = stress[1], stress[2], stress2[2]
    opening = np.zeros((len(p), 6)) if opening is None else np.asarray(opening, dtype=float)
    pivot, axis = opening[:, :3], opening[:, 3:]
    kind = np.linalg.norm(axis, axis=1)
    out = p + _droop_slump(p, w, lean)  # noqa
    piece = kind > 0.5
    if piece.any():
        a = axis[piece] / kind[piece, None]
        kp = kind[piece]
        d = p[piece] - pivot[piece]
        h = (d * a).sum(axis=1)
        r = d - h[:, None] * a
        rl = np.linalg.norm(r, axis=1)
        curl = (kp > 1.5) & (dry > 0) & (rl > 1e-4)
        if curl.any():   # too dry: the leaf rolls up, more toward its tip
            ck = np.cross(r[curl] / rl[curl, None], a[curl])
            ck /= np.linalg.norm(ck, axis=1, keepdims=True)
            d[curl] = _turn(d[curl], ck, dry * CURL * rl[curl])
        shut = (kp < 1.5) & (cold > 0)
        if shut.any():   # too cold: the flower closes back toward a bud
            u = 1 - SHUT * cold
            d[shut] = (a[shut] * (h[shut] + (1 - u) * BUD_LIFT * rl[shut])[:, None]
                       + r[shut] * (BUD_CLOSED + (1 - BUD_CLOSED) * u))
        k = np.cross(a, [0.0, 1.0, 0.0])
        kl = np.linalg.norm(k, axis=1)
        k = np.where(kl[:, None] > 0.1, k / np.maximum(kl, 1e-12)[:, None], [1.0, 0.0, 0.0])
        ang = -w * np.where(kp < 1.5, DROOP_HEAD, DROOP_LEAF)
        out[piece] = pivot[piece] + _droop_slump(pivot[piece], w, lean) + _turn(d, k, ang)
    return out


def _cell_hash(q):
    p3 = ((np.asarray(q, np.float32) * np.float32(0.1031)) % np.float32(1.0)).astype(np.float32)
    p3 = (p3 + (p3 * (p3[:, [1, 2, 0]] + np.float32(33.33))).sum(axis=1, keepdims=True, dtype=np.float32)).astype(np.float32)
    return (((p3[:, 0] + p3[:, 1]) * p3[:, 2]) % np.float32(1.0)).astype(np.float32)


def torn(rest, part_ids, opening, stress2=NO_STRESS2):
    """GLSL torn in NumPy: which points (at their opened rest places) are torn away (hidden)."""
    rest = np.asarray(rest, float)
    part = np.asarray(part_ids, float)
    opening = np.zeros((len(rest), 6)) if opening is None else np.asarray(opening, float)
    wind = stress2[2]
    if wind <= 0:
        return np.zeros(len(rest), bool)
    rel = rest - opening[:, :3]
    far = _smooth(TEAR_FROM[0], TEAR_FROM[1], np.linalg.norm(rel, axis=1))
    leafy = (np.abs(part - LEAF_ID) < 0.5) & (np.linalg.norm(opening[:, 3:], axis=1) >= 1.5)
    return leafy & (_cell_hash(np.floor(rel * TEAR_CELL) + 7.0) < np.float32(TEAR_MAX * wind) * far)


def drop_of(stress, vital=NO_VITAL):
    return max(vital[0], vital[3] if len(vital) > 3 else 0.0, SHED_GARDEN * float(_smooth(0.9, 1.0, np.array([max(stress)]))[0]))


def shed(points, rest, part_ids, opening, stress, vital=NO_VITAL):
    """GLSL shed in NumPy: loose petal cells (of a plant this stressed) moved toward the soil."""
    p = np.asarray(points, float).copy()
    rest = np.asarray(rest, float)
    part = np.asarray(part_ids, float)
    drop = drop_of(stress, vital)
    petal = (part > PETAL_IDS[0] - 0.5) & (part < PETAL_IDS[1] + 0.5)
    if drop <= 0 or not petal.any():
        return p
    opening = np.zeros((len(p), 6)) if opening is None else np.asarray(opening, float)
    cell = np.floor((rest[petal] - opening[petal, :3]) * SHED_CELL)
    f = np.clip((drop - 0.9 * _cell_hash(cell + 3.0)) * SHED_SHARP, 0.0, 1.0)
    q = p[petal]
    out2 = q[:, [0, 2]] - np.array([_STEMS[0], _STEMS[2]])
    jit = np.stack([_cell_hash(cell + 11.0), _cell_hash(cell + 23.0)], axis=1) - 0.5
    land = np.stack([q[:, 0] + SHED_SPREAD * (out2[:, 0] + jit[:, 0]),
                     GROUND + 0.05 + 0.06 * (rest[petal, 1] - opening[petal, 1]),
                     q[:, 2] + SHED_SPREAD * (out2[:, 1] + jit[:, 1])], axis=1)
    p[petal] = q + (land - q) * (f * f)[:, None]
    return p


def symptom_colors(points, colors, part_ids, seeds, opening, stress, t, vital=NO_VITAL, stress2=NO_STRESS2):
    """GLSL symptomAmounts + symptomColor in NumPy: the colors (N, 3) of these points (at their rest
    positions, opened) of a plant this stressed, at time t."""
    p = np.asarray(points, float)
    c = np.asarray(colors, float).copy()
    part = np.asarray(part_ids, float)
    s = np.asarray(seeds, float)
    opening = np.zeros((len(p), 6)) if opening is None else np.asarray(opening, float)
    wet, dry, cold, hot = stress
    hungry, overfed, wind = stress2[:3]
    n = len(p)
    amt, amt2 = np.zeros((n, 4)), np.zeros((n, 4))
    dark = np.ones(n)
    low = 1 - _smooth(GROUND + 0.4, GROUND + 2.2, p[:, 1])
    base = 1 - _smooth(GROUND + 0.05, GROUND + 0.6, p[:, 1])
    kind = np.linalg.norm(opening[:, 3:], axis=1)
    dist = np.linalg.norm(p - opening[:, :3], axis=1)
    leafy = kind > 1.5
    edge = np.where(leafy, _smooth(0.10, 0.35, dist), 0.0)
    tip = np.where(leafy, _smooth(0.55, 0.85, dist), 0.0)
    mid = np.where(leafy, _smooth(0.15, 0.35, dist) * (1 - _smooth(0.55, 0.75, dist)), 0.0)
    patch = 0.6 + 0.4 * (((s * 53.0) % 1.0) >= 0.55)
    mottle = 0.55 + 0.45 * (((s * 17.0) % 1.0) >= 0.35)
    leaf, stem, root = (np.abs(part - LEAF_ID) < 0.5, np.abs(part - STEM_ID) < 0.5, np.abs(part - ROOTS_ID) < 0.5)
    bloom = (part > 0.5) & ~leaf & ~stem & ~root
    amt[leaf, 0] = np.maximum(wet * (0.25 + 0.75 * low) * patch, 0.85 * hungry * (0.4 + 0.6 * low) * mottle)[leaf]
    amt[leaf, 1] = np.maximum(np.maximum(dry * (0.25 + 0.75 * edge), 0.25 * hot * edge), 0.6 * wind * edge * patch)[leaf]
    amt[leaf, 3] = 0.35 * dry
    amt2[leaf, 1] = 0.6 * cold
    amt2[leaf, 2] = (0.8 * hot * mid * patch)[leaf]
    amt2[leaf, 3] = (0.85 * overfed * tip)[leaf]
    dark[leaf] = (1 - 0.3 * cold) * (1 - 0.2 * overfed)
    amt[stem, 0] = np.maximum(0.4 * wet * low, 0.35 * hungry)[stem]
    amt[stem, 1] = (0.7 * wet * base)[stem]
    amt2[stem, 1] = 0.45 * cold
    dark[stem] = ((1 - 0.2 * cold) * (1 - 0.45 * wet * base))[stem]
    amt[root, 1] = max(0.85 * wet, 0.5 * overfed)
    dark[root] = 1 - 0.45 * wet - 0.2 * overfed
    petal_tip = np.where(kind > 0.5, _smooth(0.35, 0.75, dist), 1.0)
    amt[bloom, 3] = max(0.3 * hot, 0.45 * hungry, 0.3 * dry)
    amt[bloom, 1] = (0.55 * wind * (((s * 37.0) % 1.0) >= 0.7))[bloom]
    amt2[bloom, 0] = (0.8 * hot * petal_tip)[bloom]
    dark[bloom] = (1 - 0.15 * cold) * (1 - 0.25 * dry)
    above = ~root & (p[:, 1] > GROUND)
    frost = _smooth(0.55, 1.0, np.array([cold]))[0]
    amt[above, 2] = frost
    spark = np.where(above, frost * (((s * 91.0 + t * 0.35) % 1.0) >= 0.985) * 0.6, 0.0)
    down, rest, poor = vital[:3]
    if any(vital):
        for where, brown, fade, darker, dim in ((leaf, 0.75, 0.7, 0.25, 0.15), (stem, 0.7, 0.6, 0.2, 0.15),
                                                (root, 0.6, 0.0, 0.3, 0.0), (bloom, 0.75, 0.0, 0.45, 0.15)):
            amt[where, 1] = np.maximum(amt[where, 1], brown * down)
            amt[where, 3] = np.maximum(amt[where, 3], fade * rest)
            dark[where] *= 1 - darker * down - dim * rest
        amt[bloom, 3] = np.maximum(amt[bloom, 3], max(0.2 * down, 0.6 * rest, 0.75 * poor))
        spent, fallen = part <= 0.5, vital[3] if len(vital) > 3 else 0.0
        amt[spent, 1] = np.maximum(amt[spent, 1], 0.75 * fallen)
        amt[spent, 3] = np.maximum(amt[spent, 3], 0.3 * fallen)
        dark[spent] *= 1 - 0.35 * fallen
    mix = lambda a, b, k: a + (np.asarray(b) - a) * k[:, None]  # noqa: E731
    c = mix(c, YELLOW, amt[:, 0])
    c = mix(c, BROWN, amt[:, 1])
    c = mix(c, SCORCH, amt2[:, 2])
    c = mix(c, BURN, amt2[:, 3])
    c = mix(c, PURPLE, amt2[:, 1])
    g = c @ np.array([0.3, 0.59, 0.11])
    c = mix(c, g[:, None] + (np.asarray(FADED) - g[:, None]) * 0.35, amt[:, 3])
    c = mix(c, BLEACH, amt2[:, 0])
    c *= dark[:, None]
    return mix(c, FROST, 0.3 * amt[:, 2]) + spark[:, None]


# --- The grow lamp: a soft warm light at the top of the box --------------------
# The points carry their shading in their colors (no normals here), so the lamp
# works by place: a point is brightened by how near it is to the lamp
# (1 / (1 + (d / LAMP_REACH)^2)) and how nearly below it (a wide cone, LAMP_EDGE
# .. LAMP_CORE as the cosine from straight down), times LAMP_GAIN, warm white
# (LAMP_COLOR); dark colors also get a small lift (LAMP_LIFT) so they don't sink
# into the black. Under the ground (the roots) it doesn't reach. On the soil's
# top it makes a soft pool around the stems (LAMP_POOL from the stems out to
# LAMP_POOL_EDGE), and the sides get a little. uLamp (0..1) is how bright it is;
# the weather's light (uLight) comes after it, so a storm dims it too. How strong it is,
# and the backdrop behind the box, come from the Light setting (geometry/lighting.py).
LAMP_AT = (float(_STEMS[0]), GROUND + SIDE + 0.4, float(_STEMS[2]))
LAMP_REACH, LAMP_GAIN, LAMP_LIFT = 3.0, 0.55, 0.035
LAMP_EDGE, LAMP_CORE = 0.70, 0.97
LAMP_COLOR = (1.0, 0.93, 0.80)
LAMP_POOL, LAMP_POOL_EDGE, LAMP_POOL_GAIN, LAMP_SIDE_GAIN = 0.15, 1.45, 0.70, 0.08
# The ground bounce (uBounce, its own tick in geometry/lighting.py): light thrown back up by the soil, a warm glow on whatever is near
# the surface by the stems (the lower stems, the bulb, the roots just under it): strongest at the
# ground, gone BOUNCE_UP above it and BOUNCE_DOWN below, and BOUNCE_WIDE out from the stems.
BOUNCE_GAIN, BOUNCE_UP, BOUNCE_DOWN, BOUNCE_WIDE = 0.45, 0.9, 0.8, 1.8
BOUNCE_COLOR = (1.0, 0.84, 0.62)
# The fill light (uFill, from the Light setting, geometry/lighting.py): it lifts the shadows, not
# the highlights. A color is brightened by fill * (1 - its brightness)^2 times itself, plus a little
# (FILL_ADD) so near-black still shows: a dark leaf or a deep red flower comes up, a white one hardly
# changes. Everywhere in the box, the roots too (the soil not: it must stay darker than the roots).
FILL_ADD = 0.05
GLSL_LAMP = f"""
float lampAmount(vec3 p) {{
  vec3 d = {_C(LAMP_AT)} - p;
  float dist = max(length(d), 1e-4);
  float cone = smoothstep({LAMP_EDGE:.4f}, {LAMP_CORE:.4f}, d.y / dist);
  return step({GROUND:.4f}, p.y) * cone / (1.0 + dist * dist / {LAMP_REACH * LAMP_REACH:.4f});
}}
float bounceAmount(vec3 p) {{
  float h = p.y - {GROUND:.4f};
  float r = length(p.xz - vec2({LAMP_AT[0]:.4f}, {LAMP_AT[2]:.4f}));
  return (1.0 - smoothstep(0.0, h > 0.0 ? {BOUNCE_UP:.4f} : {BOUNCE_DOWN:.4f}, abs(h))) * (1.0 - smoothstep(0.0, {BOUNCE_WIDE:.4f}, r));
}}
vec3 lampMul(vec3 p, float lamp, float bounce) {{
  return vec3(1.0) + lamp * {LAMP_GAIN:.4f} * lampAmount(p) * {_C(LAMP_COLOR)} + bounce * {BOUNCE_GAIN:.4f} * bounceAmount(p) * {_C(BOUNCE_COLOR)};
}}
vec3 lampAdd(vec3 p, float lamp) {{ return lamp * {LAMP_LIFT:.4f} * lampAmount(p) * {_C(LAMP_COLOR)}; }}
vec3 lampLit(vec3 c, vec3 p, float lamp, float bounce) {{ return c * lampMul(p, lamp, bounce) + lampAdd(p, lamp); }}
vec3 fillLit(vec3 c, float fill) {{
  float s = 1.0 - clamp(dot(c, vec3(0.3, 0.59, 0.11)), 0.0, 1.0);
  return c * (1.0 + fill * s * s) + {FILL_ADD:.4f} * fill * s * s;
}}
vec3 lampPool(vec3 c, vec3 p, bool top, float lamp) {{
  float r = length(p.xz - vec2({LAMP_AT[0]:.4f}, {LAMP_AT[2]:.4f}));
  float k = lamp * (top ? {LAMP_POOL_GAIN:.4f} * (1.0 - smoothstep({LAMP_POOL:.4f}, {LAMP_POOL_EDGE:.4f}, r))
                        : {LAMP_SIDE_GAIN:.4f} * (1.0 - smoothstep(0.0, 2.6, r)));
  return c * (vec3(1.0) + k * {_C(LAMP_COLOR)});
}}
"""


def lamp_lit(colors, points, lamp=1.0, bounce=None):
    """GLSL lampLit in NumPy: colors (N, 3) of points (N, 3) under the lamp (and its ground bounce: as strong
    as the lamp unless given)."""
    bounce = lamp if bounce is None else bounce
    p = np.asarray(points, float)
    d = np.asarray(LAMP_AT) - p
    dist = np.maximum(np.linalg.norm(d, axis=1), 1e-4)
    t = np.clip((d[:, 1] / dist - LAMP_EDGE) / (LAMP_CORE - LAMP_EDGE), 0.0, 1.0)
    amount = (p[:, 1] >= GROUND) * t * t * (3 - 2 * t) / (1 + dist ** 2 / LAMP_REACH ** 2)
    k = (lamp * LAMP_GAIN * amount)[:, None]
    mul = 1 + k * np.asarray(LAMP_COLOR) + (bounce * BOUNCE_GAIN * bounce_amount(p))[:, None] * np.asarray(BOUNCE_COLOR)
    return np.asarray(colors, float) * mul + k * (LAMP_LIFT / LAMP_GAIN) * np.asarray(LAMP_COLOR)


def bounce_amount(points):
    """GLSL bounceAmount in NumPy."""
    p = np.asarray(points, float)
    h = p[:, 1] - GROUND
    r = np.hypot(p[:, 0] - LAMP_AT[0], p[:, 2] - LAMP_AT[2])
    up = np.where(h > 0, BOUNCE_UP, BOUNCE_DOWN)
    t = np.clip(np.abs(h) / up, 0.0, 1.0)
    return (1 - t * t * (3 - 2 * t)) * (1 - _smooth(0.0, BOUNCE_WIDE, r))


def fill_lit(colors, fill):
    """GLSL fillLit in NumPy."""
    c = np.asarray(colors, float)
    s = (1 - np.clip(c @ np.array([0.3, 0.59, 0.11]), 0, 1))[:, None] ** 2
    return c * (1 + fill * s) + FILL_ADD * fill * s


# Fragment side: the growing glow and the lit-up part; fade the color's
# opacity; drop points that are invisible (not grown yet, or blown away).
FRAG_DEC = ("//VTK::Color::Dec\nin float fadeVis;\nin float growShow;\nin float growGlow;\nin float hiLift;\n"
            "in vec3 lampM;\nin vec3 lampA;\nin float lampF;\nin vec4 symAmt;\nin vec4 symAmt2;\nin float symDark;\nin float symSpark;\n" + GLSL_SYMPTOM.split("vec3 symptomColor")[0].split("float wiltOf")[0]
            + "vec3 symptomColor" + GLSL_SYMPTOM.split("vec3 symptomColor")[1] + GLSL_LAMP)
# The weather's light (geometry/weather.py "light"): every color times uLight.
# (only the diffuse color carries the points' colors here: the ambient one is black, and must stay so)
LIGHT = ("  ambientColor *= uLight;\n"
         "  diffuseColor = (symptomColor(diffuseColor, symAmt, symAmt2, symDark, symSpark) * lampM + lampA) * uLight;\n")
LIGHT = LIGHT.replace("(symptomColor(diffuseColor, symAmt, symAmt2, symDark, symSpark) * lampM", "(fillLit(symptomColor(diffuseColor, symAmt, symAmt2, symDark, symSpark), lampF) * lampM")
FRAG_IMPL = ("//VTK::Color::Impl\n" + LIGHT +
             f"  ambientColor = mix(ambientColor, {GROW_COLOR}, 0.55*growGlow);\n"
             f"  diffuseColor = mix(diffuseColor, {GROW_COLOR}, 0.55*growGlow);" + HI_FRAG + "\n"
             "  opacity *= fadeVis * growShow;\n  if (opacity < 0.01) discard;")

# Declarations (point layer / hair layer).
OPEN_DEC = "in vec3 openPivot;\nin vec3 openAxis;\n" + GLSL_OPEN
SYM_DEC = ("out vec4 symAmt;\nout vec4 symAmt2;\nout float symDark;\nout float symSpark;\nout vec3 lampM;\nout vec3 lampA;\nout float lampF;\n" + GLSL_SYMPTOM.split("vec3 symptomColor")[0]
           + GLSL_LAMP)
# The lamp on a point (at its rest place), for the fragment side: color * lampM + lampA.
LAMP = "\n  lampM = lampMul(vertexMC.xyz, uLamp, uBounce);\n  lampA = lampAdd(vertexMC.xyz, uLamp);\n  lampF = uFill;\n"
POINT_DEC = ("//VTK::PositionVC::Dec\nin float seed;\nin float partId;\n" + GROW_DEC + HI_DEC + OPEN_DEC + GLSL_MOTION
             + GLSL_GUST + SYM_DEC + GLSL_FADE)
HAIR_DEC = ("//VTK::PositionVC::Dec\nin float seed;\nin vec3 hairVec;\nin float hairTip;\nin float partId;\n" + GROW_DEC
            + HI_DEC + OPEN_DEC + GLSL_MOTION + GLSL_GUST + SYM_DEC + GLSL_HAIR + GLSL_FADE)

# Body: reshape the rest position as the piece opens (GLSL_OPEN), compute the
# moved position, then make VTK's own code use it in place of the rest
# position `vertexMC` (an input, so it can't be assigned).
SYM = ("  vec3 sunk = shed(droop(opened.xyz, openPivot, openAxis, uStress, uStress2, uVital), opened.xyz, partId, openPivot, uStress, uVital);\n"
       "  symAmt = symptomAmounts(opened.xyz, partId, seed, openPivot, openAxis, uStress, uStress2, uVital, uT, symDark, symSpark, symAmt2);\n")
TORN = "\n  growShow *= 1.0 - torn(opened.xyz, partId, openPivot, openAxis, uStress2);"
POINT_IMPL = ("vec4 opened = openUp(vertexMC.xyz, openPivot, openAxis, born, " + OPEN_CLOCK + ");\n" + SYM + LAMP +
              "  vec3 movedP = mix(sunk, displaceRest(sunk, seed, uT) + gustOffset(sunk, uGust, uT), uSway);" + GROW + TORN + _hi("partId") + WIND + HI_FRONT)
HAIR_IMPL = ("vec4 opened = openUp(vertexMC.xyz, openPivot, openAxis, born, " + OPEN_CLOCK + ");\n" + SYM + LAMP +
             "  vec3 movedP = mix(sunk, displaceRest(sunk, seed, uT) + gustOffset(sunk, uGust, uT), uSway)"
             " + hairTip * opened.w * hairOffset(hairVec, seed, uT);"
             + GROW + TORN + _hi("partId") + WIND + HI_FRONT)


# --- Roots (geometry/roots.py): they grow into the soil ------------------------
# They sway like the rest of the plant (displaceRest), blown away by the
# same wind as the bouquet, and grow like it (GROW).
ROOT_DEC = "//VTK::PositionVC::Dec\nin float seed;\n" + GROW_DEC + HI_DEC + GLSL_MOTION + GLSL_GUST + SYM_DEC + GLSL_FADE
ROOT_IMPL = (LAMP + f"\n  symAmt = symptomAmounts(vertexMC.xyz, {ROOTS_ID:.1f}, seed, vec3(0.0), vec3(0.0), uStress, uStress2, uVital, uT, symDark, symSpark, symAmt2);"
             "\n  vec3 movedP = mix(vertexMC.xyz, displaceRest(vertexMC.xyz, seed, uT) + gustOffset(vertexMC.xyz, uGust, uT), uSway);" + GROW + _hi(f"{ROOTS_ID}.0") + WIND + HI_FRONT)
ROOT_FRAG_DEC, ROOT_FRAG_IMPL = FRAG_DEC, FRAG_IMPL


# --- Soil (geometry/soil.py): a still block of earth behind everything ---------
SOIL_IMPL = ("//VTK::PositionVC::Impl\n  soilDepthV = soilDepth;\n  soilPosV = vertexMC.xyz;\n"
             f"  gl_Position.z = ({SOIL_FAR} + {SOIL_SPAN} * 0.5 * (gl_Position.z / gl_Position.w - 1.0)) * gl_Position.w;")
# Its color: the picture (the shading is in it), or while the soil changes to
# another kind, the old picture fading into the new one over SOIL_FADE seconds
# (uSoilMix 0..1). The picture's alpha is each texel's layer (geometry/soil.py
# LAYER_ALPHA): a soil layer's label lights up that layer like a part (its
# number SOIL_FIRST_ID + the layer, the top one 0), and the rest dims, as
# everything does while any part is lit up (HI_GAIN, HI_LIFT, HI_DIM). The page
# uses the same function (build_web.py puts it in).
LAYER_ALPHA = 64          # geometry/soil.py LAYER_ALPHA
SOIL_FIRST_ID = 20        # geometry/soil_labels.py: soil layer k lights up as part SOIL_FIRST_ID + k
SOIL_FADE = 1.2
GLSL_SOIL = f"""
vec3 soilColor(vec4 earth, float hi, float amount) {{
  float layer = (1.0 - earth.a) * {255.0 / LAYER_ALPHA:.6f};
  float lit = hi > {SOIL_FIRST_ID - 0.5:.1f} ? (1.0 - smoothstep(0.3, 0.7, abs(layer - (hi - {SOIL_FIRST_ID:.1f})))) * amount : 0.0;
  float dim = hi > 0.5 ? amount - lit : 0.0;
  return mix(earth.rgb, min(earth.rgb * {HI_GAIN} + {HI_LIFT}, vec3(1.0)), lit) * (1.0 - {HI_DIM} * dim);
}}
"""
# The weather on it (geometry/weather.py): wet soil darkens, from the top
# down as the water soaks in (uWet 0..1), and snow settles on its top face,
# first between the stones, and as a thin white rim down its sides (uSnow
# 0..1); then the weather's light (uLight). Each point of the block carries
# its depth below the ground as a fraction of the soil's (0 at the top edge,
# 1 at the bottom; SOIL_TOP_FACE on the top face).
from geometry.soil import SOIL_TOP_FACE  # noqa: E402
PUDDLE, PARCHED = (0.07, 0.085, 0.11), (0.45, 0.39, 0.31)   # standing water (soggy); dried-out earth (parched)
_C = lambda c: "vec3({:.4f}, {:.4f}, {:.4f})".format(*c)  # noqa: E731
WET_DARK = 0.42
SNOW_TOP, SNOW_SIDE = (0.68, 0.70, 0.73), (0.54, 0.56, 0.60)
# Mulch (Flower Sim, uMulch 0..1): shredded bark over the top face, chips of
# two browns with dark gaps between, and a thin rim of it down the sides;
# it darkens a little when wet, and snow settles on it like on the soil.
MULCH_DARK, MULCH_LIGHT, MULCH_GAP = (0.30, 0.17, 0.09), (0.58, 0.38, 0.21), (0.10, 0.06, 0.04)
# Salt crust (an overfed plant, uSalt 0..1 = its overfed stress): fertilizer salts dry
# out as white patches on the top face, more and wider the more overfed it is.
SALT = (0.86, 0.85, 0.80)
# The snow lies in drifts: a smooth noise over the picture (soilNoise) says
# where it is thicker, and the stones (brighter) poke through it longest.
GLSL_SOIL_WEATHER = f"""
float soilHash(vec2 p) {{ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }}
float soilNoise(vec2 p) {{
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(soilHash(i), soilHash(i + vec2(1.0, 0.0)), f.x),
             mix(soilHash(i + vec2(0.0, 1.0)), soilHash(i + vec2(1.0, 1.0)), f.x), f.y);
}}
vec3 soilWeather(vec3 c, float depth, vec2 uv, float wet, float snow, float puddle, float crack, float mulch, vec3 pos, float salt) {{
  bool top = depth < {SOIL_TOP_FACE + 0.5:.1f};
  float d = top ? 0.0 : depth;
  float bright = dot(c, vec3(0.3, 0.59, 0.11));
  float soak = wet * (1.0 - smoothstep(0.1 + 0.6 * wet, 0.25 + 0.6 * wet, d));
  c *= 1.0 - {WET_DARK:.4f} * soak;
  if (top && puddle > 0.0) {{   // soggy: water stands in the hollows, catching the light
    float hollow = soilNoise(uv * 22.0 + 3.0);
    float pool = smoothstep(0.0, 0.06, puddle * 0.75 - hollow + 0.1);
    c = mix(c, {_C(PUDDLE)} + 0.10 * soilNoise(uv * 160.0) * vec3(0.7, 0.8, 1.0), pool);
  }}
  if (crack > 0.0) {{             // parched: pale, and on the top cracked
    c = mix(c, {_C(PARCHED)}, 0.5 * crack * (top ? 1.0 : 1.0 - smoothstep(0.0, 0.15, d)));
    float n = soilNoise(uv * 26.0 + 11.0) + 0.5 * soilNoise(uv * 61.0);
    if (top) c *= 1.0 - 0.8 * crack * (1.0 - smoothstep(0.0, 0.035, abs(n - 0.75)));
  }}
  if (top && salt > 0.0) {{      // overfed: white salt crust in patches
    float n = 0.7 * soilNoise(uv * 48.0 + 5.0) + 0.3 * soilNoise(uv * 150.0);
    float crust = smoothstep(0.0, 0.08, n - (1.0 - 0.42 * salt));
    c = mix(c, {_C(SALT)} * (0.85 + 0.25 * soilNoise(uv * 210.0 + 2.0)), 0.75 * crust);
  }}
  if (mulch > 0.0) {{             // mulched: bark chips over the top, a rim down the sides
    vec2 at = top ? pos.xz : vec2(pos.x + pos.z, pos.y);   // (by its place: the picture's coordinates are stretched)
    vec3 chip = {_C(MULCH_GAP)} * (0.7 + 0.6 * soilNoise(at * 50.0));
    for (int k = 0; k < 2; k++) {{  // two layers of chips lying every which way, each chip reaching into its
      float fk = float(k);          // neighbours' cells (so none is cut off), the one on top winning
      vec2 q = at * (3.6 + 1.1 * fk) + vec2(17.3 * fk, 5.1 * fk);
      vec2 base = floor(q);
      float best = -1.0;
      for (int dx = -1; dx <= 1; dx++) {{
        for (int dy = -1; dy <= 1; dy++) {{
          vec2 cell = base + vec2(float(dx), float(dy));
          vec2 f = q - cell - 0.5 - 0.3 * (vec2(soilHash(cell + 3.1 + fk), soilHash(cell + 4.3 + fk)) - 0.5);
          float a = 6.2832 * soilHash(cell + 1.7 + fk), ca = cos(a), sa = sin(a);
          vec2 g = mat2(ca, -sa, sa, ca) * f;
          float size = 0.55 + 0.3 * soilHash(cell + 6.7 + fk);
          float r = length(g * vec2(1.0, 2.8 + 1.6 * soilHash(cell + 9.2 + fk)));   // long thin chips
          float on = 1.0 - smoothstep(size - 0.06, size, r + 0.05 * soilNoise(g * 9.0 + cell));
          float order = soilHash(cell + 8.8 + fk);
          if (on > 0.5 && order > best) {{
            best = order;
            chip = mix({_C(MULCH_DARK)}, {_C(MULCH_LIGHT)}, soilHash(cell + 2.9 + fk))
                   * (0.8 + 0.35 * soilNoise(vec2(g.x * 40.0, g.y * 5.0) + cell)) * (1.0 - 0.4 * smoothstep(size - 0.2, size, r));
          }}
        }}
      }}
    }}
    chip *= 1.0 - 0.3 * wet;
    float cover = top ? smoothstep(0.0, 0.25, mulch * 1.25 - 0.25 * soilNoise(at * 3.0))
                      : mulch * (1.0 - smoothstep(0.035, 0.05, d));
    c = mix(c, chip, cover);
  }}
  if (snow <= 0.0) return c;
  float drift = 0.65 * soilNoise(uv * 40.0) + 0.35 * soilNoise(uv * 130.0);
  float cover = top ? smoothstep(0.0, 0.18, snow * 1.35 - 0.55 * drift - 1.2 * bright - 0.05)
                    : snow * (1.0 - smoothstep(0.03 * snow, 0.03 * snow + 0.012, d));
  vec3 white = (top ? vec3({SNOW_TOP[0]:.4f}, {SNOW_TOP[1]:.4f}, {SNOW_TOP[2]:.4f})
                    : vec3({SNOW_SIDE[0]:.4f}, {SNOW_SIDE[1]:.4f}, {SNOW_SIDE[2]:.4f}))
               * (0.82 + 0.3 * soilNoise(uv * 90.0 + 7.0));
  return mix(c, white, cover);
}}
"""
SOIL_DEC = "//VTK::PositionVC::Dec\nin float soilDepth;\nout float soilDepthV;\nout vec3 soilPosV;"
SOIL_FRAG_DEC = "//VTK::TCoord::Dec\nin float soilDepthV;\nin vec3 soilPosV;\n" + GLSL_SOIL + GLSL_SOIL_WEATHER + GLSL_LAMP
# In place of VTK's own texture code: the two pictures (textures earthOld and earthNew).
SOIL_FRAG_IMPL = ("  vec4 earth = mix(texture(earthOld, tcoordVCVSOutput), texture(earthNew, tcoordVCVSOutput), uSoilMix);\n"
                  "  vec3 weathered = soilWeather(soilColor(earth, uHi, uHiAmt), soilDepthV, tcoordVCVSOutput, uWet, uSnow, uPuddle, uCrack, uMulch, soilPosV, uSalt);\n"
                  f"  gl_FragData[0] = vec4(lampPool(weathered, soilPosV, soilDepthV < {SOIL_TOP_FACE + 0.5:.1f}, uLamp) * uLight, 1.0);")

# --- The roots' dark edge (ROOT_EDGE_Z above) ------------------------------------
# The roots' own motion, growth and wind; then the depth just in front of the
# soil (after HI_FRONT: it stays there even while the roots are lit up), and
# the edge color, dimmed like the rest while another part is lit up.
ROOT_EDGE_IMPL = ROOT_IMPL + f"\n  gl_Position.z = {ROOT_EDGE_Z} * gl_Position.w;"
ROOT_EDGE_FRAG_IMPL = ("//VTK::Color::Impl\n"
                       "  ambientColor = vec3(0.0);\n"
                       "  diffuseColor = vec3({:.4f}, {:.4f}, {:.4f})".format(*EDGE_COLOR)
                       + f" * (hiLift < 0.0 ? 1.0 + {HI_DIM} * hiLift : 1.0);\n"
                       "  opacity *= fadeVis * growShow;\n  if (opacity < 0.01) discard;")
