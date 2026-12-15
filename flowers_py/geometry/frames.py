"""The box the bouquet grows in: a see-through wireframe box with a soil section.

1. Box. A box SIDE wide and deep, centered over the point where the stems
   meet (geometry/scene.py ROOT: x 0.12, z -0.35, a little behind the
   middle), so the bouquet stands in the middle. Above the ground it is a
   cube (y from GROUND to GROUND + SIDE = 2.4, the tallest flowers' reach);
   below the ground it goes on SOIL deeper, for the roots (geometry/roots.py).
   It is drawn as one whole box: thin, faint lines along its 12 edges, with
   no line at the ground. They are drawn with depth, like the flowers, so a
   petal in front of an edge hides it and an edge in front of a petal hides
   that.

2. Ground. No line, but the stems end there: cut_to_opening drops whatever
   of the bouquet reaches below y = GROUND. The roots start there.

   Soil (geometry/soil.py): a solid block of earth fills the box below the
   ground, in layers, with pebbles, dead leaves and twigs. It is drawn
   behind everything (render/viewer.py BoxLayer, the page's uFrame 2), so
   the roots always show over it, and each root has a thin dark edge where
   it crosses the soil (render/motion.py ROOT_EDGE). It stays put (no sway,
   no wind).

3. View. The camera sits DISTANCE back (milder perspective than the original
   page's 6), and at rest the box is turned REST_YAW around and REST_PITCH
   from above, so it reads as a box rather than a square inside a square.
   Follow cursor tilts around that turn.

4. Stage. The view zooms to keep the whole box on screen (render/fit.py):
   whatever is inside the box stays inside its outline on screen, so its 8
   corners are all the fit needs.
"""
import math

import numpy as np

from .scene import ROOT
from .soil import build_soil

GROUND = -2.2                       # the stems end here and the roots begin
BOTTOM = GROUND                     # (older name, used by the checks)
SIDE = 4.6                          # width and depth; the height above the ground
SOIL = 1.5                          # how deep the box goes below the ground
LINE_COLOR = (0.36, 0.38, 0.44)     # faint: the edges just show on black



DISTANCE = 12.0                                         # the camera's distance
REST_YAW, REST_PITCH = math.radians(20), math.radians(12)


def center_xz():
    """The box's middle in x and z (over the stems' meeting point)."""
    return float(ROOT[0]), float(ROOT[2])


def inside(margin=0.0):
    """The box's inside as (low, high) corners (3,), shrunk by margin."""
    cx, cz = center_xz()
    h = SIDE / 2 - margin
    return (np.array([cx - h, GROUND - SOIL + margin, cz - h]),
            np.array([cx + h, GROUND + SIDE - margin, cz + h]))


def air():
    """Where the weather is (geometry/weather.py): the box above the ground, [low, high]."""
    low, high = inside()
    low[1] = GROUND
    return [low.tolist(), high.tolist()]


def corners():
    """The box's 8 corners (8 x 3)."""
    low, high = inside()
    return np.array([(x, y, z) for x in (low[0], high[0]) for y in (low[1], high[1]) for z in (low[2], high[2])])


def edges(points):
    """Edges of an axis-aligned box or rectangle: pairs of point indices that differ in one coordinate."""
    return [(i, j) for i in range(len(points)) for j in range(i + 1, len(points))
            if np.count_nonzero(np.abs(points[i] - points[j]) > 1e-9) == 1]



def soil_block(kind="loam"):
    """The soil (geometry/soil.py) of this kind (catalog.py SOILS): the box below the ground."""
    low, high = inside()
    high[1] = GROUND
    return build_soil(low, high, kind)


def stage():
    """The points the camera keeps in view: the box's corners."""
    return corners()


def build_frame(soil="loam"):
    """The box as line segments: `lines` holds two vertices per edge and
    `colors` one color per vertex (the box's 12 edges), plus `soil` (the
    block of earth below the ground, geometry/soil.py build_soil, in this kind
    of soil: catalog.py SOILS), `stage`
    (what the camera fits), `distance` (the camera's) and `rest` (the
    resting [yaw, pitch])."""
    box = corners()
    box_lines = [box[k] for edge in edges(box) for k in edge]
    colors = [LINE_COLOR] * len(box_lines)
    return {
        "lines": np.array(box_lines, dtype=np.float32),
        "colors": np.array(colors, dtype=np.float32),
        "soil": soil_block(soil),
        "stage": stage().tolist(),
        "distance": DISTANCE,
        "rest": [REST_YAW, REST_PITCH],
        "air": air(),
    }


def cut_to_opening(data):
    """The bouquet without whatever reaches below the ground (the stems end
    there; the roots, built apart, go on below)."""
    keep = data["points"][:, 1] >= GROUND
    keep_hairs = data["hair_points"][:, 1] >= GROUND
    out = dict(data)
    for key in ("points", "colors", "seeds", "part_ids", "born", "open", "grow_key"):
        if key in data:
            out[key] = data[key][keep]
    for key in ("hair_points", "hair_vectors", "hair_base_colors", "hair_tip_colors", "hair_seeds", "hair_part_ids",
                "hair_born", "hair_open", "hair_grow_key"):
        if key in data:
            out[key] = data[key][keep_hairs]
    return out
