"""Runs inside the browser page (Pyodide, in a Web Worker).

The page writes catalog.py, geometry/*.py, render/wind.py, render/fit.py and
this file into Pyodide's file system and calls:

    info()              -> JSON: the flower list and the wind formulas (GLSL +
                           timing)
    build(type, seed, soil)
                        -> None, or a one-line error message; on success the
                           packed arrays are in result_points / result_hairs /
                           result_roots (stems cut at the ground, as in the app)
                           and as JSON in result_labels: {labels (the part
                           labels, geometry/labels.py), growth (the stages,
                           geometry/growth.py), soil (its kind, catalog.py
                           SOILS)}; soil true: its soil's picture (RGBA bytes,
                           as frame's) in result_soil_texture
    soil_picture(kind)  -> None, or a one-line error message; that soil's
                           picture in result_soil_texture (built while idle)
    frame(kind)         -> JSON {distance, rest, fit, center, soilKind, soilTexture,
                           air, weatherSets}
                           or {error}; the box's lines (two vertices each) are in
                           result_frame, the soil block's triangles in
                           result_soil and its earth picture in this kind of
                           soil (RGBA bytes, the alpha its layers,
                           soilTexture = [width, height]) in result_soil_texture
                           distance is the camera's, rest the resting
                           [yaw, pitch], fit render/fit.py stage_fit:
                           (shift, half_h, half_w), center the box's middle
                           [x, z] (the labels' facing test), air the box above
                           the ground [low, high] (the weather's, geometry/
                           frames.py air); the weather's particles are in
                           result_weather (weather_particles: weatherSets says
                           where each set is)

Packed like the original page's buffers, 11 floats per vertex:
    position (3), color (3), hair vector (3), seed, code
The last value, the code, holds the hair tip flag (0 or 1), plus twice the
number of the part the point belongs to (geometry/helpers.py PART_IDS, for
lighting it up), plus 32 times when it grows in hundredths of a second
(geometry/growth.py "born"), plus PIECE_CODE (32 768) times the number of
the opening piece it is in (a head or leaf, 1..MAX_PIECES; 0: none, see
render/motion.py GLSL_OPEN): tip + 2 part + 32 round(100 born) + 32 768
piece, exact in a float32 (at most about 820 000). The pieces' pivots and
axes go with the labels ("pieces": [[pivot, axis], ...]).
Points have a zero hair vector and flag 0. Each hair is two vertices, its
root (base color, flag 0) and its tip (tip color, flag 1), both at the root
position: the shader moves the tip out along the hair vector. Roots carry
the time each point is born (geometry/roots.py) in the hair vector's x. The
box's line vertices carry their line color; the soil's vertices white and
their texture coordinates (u, v) in the hair vector's x and y, and their
depth (geometry/soil.py soil_depths) in its z.
"""
import json
import os
import traceback
from dataclasses import asdict

import numpy as np

ROOT = os.path.dirname(os.path.abspath(__file__))
PIECE_CODE = 32768.0   # geometry/growth.py
result_points = result_hairs = result_roots = result_frame = result_soil = result_soil_texture = None
result_weather = None
result_labels = None


def info():
    import catalog
    from render import wind
    return json.dumps({
        "flowers": [asdict(f) for f in catalog.FLOWERS],
        "soils": catalog.SOILS,
        "wind": {"glsl": wind.GLSL_WIND, "duration": wind.DURATION,
                 "arriveAfter": wind.ARRIVE_AFTER, "hold": wind.WindChange.HOLD},
    })


def born_code(born, n):
    """When each point grows, in hundredths of a second (0 without growth data)."""
    return np.zeros(n) if born is None else np.round(np.asarray(born, dtype=np.float64) * 100.0)


def pieces(data):
    """The opening pieces (heads, leaves): their [pivot, axis] rows, and each
    point's and hair's piece number (1.., 0: it doesn't open)."""
    from geometry.growth import MAX_PIECES
    n = len(data["points"])
    if "grow_key" not in data:
        return [], np.zeros(n), np.zeros(len(data["hair_points"]))
    keys = np.concatenate([data["grow_key"], data["hair_grow_key"]])
    opening = np.vstack([data["open"], data["hair_open"]])
    opens = np.abs(opening[:, 3:]).sum(axis=1) > 0
    used, first = np.unique(keys[opens], return_index=True)
    if len(used) > MAX_PIECES:
        raise ValueError(f"{len(used)} opening pieces, the page has room for {MAX_PIECES}")
    number = np.zeros(int(keys.max()) + 1 if len(keys) else 1)
    number[used] = np.arange(1, len(used) + 1)
    piece = np.where(opens, number[keys], 0.0)
    return opening[opens][first].round(5).tolist(), piece[:n], piece[n:]


def pack(data, piece=None, hair_piece=None):
    n = len(data["points"])
    piece = np.zeros(n) if piece is None else piece
    hair_piece = np.zeros(len(data["hair_points"])) if hair_piece is None else hair_piece
    born, hair_born = born_code(data.get("born"), n), born_code(data.get("hair_born"), len(hair_piece))
    if max(born.max(initial=0), hair_born.max(initial=0)) >= 1024:
        raise ValueError("a point is born after 10.23 s: its time doesn't fit the page's code")
    points = np.zeros((n, 11), np.float32)
    points[:, 0:3] = data["points"]
    points[:, 3:6] = data["colors"]
    points[:, 9] = data["seeds"]
    points[:, 10] = 2.0 * data["part_ids"] + 32.0 * born + PIECE_CODE * piece
    m = len(data["hair_points"])
    hairs = np.zeros((m, 2, 11), np.float32)
    hairs[:, :, 0:3] = data["hair_points"][:, None]
    hairs[:, 0, 3:6] = data["hair_base_colors"]
    hairs[:, 1, 3:6] = data["hair_tip_colors"]
    hairs[:, :, 6:9] = data["hair_vectors"][:, None]
    hairs[:, :, 9] = data["hair_seeds"][:, None]
    hairs[:, 1, 10] = 1.0
    hairs[:, :, 10] += (2.0 * data["hair_part_ids"] + 32.0 * hair_born + PIECE_CODE * hair_piece)[:, None]
    k = len(data["root_points"])
    roots = np.zeros((k, 11), np.float32)
    roots[:, 0:3] = data["root_points"]
    roots[:, 3:6] = data["root_colors"]
    roots[:, 6] = data["root_born"]
    roots[:, 9] = data["root_seeds"]
    return points.ravel(), hairs.ravel(), roots.ravel()


def describe(error):
    """One line, like the desktop app: what went wrong and where in our files."""
    if isinstance(error, SyntaxError):
        name = os.path.basename(error.filename or "?")
        return f"SyntaxError in {name} line {error.lineno}: {error.msg}"
    ours = [f for f in traceback.extract_tb(error.__traceback__) if f.filename.startswith(ROOT)]
    where = f" (in {os.path.basename(ours[-1].filename)} line {ours[-1].lineno})" if ours else ""
    return f"{type(error).__name__}: {error}{where}"


def build(flower_type, seed, soil=False):
    """soil: also its soil's picture (True), or this kind's (the Soil list's); in result_soil_texture."""
    global result_points, result_hairs, result_roots, result_labels, result_soil_texture
    result_points = result_hairs = result_roots = result_labels = result_soil_texture = None
    try:
        from geometry.frames import cut_to_opening, soil_block
        from geometry.scene import build_scene
        data = cut_to_opening(build_scene(flower_type, int(seed)))
        table, piece, hair_piece = pieces(data)
        result_points, result_hairs, result_roots = pack(data, piece, hair_piece)
        result_labels = json.dumps({"labels": data.get("labels", []), "growth": data.get("growth"),
                                    "soil": data.get("soil", "loam"), "pieces": table,
                                    "soilLabels": data.get("soil_labels", {})})
        if soil:
            kind = soil if isinstance(soil, str) else data["soil"]
            result_soil_texture = np.ascontiguousarray(soil_block(kind)["texture"]).ravel()
        return None
    except Exception as error:  # shown on the page, the old bouquet comes back
        return describe(error)


def soil_picture(kind):
    """A soil's picture alone (built while the page is idle): None, or a one-line error message; on success
    the RGBA bytes are in result_soil_texture (as build's). Kept by soil_block's cache too."""
    global result_soil_texture
    result_soil_texture = None
    try:
        from geometry.frames import soil_block
        result_soil_texture = np.ascontiguousarray(soil_block(kind)["texture"]).ravel()
        return None
    except Exception as error:
        return describe(error)


def weather_particles():
    """The weather's particle sets (geometry/weather.py particles), one after
    another, 9 floats each: place in the box (3), color (RGBA), seed, part;
    and [[name, first, count], ...]."""
    from geometry.weather import PARTICLES, particles
    sets, rows, first = particles(), [], 0
    table = []
    for name in PARTICLES:
        p = sets[name]
        rows.append(np.column_stack([p["unit"], p["rgba"], p["seed"], p["part"]]).astype(np.float32))
        table.append([name, first, len(rows[-1])])
        first += len(rows[-1])
    return np.vstack(rows).ravel(), table


def frame(kind="loam"):
    global result_frame, result_soil, result_soil_texture, result_weather
    result_frame = result_soil = result_soil_texture = result_weather = None
    try:
        from geometry.frames import build_frame, center_xz
        from geometry.soil import soil_depths
        from render.fit import stage_fit
        data = build_frame(kind)
        packed = np.zeros((len(data["lines"]), 11), np.float32)
        packed[:, 0:3] = data["lines"]
        packed[:, 3:6] = data["colors"]
        result_frame = packed.ravel()
        soil = data["soil"]
        corners = np.asarray(soil["quads"])[:, [0, 1, 2, 0, 2, 3]].ravel()   # two triangles per face
        block = np.zeros((len(corners), 11), np.float32)
        block[:, 0:3] = soil["points"][corners]
        block[:, 3:6] = 1.0
        block[:, 6:8] = soil["uv"][corners]
        block[:, 8] = soil_depths(soil["points"], soil["quads"])[corners]   # for the weather on it
        result_soil = block.ravel()
        texture = np.ascontiguousarray(soil["texture"])
        result_soil_texture = texture.ravel()
        fit = stage_fit(data["stage"], data["distance"], data["rest"])
        result_weather, table = weather_particles()
        return json.dumps({"distance": data["distance"], "rest": data["rest"], "fit": fit, "center": center_xz(),
                           "soilKind": kind, "soilTexture": [int(texture.shape[1]), int(texture.shape[0])],
                           "air": data["air"], "weatherSets": table})
    except Exception as error:
        return json.dumps({"error": describe(error)})
