"""Draws a built scene in a PyVista plotter the way the web page draws it.

Web projection being matched (from the page's vertex shader):
    q = R p                       scene rotated by yaw/pitch around the origin
    w = D - q.z                   camera on +z at distance D
    screen = (q.x f / aspect, (q.y + shift) f) / w
    so the vertical view angle is 2 atan(1 / f), and points are s * D / w pixels.

Camera distance D, zoom f, shift and point size s:
    once the box is set (geometry/frames.py): D is its camera distance (12),
        fit_view() (render/fit.py)
        picks f and shift so the box and flowers stay on screen while
        Follow cursor tilts them, and s = max(1.6, height f 6 / (D 1080))
    before that (the original page): D = 6, f = min(3, 6 aspect / 1.8),
        shift 0.22, s = max(1.6, min(height, 1.2 width) / 900 * 2.5)

Here the rotation R is applied to the actors (not the camera), the camera
looks at (0, -shift, 0) from (0, -shift, D), and the view angle and point
size follow the window shape. The box is plain lines (BoxLayer): its 12
edges, one whole box, with the soil below the ground: a block of earth with
a picture on its faces, drawn behind everything so the roots always show over
it. The roots are a third actor per scene, plus a fourth for their dark edge
over the soil (render/motion.py ROOT_EDGE). The plant
grows (geometry/growth.py): every point shows once its growth clock has
passed the point's born time (SceneLayer.set_grow); with whole-plant growth
off, only the roots grow, after the bouquet has blown in.

The motion (render/motion.py) runs on the graphics card: the rest positions
are uploaded once and each frame only the time uniform `uT` changes.
"""
import math

import numpy as np
import pyvista as pv
import vtk
from vtkmodules.util import numpy_support

from .motion import (FRAG_DEC, FRAG_IMPL, GROW_GLOW, HAIR_DEC, HAIR_IMPL, HI_DIM, POINT_DEC, POINT_IMPL, ROOT_DEC,
                     ROOT_EDGE_FRAG_IMPL, ROOT_EDGE_IMPL, ROOT_FRAG_DEC, ROOT_FRAG_IMPL, ROOT_IMPL, EDGE_MIN, EDGE_SCALE,
                     SOIL_DEC, SOIL_FADE, SOIL_FRAG_DEC, SOIL_FRAG_IMPL, SOIL_IMPL)
from .weather import WeatherLayer
from geometry.frames import air as box_air
from geometry.soil import soil_depths
from geometry.lighting import DEFAULT_LEVEL, DEFAULT_ON, DEFAULT_TIME, LOOKS, ease_look, lights_now
from geometry.weather import WeatherState, lit
from .fit import fit_above, fit_zoom, stage_fit
from .wind import screen_edge


CAMERA_DISTANCE = 6.0
SCREEN_SHIFT = 0.22   # without a frame the scene is drawn 0.22 units higher than center
HAIR_ALPHA = 0.7      # hair opacity at the root ...
HAIR_TIP_FADE = 0.45  # ... fading by this fraction toward the tip
GROW_DONE = 30.0      # seconds: every plant has fully grown by then (its clock stops)
GROW_SPEEDS = (1.0, 2.0)  # the 1×/2× button's choices: how fast the growth clock runs

def fit_view(width, height, stage, distance=CAMERA_DISTANCE, rest=(0.0, 0.0), reserve=0.0):
    """Zoom f and vertical shift that keep the stage points (geometry/frames.py
    stage) on screen at Follow cursor's tilts around the resting turn (render/fit.py),
    above the window's bottom `reserve` (a fraction of its height: Flower Sim's dock)."""
    fit = stage_fit(stage, distance, rest)
    if reserve > 0.0:
        return fit_above(width / height, fit, distance, reserve)
    return fit_zoom(width / height, fit, distance), fit[0]


def original_view(width, height):
    """The original page's zoom and shift (no frame)."""
    return min(3.0, 6.0 * (width / height) / 1.8), SCREEN_SHIFT


def rotation_matrix(yaw, pitch):
    """R = Rx(pitch) Ry(yaw), as a 4x4 matrix (same as the web page's uR)."""
    cy, sy, cx, sx = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)
    m = np.eye(4)
    m[:3, :3] = [
        [cy, 0.0, sy],
        [sx * sy, cx, -sx * cy],
        [-cx * sy, sx, cx * cy],
    ]
    return m


def point_size_for(width, height, f=None, distance=CAMERA_DISTANCE):
    """Web point size in pixels for a window of this size (pixels), at zoom f
    and camera distance (default: the original page's size rule)."""
    if f is None:
        return max(1.6, min(height, width * 1.2) / 900 * 2.5)
    return max(1.6, height * f * CAMERA_DISTANCE / (distance * 1080))


def line_width_for(width, height):
    """The box's line width in pixels: thin, a little wider on big windows."""
    return max(1.0, min(2.0, height / 800))


def view_angle_for(width, height, f=None):
    """Vertical view angle (degrees) for zoom f (default: the original page's)."""
    if f is None:
        f = original_view(width, height)[0]
    return math.degrees(2 * math.atan(1 / f))


def _open_arrays(mesh, opening, n, repeat=1):
    """How each point opens (geometry/growth.py "open": pivot, axis; zeros: it doesn't)."""
    opening = np.zeros((n, 6), np.float32) if opening is None else np.asarray(opening, dtype=np.float32)
    mesh["open_pivot"] = np.repeat(opening[:, :3], repeat, axis=0)
    mesh["open_axis"] = np.repeat(opening[:, 3:], repeat, axis=0)


def point_mesh(points, colors, seeds=None, part_ids=None, born=None, opening=None):
    """Points with RGB colors (and the per-point motion seed, part number, born time and opening)."""
    mesh = pv.PolyData(np.ascontiguousarray(points, dtype=np.float32))
    mesh["rgb"] = (np.clip(colors, 0, 1) * 255).astype(np.uint8)
    if seeds is not None:
        mesh["seeds"] = np.asarray(seeds, dtype=np.float32)
    mesh["part_ids"] = (np.zeros(len(points), np.float32) if part_ids is None
                        else np.asarray(part_ids, dtype=np.float32))
    mesh["born"] = np.zeros(len(points), np.float32) if born is None else np.asarray(born, dtype=np.float32)
    _open_arrays(mesh, opening, len(points))
    return mesh


def hair_mesh(roots, vectors, base_colors, tip_colors, seeds, part_ids=None, born=None, opening=None):
    """Hair segments as lines: point 2i is the root end, 2i+1 the tip end.

    Both ends start at the root; the shader moves the tip end out along
    `hairVec` (`hairTip` is 0 at the root, 1 at the tip). Colors are RGBA:
    the tip is more transparent than the root."""
    n = len(roots)
    two = lambda a, b: np.stack([a, b], axis=1).reshape(2 * n, *np.shape(a)[1:])
    mesh = pv.PolyData(two(roots, roots).astype(np.float32),
                       lines=np.column_stack([np.full(n, 2), np.arange(0, 2 * n, 2), np.arange(1, 2 * n, 2)]).ravel())
    alpha = np.tile([HAIR_ALPHA, HAIR_ALPHA * (1 - HAIR_TIP_FADE)], n)[:, None]
    rgba = np.hstack([two(base_colors, tip_colors), alpha])
    mesh["rgba"] = (np.clip(rgba, 0, 1) * 255).astype(np.uint8)
    mesh["seeds"] = two(seeds, seeds).astype(np.float32)
    mesh["hair_vectors"] = two(vectors, vectors).astype(np.float32)
    mesh["hair_tip"] = np.tile([0.0, 1.0], n).astype(np.float32)
    ids = np.zeros(n, np.float32) if part_ids is None else np.asarray(part_ids, dtype=np.float32)
    mesh["part_ids"] = two(ids, ids)
    born = np.zeros(n, np.float32) if born is None else np.asarray(born, dtype=np.float32)
    mesh["born"] = two(born, born)
    _open_arrays(mesh, opening, n, repeat=2)
    return mesh


def _moving_actor(mesh, color_array, attributes, declarations, body, points=False,
                  frag_dec=FRAG_DEC, frag_impl=FRAG_IMPL):
    """An actor whose vertices are moved (and faded) by GLSL on the graphics card.

    `attributes` maps shader attribute names to mesh point arrays."""
    mapper = vtk.vtkOpenGLPolyDataMapper()
    mapper.SetInputData(mesh)
    mapper.SetScalarModeToUsePointFieldData()
    mapper.SelectColorArray(color_array)
    mapper.SetColorModeToDirectScalars()
    mapper.ScalarVisibilityOn()
    for attribute, array in attributes.items():
        mapper.MapDataArrayToVertexAttribute(attribute, array, vtk.vtkDataObject.FIELD_ASSOCIATION_POINTS, -1)
    actor = vtk.vtkActor()
    actor.SetMapper(mapper)
    prop = actor.GetProperty()
    prop.LightingOff()
    if points:
        prop.SetRepresentationToPoints()
    shader = actor.GetShaderProperty()
    shader.AddVertexShaderReplacement("//VTK::PositionVC::Dec", True, declarations, False)
    shader.AddVertexShaderReplacement("//VTK::PositionVC::Impl", True, body, False)
    shader.AddFragmentShaderReplacement("//VTK::Color::Dec", True, frag_dec, False)
    shader.AddFragmentShaderReplacement("//VTK::Color::Impl", True, frag_impl, False)
    uniforms = shader.GetVertexCustomUniforms()
    uniforms.SetUniformf("uT", 0.0)
    uniforms.SetUniformf("uPhase", 0.0)
    uniforms.SetUniformf("uFade", 0.0)
    uniforms.SetUniformf("uEdge", 2.0)
    uniforms.SetUniformf("uHi", 0.0)
    uniforms.SetUniformf("uHiAmt", 0.0)
    uniforms.SetUniformf("uGust", 0.0)
    uniforms.SetUniformf("uSway", 1.0)   # 0: it stands still (Flower Sim's staked plant)
    uniforms.SetUniformf("uLamp", 0.0)   # the grow lamp (render/motion.py GLSL_LAMP; FlowerView.set_lamp)
    uniforms.SetUniformf("uFill", 0.0)   # the fill light (fillLit; FlowerView.set_lights)
    uniforms.SetUniformf("uBounce", 0.0)   # the ground bounce (bounceAmount; FlowerView.set_lights)
    uniforms.SetUniform4f("uStress", [0.0, 0.0, 0.0, 0.0])
    uniforms.SetUniform4f("uStress2", [0.0, 0.0, 0.0, 0.0])   # hungry, overfed, wind-battered, 0
    uniforms.SetUniform4f("uVital", [0.0, 0.0, 0.0, 0.0])   # decline, rest, poor bloom, petal drop (render/motion.py)
    for name, axis in zip(AXIS_UNIFORMS, np.eye(3)):
        uniforms.SetUniform3f(name, [float(v) for v in axis])
    shader.GetFragmentCustomUniforms().SetUniform3f("uLight", [1.0, 1.0, 1.0])
    return actor


AXIS_UNIFORMS = ("uDX", "uDY", "uDZ")
STEADY, LEAVING, ARRIVING = 0, 1, 2  # the web's uPhase values


class SceneLayer:
    """The point, hair and root actors of one built scene.

    It grows (geometry/growth.py): grow_clock is the seconds it has been
    growing (None: not started; everything that grows is hidden), moved on by
    FlowerView.grow(). whole: the whole plant grows; otherwise only the roots
    do, and the bouquet is shown whole from the start."""

    GROWN = 1.0e6  # a growth clock past every point's time: fully grown

    def __init__(self, data, point_size, whole=False):
        self.data = data
        self.whole = whole
        self.values = {"uPhase": STEADY}  # the uniforms last set, by name
        mesh = point_mesh(data["points"], data["colors"], data["seeds"], data.get("part_ids"), data.get("born"),
                          data.get("open"))
        self.points_actor = _moving_actor(mesh, "rgb", {"seed": "seeds", "partId": "part_ids", "born": "born",
                                                        "openPivot": "open_pivot", "openAxis": "open_axis"},
                                          POINT_DEC, POINT_IMPL, points=True)
        self.points_actor.GetProperty().SetPointSize(point_size)
        self.grow_clock = None
        self.roots_clock = None   # the roots' own clock, when the life cycle has them apart (geometry/lifecycle.py)
        self.life = None          # the plant's life in the Garden (geometry/lifecycle.py Life; ui/window.py _step_life)
        self.roots_actor = self.edge_actor = None
        if len(data.get("root_points", ())):
            roots = point_mesh(data["root_points"], data["root_colors"], data["root_seeds"], born=data["root_born"])
            self.roots_actor = _moving_actor(roots, "rgb", {"seed": "seeds", "born": "born"}, ROOT_DEC, ROOT_IMPL,
                                             points=True, frag_dec=ROOT_FRAG_DEC, frag_impl=ROOT_FRAG_IMPL)
            # The roots' dark edge over the soil: the same points again, bigger, just in front of the soil.
            self.edge_actor = _moving_actor(roots, "rgb", {"seed": "seeds", "born": "born"}, ROOT_DEC, ROOT_EDGE_IMPL,
                                            points=True, frag_dec=ROOT_FRAG_DEC, frag_impl=ROOT_EDGE_FRAG_IMPL)
        self.hair_actor = None
        if len(data["hair_points"]):
            hairs = hair_mesh(data["hair_points"], data["hair_vectors"], data["hair_base_colors"],
                              data["hair_tip_colors"], data["hair_seeds"], data.get("hair_part_ids"),
                              data.get("hair_born"), data.get("hair_open"))
            self.hair_actor = _moving_actor(
                hairs, "rgba", {"seed": "seeds", "hairVec": "hair_vectors", "hairTip": "hair_tip", "partId": "part_ids",
                                "born": "born", "openPivot": "open_pivot", "openAxis": "open_axis"},
                HAIR_DEC, HAIR_IMPL)
        self.set_point_size(point_size)
        self.set_grow(None)
        self.set_uniform("uGrowGlow", GROW_GLOW)  # the glow's length in clock seconds (FlowerView.set_grow_speed)

    @property
    def actors(self):
        return [a for a in (self.points_actor, self.roots_actor, self.edge_actor, self.hair_actor) if a is not None]

    @property
    def point_actors(self):
        return [a for a in (self.points_actor, self.roots_actor) if a is not None]

    def set_point_size(self, size):
        """The points' size in pixels (the roots' edge: EDGE_SCALE times, at least EDGE_MIN more)."""
        for actor in self.point_actors:
            actor.GetProperty().SetPointSize(size)
        if self.edge_actor is not None:
            self.edge_actor.GetProperty().SetPointSize(max(size * EDGE_SCALE, size + EDGE_MIN))

    def set_grow(self, seconds, roots=None):
        """The growth clock: seconds since the plant started growing (None: not yet); roots: the
        roots' own (default: the same)."""
        self.grow_clock, self.roots_clock = seconds, roots
        clock = -1.0 if seconds is None else min(float(seconds), self.GROWN)
        below = clock if roots is None else min(float(roots), self.GROWN)
        for actor in (self.points_actor, self.hair_actor, self.roots_actor, self.edge_actor):
            if actor is not None:
                value = below if actor in (self.roots_actor, self.edge_actor) else clock if self.whole else self.GROWN
                actor.GetShaderProperty().GetVertexCustomUniforms().SetUniformf("uGrow", value)

    @property
    def grown(self):
        """The growth clock the bouquet's labels go by (geometry/labels.py "born")."""
        if not self.whole:
            return self.GROWN
        return -1.0 if self.grow_clock is None else self.grow_clock

    @property
    def roots_grown(self):
        born = self.data.get("root_born", ())
        clock = self.grow_clock if self.roots_clock is None else self.roots_clock
        return clock is not None and (not len(born) or clock >= float(np.max(born)))

    def set_uniform(self, name, value):
        self.values[name] = float(value)
        for actor in self.actors:
            actor.GetShaderProperty().GetVertexCustomUniforms().SetUniformf(name, float(value))

    def set_stress(self, stress, stress2=(0.0, 0.0, 0.0, 0.0)):
        """How stressed the plant is (geometry/conditions.py: too wet, too dry, too cold, too hot, 0..1 each;
        stress2: hungry, overfed, wind-battered, 0): it wilts and shows it (render/motion.py GLSL_SYMPTOM)."""
        for name, value in (("uStress", stress), ("uStress2", stress2)):
            value = [round(float(v), 4) for v in value]
            if self.values.get(name) == value:
                continue
            self.values[name] = value
            for actor in self.actors:
                actor.GetShaderProperty().GetVertexCustomUniforms().SetUniform4f(name, value)

    def set_vital(self, vital):
        """How it fares: decline, rest, poor bloom (geometry/sim.py vitality) and petal drop (the Garden's life
        cycle, geometry/lifecycle.py), 0..1 each."""
        vital = ([round(float(v), 4) for v in vital] + [0.0])[:4]
        if self.values.get("uVital") == vital:
            return
        self.values["uVital"] = vital
        for actor in self.actors:
            actor.GetShaderProperty().GetVertexCustomUniforms().SetUniform4f("uVital", vital)

    def set_light(self, light):
        """The weather's light (geometry/weather.py): every color times it."""
        light = [float(v) for v in light]
        if self.values.get("uLight") == light:
            return
        self.values["uLight"] = light
        for actor in self.actors:
            actor.GetShaderProperty().GetFragmentCustomUniforms().SetUniform3f("uLight", light)

    def set_matrix(self, matrix):
        rows = [[float(v) for v in matrix[i, :3]] for i in range(3)]
        vtk_matrix = pv.vtkmatrix_from_array(matrix)
        for actor in self.actors:
            actor.SetUserMatrix(vtk_matrix)
            uniforms = actor.GetShaderProperty().GetVertexCustomUniforms()
            for name, row in zip(AXIS_UNIFORMS, rows):
                uniforms.SetUniform3f(name, row)


def earth_texture(picture):
    """A soil picture (geometry/soil.py: RGBA bytes, its first row v = 0, like the page's) as a texture."""
    picture = np.ascontiguousarray(picture)
    height, width = picture.shape[:2]
    image = vtk.vtkImageData()
    image.SetDimensions(width, height, 1)
    colors = numpy_support.numpy_to_vtk(picture.reshape(-1, picture.shape[2]), deep=True,
                                        array_type=vtk.VTK_UNSIGNED_CHAR)
    colors.SetName("earth")
    image.GetPointData().SetScalars(colors)
    texture = vtk.vtkTexture()
    texture.SetInputData(image)
    texture.InterpolateOn()
    texture.MipmapOn()
    texture.RepeatOff()
    texture.EdgeClampOn()
    texture.SetColorModeToDirectScalars()
    return texture


def soil_actor(soil):
    """The soil block (geometry/soil.py build_soil): its faces with the earth
    picture on them, unlit (the shading is in the picture), drawn behind
    everything. Two textures, earthOld and earthNew, mixed by uSoilMix while
    the soil changes (render/motion.py SOIL_FRAG_IMPL); the picture's alpha
    is its layers, not see-through (ForceOpaque)."""
    quads = np.asarray(soil["quads"])
    mesh = pv.PolyData(np.asarray(soil["points"], dtype=np.float32),
                       faces=np.hstack([np.full((len(quads), 1), 4), quads]).ravel())
    mesh.active_texture_coordinates = np.asarray(soil["uv"], dtype=np.float32)
    mesh["soil_depth"] = soil_depths(soil["points"], quads)
    mapper = vtk.vtkOpenGLPolyDataMapper()
    mapper.SetInputData(mesh)
    mapper.ScalarVisibilityOff()
    mapper.MapDataArrayToVertexAttribute("soilDepth", "soil_depth", vtk.vtkDataObject.FIELD_ASSOCIATION_POINTS, -1)
    actor = vtk.vtkActor()
    actor.SetMapper(mapper)
    actor.ForceOpaqueOn()
    texture = earth_texture(soil["texture"])
    actor.GetProperty().SetTexture("earthOld", texture)
    actor.GetProperty().SetTexture("earthNew", texture)
    actor.GetProperty().LightingOff()
    shaders = actor.GetShaderProperty()
    shaders.AddVertexShaderReplacement("//VTK::PositionVC::Dec", True, SOIL_DEC, False)
    shaders.AddVertexShaderReplacement("//VTK::PositionVC::Impl", True, SOIL_IMPL, False)
    shaders.AddFragmentShaderReplacement("//VTK::TCoord::Dec", True, SOIL_FRAG_DEC, False)
    shaders.AddFragmentShaderReplacement("//VTK::TCoord::Impl", True, SOIL_FRAG_IMPL, False)
    uniforms = shaders.GetFragmentCustomUniforms()
    uniforms.SetUniformf("uSoilMix", 0.0)
    uniforms.SetUniformf("uHi", 0.0)
    uniforms.SetUniformf("uHiAmt", 0.0)
    uniforms.SetUniformf("uWet", 0.0)
    uniforms.SetUniformf("uSnow", 0.0)
    uniforms.SetUniformf("uPuddle", 0.0)
    uniforms.SetUniformf("uLamp", 0.0)
    uniforms.SetUniformf("uCrack", 0.0)
    uniforms.SetUniformf("uMulch", 0.0)
    uniforms.SetUniformf("uSalt", 0.0)
    uniforms.SetUniform3f("uLight", [1.0, 1.0, 1.0])
    return actor


def stake_actor():
    """Flower Sim's stake (geometry/stake.py): a cane of triangles, its shading in its colors; hidden
    until the plant is staked."""
    from geometry.stake import build_stake
    points, colors = build_stake()
    n = len(points)
    mesh = pv.PolyData(points, faces=np.column_stack([np.full(n // 3, 3), np.arange(n).reshape(-1, 3)]).ravel())
    mesh["rgb"] = (colors * 255).astype(np.uint8)
    mapper = vtk.vtkPolyDataMapper()
    mapper.SetInputData(mesh)
    mapper.SetScalarModeToUsePointFieldData()
    mapper.SelectColorArray("rgb")
    mapper.SetColorModeToDirectScalars()
    mapper.ScalarVisibilityOn()
    actor = vtk.vtkActor()
    actor.SetMapper(mapper)
    actor.GetProperty().LightingOff()
    actor.VisibilityOff()
    return actor


class BoxLayer:
    """The box (geometry/frames.py build_frame): plain lines that turn with
    the bouquet, drawn with depth like the flowers, and the soil: a block of
    earth (geometry/soil.py) with its picture on its faces, drawn behind
    everything (render/motion.py SOIL_IMPL). No motion and no wind."""

    def __init__(self, data, line_width):
        self.data = data
        self.points_actor = self.hair_actor = None
        self.actor = None
        self.soil_actor = None
        soil = data.get("soil")
        if soil is not None and len(soil["points"]):
            self.soil_actor = soil_actor(soil)
        self.stake_actor = stake_actor() if soil is not None else None
        self._stake_light = 1.0
        self._kinds = [soil.get("kind", "loam") if soil is not None else None]   # [shown] or [old, new] while fading
        self.soil_mix = None   # how far a soil change is (0..1), None: none
        lines = np.asarray(data["lines"], dtype=np.float32).reshape(-1, 3)
        n = len(lines) // 2
        if n:
            mesh = pv.PolyData(lines, lines=np.column_stack(
                [np.full(n, 2), np.arange(0, 2 * n, 2), np.arange(1, 2 * n, 2)]).ravel())
            mesh["rgb"] = (np.clip(np.asarray(data["colors"], dtype=float), 0, 1) * 255).astype(np.uint8)
            mapper = vtk.vtkPolyDataMapper()
            mapper.SetInputData(mesh)
            mapper.SetScalarModeToUsePointFieldData()
            mapper.SelectColorArray("rgb")
            mapper.SetColorModeToDirectScalars()
            mapper.ScalarVisibilityOn()
            self.actor = vtk.vtkActor()
            self.actor.SetMapper(mapper)
            prop = self.actor.GetProperty()
            prop.LightingOff()
            prop.SetLineWidth(line_width)

    @property
    def actors(self):
        return [a for a in (self.soil_actor, self.actor, self.stake_actor) if a is not None]

    def set_stake(self, shown):
        """Show the stake (Flower Sim's Stake) or not."""
        if self.stake_actor is not None and bool(self.stake_actor.GetVisibility()) != bool(shown):
            self.stake_actor.SetVisibility(bool(shown))

    def set_uniform(self, name, value):
        pass  # nothing moves on the graphics card

    def set_matrix(self, matrix):
        vtk_matrix = pv.vtkmatrix_from_array(matrix)
        for actor in self.actors:
            actor.SetUserMatrix(vtk_matrix)

    def set_line_width(self, width):
        if self.actor is not None:
            self.actor.GetProperty().SetLineWidth(width)


    def set_highlight(self, part, amount):
        """One part lit up (render/motion.py): the lines dim, and so does the
        soil, unless the part is one of its layers (SOIL_FIRST_ID + layer),
        which lights up."""
        if self.actor is not None:
            self.actor.GetProperty().SetDiffuse(1.0 - HI_DIM * (amount if part else 0.0))
        self._stake_dim = 1.0 - HI_DIM * (amount if part else 0.0)
        self._set_stake_light()
        if self.soil_actor is not None:
            uniforms = self.soil_actor.GetShaderProperty().GetFragmentCustomUniforms()
            uniforms.SetUniformf("uHi", float(part))
            uniforms.SetUniformf("uHiAmt", float(amount if part else 0.0))

    def _set_stake_light(self):
        if self.stake_actor is not None:   # (lighting off: the diffuse scales its colors)
            self.stake_actor.GetProperty().SetDiffuse(self._stake_light * getattr(self, "_stake_dim", 1.0))

    def set_weather(self, wet, snow, light, puddle=0.0, crack=0.0, lamp=0.0, mulch=0.0, salt=0.0):
        """The weather on the soil (render/motion.py GLSL_SOIL_WEATHER): wet, snowy, puddled, cracked,
        mulched, salt-crusted (an overfed plant); its light (the stake's too); and the grow lamp's pool on it (GLSL_LAMP lampPool)."""
        values = (round(float(wet), 4), round(float(snow), 4), tuple(round(float(v), 4) for v in light),
                  round(float(puddle), 4), round(float(crack), 4), round(float(lamp), 4), round(float(mulch), 4), round(float(salt), 4))
        if self.soil_actor is None or getattr(self, "_weather", None) == values:
            return
        self._weather = values
        self._stake_light = sum(values[2]) / 3.0
        self._set_stake_light()
        uniforms = self.soil_actor.GetShaderProperty().GetFragmentCustomUniforms()
        uniforms.SetUniformf("uWet", values[0])
        uniforms.SetUniformf("uSnow", values[1])
        uniforms.SetUniform3f("uLight", list(values[2]))
        uniforms.SetUniformf("uPuddle", values[3])
        uniforms.SetUniformf("uCrack", values[4])
        uniforms.SetUniformf("uLamp", values[5])
        uniforms.SetUniformf("uMulch", values[6])
        uniforms.SetUniformf("uSalt", values[7])

    # -- the soil's kind (catalog.py SOILS): the old picture fades into the new one --

    @property
    def soil_kind(self):
        """The kind of soil shown (or fading in)."""
        return self._kinds[-1]

    def set_soil(self, kind, picture):
        """Change the soil to this kind (its picture, geometry/soil.py): it
        fades in over SOIL_FADE seconds (step_soil). A change while one is
        fading starts from whichever picture shows more."""
        if self.soil_actor is None or kind == self.soil_kind:
            return
        prop = self.soil_actor.GetProperty()
        if self.soil_mix is not None and self.soil_mix >= 0.5:
            prop.RemoveTexture("earthOld")
            prop.SetTexture("earthOld", prop.GetTexture("earthNew"))
            self._kinds = [self._kinds[-1]]
        elif self.soil_mix is not None:
            self._kinds = [self._kinds[0]]
        prop.RemoveTexture("earthNew")
        prop.SetTexture("earthNew", earth_texture(picture))
        self._kinds.append(kind)
        self.soil_mix = 0.0
        self._set_mix(0.0)

    def step_soil(self, dt):
        """Move a soil change on by dt seconds (every frame)."""
        if self.soil_mix is None:
            return
        self.soil_mix = min(1.0, self.soil_mix + dt / SOIL_FADE)
        if self.soil_mix < 1.0:
            self._set_mix(self.soil_mix * self.soil_mix * (3 - 2 * self.soil_mix))
            return
        prop = self.soil_actor.GetProperty()   # done: the new picture is the only one
        prop.RemoveTexture("earthOld")
        prop.SetTexture("earthOld", prop.GetTexture("earthNew"))
        self._kinds = [self._kinds[-1]]
        self.soil_mix = None
        self._set_mix(0.0)

    def _set_mix(self, value):
        self.soil_actor.GetShaderProperty().GetFragmentCustomUniforms().SetUniformf("uSoilMix", float(value))

class FlowerView:
    """Shows built scenes inside a PyVista plotter, changing them like sand in the wind.

    Usage:
        view = FlowerView(plotter)
        view.show_scene(build_scene("rose", 3))     # at once
        # or blown by the wind (render/wind.py; times in seconds):
        view.start_leaving();  view.set_leave(tau);  view.leave_done()
        view.arrive(build_scene("tulip", 8));  view.set_arrive(tau);  view.arrive_done()
        view.set_time(t)                            # every frame
        view.set_rotation(yaw, pitch)

    The arriving scene is drawn by a second renderer on a layer above, which
    starts with an empty depth buffer: like the web page, it is drawn over
    the leaving scene, never hidden behind it.
    """

    def __init__(self, plotter):
        self.plotter = plotter
        self.current = None    # SceneLayer shown (leaving, during a change)
        self.incoming = None   # SceneLayer arriving during a change
        self.frame = None      # BoxLayer: the box, once it was set
        self.stage = None      # the points the view keeps on screen (the box's corners)
        self.distance = CAMERA_DISTANCE   # the camera's (the box's, once set)
        self.rest = (0.0, 0.0)            # the box's resting turn (yaw, pitch)
        self.matrix = rotation_matrix(0.0, 0.0)
        self.time = 0.0
        self.zoom, self.shift = 3.0, SCREEN_SHIFT
        self.grow_speed = 1.0  # the growth clocks run this many times as fast as the animation (GROW_SPEEDS)
        self.weather = WeatherState()   # the weather in the box (geometry/weather.py)
        self.weather_layer = None       # its particles (render/weather.py), once the box is set
        self.soil_wet = 0.0             # how wet the soil looks (geometry/conditions.py wet_look)
        self.mulch, self.staked = 0.0, False   # Flower Sim's mulch on the soil (0..1) and stake (geometry/stake.py)
        self.soil_puddle = self.soil_crack = 0.0   # standing water, cracks (geometry/conditions.py puddles, cracks)
        self.stress = (0.0, 0.0, 0.0, 0.0)          # the plant on screen's (geometry/conditions.py)
        self.stress2 = (0.0, 0.0, 0.0, 0.0)         # its hungry, overfed, wind-battered
        self.vital = (0.0, 0.0, 0.0, 0.0)           # how it fares (geometry/sim.py vitality, geometry/lifecycle.py)
        # The lights (geometry/lighting.py): which are ticked on, and how bright; set_lights.
        self.lights_on, self.light_level = (), DEFAULT_LEVEL
        self.time_of_day = DEFAULT_TIME   # (geometry/lighting.py TIMES)
        self.look = dict(LOOKS[DEFAULT_TIME])   # the time's look shown, easing toward the time's (ease_look)
        self.look_target = None   # the clock's look (geometry/clock.py look_at) while Time: Auto, else None
        self._backdrop = None
        self._size = None
        self.reserve = self._reserve = 0.0   # the window's bottom kept clear (Flower Sim's dock), a fraction of its height

        plotter.set_background("black")
        plotter.enable_anti_aliasing("msaa")
        camera = plotter.camera
        camera.up = (0.0, 1.0, 0.0)
        camera.clipping_range = self._clipping()

        window = plotter.render_window
        window.SetNumberOfLayers(2)
        self.top = vtk.vtkRenderer()
        self.top.SetLayer(1)
        self.top.InteractiveOff()
        self.top.SetActiveCamera(plotter.renderer.GetActiveCamera())
        window.AddRenderer(self.top)

        window.AddObserver("WindowResizeEvent", lambda *_: self.fit_window())
        self.fit_window()

    @property
    def data(self):
        return self.current.data if self.current else None

    @property
    def layers(self):
        return [layer for layer in (self.current, self.incoming) if layer is not None]

    @property
    def actors(self):
        return [a for layer in self.layers for a in layer.actors]

    @property
    def points_actor(self):
        return self.current.points_actor if self.current else None

    @property
    def hair_actor(self):
        return self.current.hair_actor if self.current else None

    @property
    def changing(self):
        return self.incoming is not None

    # -- scenes ----------------------------------------------------------------

    def _make_layer(self, data, renderer, whole=False):
        layer = SceneLayer(data, self._point_size(), whole)
        layer.set_matrix(self.matrix)
        layer.set_uniform("uT", self.time)
        layer.set_uniform("uEdge", self._edge())
        layer.set_uniform("uGrowGlow", GROW_GLOW * self.grow_speed)
        layer.set_uniform("uGust", self.weather.gust)
        layer.set_light(self.weather.light)
        for actor in layer.actors:
            renderer.AddActor(actor)
        return layer

    def _remove(self, layer, renderer):
        for actor in layer.actors:
            renderer.RemoveActor(actor)

    def show_scene(self, data):
        """Replace whatever is shown with a scene from build_scene(), at once."""
        self.clear()
        self.current = self._make_layer(data, self.plotter.renderer)
        self.current.set_grow(SceneLayer.GROWN)  # shown at once: roots and all

    def start_leaving(self):
        """The current scene starts blowing away to the right (set_leave moves it on)."""
        if self.current is not None:
            self.current.set_uniform("uPhase", LEAVING)
            self.current.set_uniform("uFade", 0.0)

    def set_leave(self, tau):
        if self.current is not None:
            self.current.set_uniform("uFade", tau)

    def leave_done(self):
        """The leaving scene has blown away: drop it."""
        if self.current is not None:
            self._remove(self.current, self.plotter.renderer)
            self.current = None

    def arrive(self, data, grow=False):
        """A new scene, waiting beyond the left edge to blow in (set_arrive
        moves it on); or with grow, waiting to grow in place (start_growing)."""
        if self.incoming is not None:
            self.arrive_done()
        self.incoming = self._make_layer(data, self.top, whole=grow)
        self.incoming.set_uniform("uPhase", STEADY if grow else ARRIVING)
        self.incoming.set_uniform("uFade", 0.0)

    def drop_incoming(self):
        """Forget a scene that was waiting to blow in (it was replaced, or its build failed)."""
        if self.incoming is not None:
            self._remove(self.incoming, self.top)
            self.incoming = None

    def return_current(self):
        """Blow the current scene back in from the left (when its replacement failed)."""
        if self.current is not None and self.incoming is None:
            self.current.set_uniform("uPhase", ARRIVING)
            self.current.set_uniform("uFade", 0.0)

    def set_arrive(self, tau):
        layer = self.incoming or self.current
        if layer is not None:
            layer.set_uniform("uFade", tau)

    def arrive_done(self):
        """The new scene has settled: it becomes the current one, on the bottom layer."""
        if self.incoming is not None:
            if self.current is not None:
                self._remove(self.current, self.plotter.renderer)
            self._remove(self.incoming, self.top)
            self.current, self.incoming = self.incoming, None
            for actor in self.current.actors:
                self.plotter.renderer.AddActor(actor)
        if self.current is not None:
            self.current.set_uniform("uPhase", STEADY)
            self.current.set_uniform("uFade", 0.0)

    def start_growing(self, layer=None):
        """The plant starts growing (layer: default the current one). One that
        has already started keeps its own clock."""
        layer = layer or self.current
        if layer is not None and layer.grow_clock is None:
            layer.set_grow(0.0)

    def grow(self, dt):
        """Move the growth clocks on by dt seconds of animation (every frame;
        cheap: a uniform), times the growth speed."""
        for layer in self.layers:
            if layer.life is not None and not layer.life.quick:
                continue   # grown: the days age it now (ui/window.py _step_life)
            if layer.grow_clock is not None and layer.grow_clock < GROW_DONE and dt > 0:
                layer.set_grow(layer.grow_clock + dt * self.grow_speed, layer.roots_clock)

    def set_grow_speed(self, speed):
        """How fast the plants grow (GROW_SPEEDS; 2: in half the time). It
        applies from now on: a plant part-way keeps what it has grown. The
        growing tips glow just as long (GROW_GLOW seconds) at any speed."""
        self.grow_speed = float(speed)
        for layer in self.layers:
            layer.set_uniform("uGrowGlow", GROW_GLOW * self.grow_speed)

    def set_highlight(self, part, amount):
        """Light up one part of the bouquet on screen (part: its number,
        geometry/helpers.py PART_IDS; 0 none) this far (0..1); the rest of the
        bouquet and the box dim (render/motion.py)."""
        if self.current is not None:
            if self.current.values.get("uHi") != part:
                self.current.set_uniform("uHi", part)
            if self.current.values.get("uHiAmt") != amount:
                self.current.set_uniform("uHiAmt", amount)
        if self.frame is not None:
            self.frame.set_highlight(part, amount)

    def clear(self):
        if self.incoming is not None:
            self._remove(self.incoming, self.top)
        if self.current is not None:
            self._remove(self.current, self.plotter.renderer)
        self.current = self.incoming = None

    # -- the box ------------------------------------------------------------------

    def set_frame(self, data):
        """Show the box from geometry/frames.py build_frame, replacing what was
        there; the camera takes its distance and the view fits its stage.
        (The resting turn is the controller's to use.)"""
        if self.frame is not None:
            self._remove(self.frame, self.plotter.renderer)
        width, height = self.plotter.window_size
        self.frame = BoxLayer(data, line_width_for(max(width, 1), max(height, 1)))
        self.frame.set_matrix(self.matrix)
        for actor in self.frame.actors:
            self.plotter.renderer.AddActor(actor)
        if self.weather_layer is None:   # the particles stay through box rebuilds (the air is the same)
            self.weather_layer = WeatherLayer(data.get("air") or box_air())
            self.weather_layer.set_matrix(self.matrix)
            for actor in self.weather_layer.actors:
                self.plotter.renderer.AddActor(actor)
        self.stage = np.asarray(data["stage"], dtype=float)
        self.distance = float(data["distance"])
        self.rest = tuple(data["rest"])
        self.fit_window(force=True)
        self._apply_weather()

    # -- the weather (geometry/weather.py, render/weather.py) ------------------------

    def set_weather(self, kind, at_once=False):
        """Change the weather: the new kind takes over over WEATHER_FADE seconds
        (step_weather), or at_once: as if it had been there a while."""
        if at_once:
            self.weather = WeatherState(kind)
            self._apply_weather()
        else:
            self.weather.set_kind(kind)

    def set_lights(self, on, level):
        """The lights (geometry/lighting.py): those ticked on (any of LIGHTS: lamp, fill, bounce, glow)
        at this brightness (LEVELS). Nothing ticked: the original black look."""
        self.lights_on, self.light_level = tuple(on), level
        self._apply_weather()

    def set_time_of_day(self, time, at_once=False):
        """Dawn, day, dusk or night (geometry/lighting.py LOOKS): it eases in (at_once: already there)."""
        self.time_of_day = time
        self.look_target = None
        if at_once:
            self.look = dict(LOOKS[time])
        self._apply_weather()

    def set_clock_look(self, look, name, at_once=False):
        """Time: Auto: the clock's look now (geometry/clock.py look_at), which the look eases toward;
        name: the time of day it is closest to."""
        self.time_of_day, self.look_target = name, look
        if at_once:
            self.look = dict(look)

    def set_backdrop(self, center, edge):
        """A soft glow behind the box instead of black: center color in the middle of the window,
        fading to edge at its corners (dithered, so no bands)."""
        renderer = self.plotter.renderer
        renderer.SetBackground(*center)
        renderer.SetBackground2(*edge)
        renderer.SetGradientMode(vtk.vtkViewport.GradientModes.VTK_GRADIENT_RADIAL_VIEWPORT_FARTHEST_CORNER)
        renderer.GradientBackgroundOn()
        renderer.DitherGradientOn()

    def set_soil_wet(self, wet, puddle=0.0, crack=0.0):
        """How wet the soil looks, 0..1 (from the conditions' water): it darkens from the top down;
        soggy, water stands on it (puddle 0..1); parched, it pales and cracks (crack 0..1)."""
        self.soil_wet, self.soil_puddle, self.soil_crack = float(wet), float(puddle), float(crack)

    def set_stress(self, stress, stress2=(0.0, 0.0, 0.0, 0.0)):
        """The plant on screen's stress (too wet, too dry, too cold, too hot; stress2: hungry, overfed,
        wind-battered, 0): render/motion.py GLSL_SYMPTOM."""
        self.stress = tuple(float(v) for v in stress)
        self.stress2 = tuple(float(v) for v in stress2)

    def set_vital(self, vital):
        """How the plant on screen fares: failing, resting, a poor bloom (Flower Sim, geometry/sim.py vitality),
        its petals dropping (the Garden's life cycle, geometry/lifecycle.py)."""
        self.vital = (tuple(float(v) for v in vital) + (0.0,))[:4]

    def show_sim(self, sim, stages):
        """Show this Flower Sim run (geometry/sim.py Sim) on the plant on screen, whose growth stages
        (geometry/growth.py stages) are these: its growth, stress and look, its weather."""
        from geometry.sim import grow_clock, vitality
        from geometry.conditions import puddles, cracks, wet_look
        if self.current is not None:
            self.current.set_grow(grow_clock(sim.growth, stages))
        if self.weather.kind != sim.weather_kind:
            self.set_weather(sim.weather_kind)
        self.stress = sim.cond.stress_vector()
        self.stress2 = sim.cond.stress_vector2()
        self.set_vital(vitality(sim))
        self.set_soil_wet(wet_look(sim.cond.water), puddles(sim.cond.water), cracks(sim.cond.water))
        from geometry.sim import MULCH_TIME
        from geometry.stake import mulch_look
        self.mulch, self.staked = mulch_look(sim.active["mulch"], MULCH_TIME), sim.staked

    def step_weather(self, dt, gust=None):
        """Move the weather on by dt seconds of animation (every frame); gust: the wind held there."""
        self.weather.step(dt, gust)
        self.look = ease_look(self.look, self.look_target or LOOKS[self.time_of_day], dt)
        self._apply_weather()

    def _apply_weather(self):
        w = self.weather
        now = lights_now(self.lights_on, self.light_level, w.amounts.get("mist", 0.0), self.look)   # softened by fog
        lamp, fill, bounce = (round(now[k], 4) for k in ("lamp", "fill", "bounce"))
        light = lit(w, now["scene"])   # the weather's light in the lights', with any lightning
        if now["backdrop"] != self._backdrop:
            self._backdrop = now["backdrop"]
            self.set_backdrop(*now["backdrop"])
        for layer in self.layers:
            if layer.values.get("uGust") != w.gust:
                layer.set_uniform("uGust", w.gust)
            sway = 0.0 if self.staked and layer is self.current else 1.0   # a staked plant stands still
            if layer.values.get("uSway", 1.0) != sway:
                layer.set_uniform("uSway", sway)
            if layer.values.get("uLamp") != lamp:
                layer.set_uniform("uLamp", lamp)
            if layer.values.get("uFill") != fill:
                layer.set_uniform("uFill", fill)
            if layer.values.get("uBounce") != bounce:
                layer.set_uniform("uBounce", bounce)
            layer.set_light(light)
        if self.frame is not None:
            self.frame.set_weather(self.soil_wet, w.snow, light, self.soil_puddle, self.soil_crack, lamp, self.mulch,
                                   self.stress2[1] if self.current is not None else 0.0)
            self.frame.set_stake(self.staked)
        if self.current is not None:
            self.current.set_stress(self.stress, self.stress2)
            self.current.set_vital(self.vital)
        if self.weather_layer is not None:
            self.weather_layer.set_uniform("uGust", w.gust)
            self.weather_layer.set_uniform("uDrift", w.drift)
            self.weather_layer.set_uniform("uGloom", w.gloom)
            self.weather_layer.set_light(light)
            # the sun where the time of day has it, as bright (none at night)
            self.weather_layer.set_sun(self.look["sun"])
            self.weather_layer.set_amounts(dict(w.amounts, sun=w.amounts.get("sun", 0.0) * self.look["sun_amount"]))

    # -- animation -------------------------------------------------------------

    @property
    def _all_layers(self):
        return self.layers + ([self.frame] if self.frame is not None else [])

    def set_time(self, t):
        """Pose the scene at animation time t (seconds). Cheap: one uniform."""
        self.time = t
        for layer in self._all_layers:
            layer.set_uniform("uT", t)
        if self.weather_layer is not None:
            self.weather_layer.set_uniform("uT", t)

    def set_rotation(self, yaw, pitch):
        """Rotate the scene around the origin (yaw around y, then pitch around x)."""
        self.matrix = rotation_matrix(yaw, pitch)
        for layer in self._all_layers:
            layer.set_matrix(self.matrix)
        if self.weather_layer is not None:
            self.weather_layer.set_matrix(self.matrix)

    # -- window ----------------------------------------------------------------

    def fit_window(self, force=False):
        """Match the view (zoom, shift, point size, wind edge) to the window size."""
        size = tuple(self.plotter.window_size)
        if ((size, self.reserve) == (self._size, self._reserve) and not force) or 0 in size:
            return
        self._size, self._reserve = size, self.reserve
        if self.stage is not None:
            self.zoom, self.shift = fit_view(*size, self.stage, self.distance, self.rest, self.reserve)
        else:
            self.zoom, self.shift = original_view(*size)
        camera = self.plotter.camera
        camera.position = (0.0, -self.shift, self.distance)
        camera.focal_point = (0.0, -self.shift, 0.0)
        camera.view_angle = view_angle_for(*size, self.zoom)
        # Moving the camera makes VTK fit the clipping range to the unturned
        # shapes, which would cut off the turned box's near and far corners.
        camera.clipping_range = self._clipping()
        for layer in self.layers:
            layer.set_point_size(self._point_size())
            layer.set_uniform("uEdge", self._edge())
        if self.frame is not None:
            self.frame.set_line_width(line_width_for(*size))
        if self.weather_layer is not None:
            self.weather_layer.set_point_size(self._point_size(), line_width_for(*size))

    def set_reserve(self, reserve):
        """Keep the bottom 
eserve of the window (a fraction of its height) clear: Flower Sim's dock."""
        if reserve != self.reserve:
            self.reserve = reserve
            self.fit_window(force=True)

    def _clipping(self):
        """Near and far planes: everything within 6 units of the middle (the box's
        corners are 4 away, wind-blown grains a little more)."""
        return (max(0.5, self.distance - 6.0), self.distance + 6.0)

    def _point_size(self):
        width, height = self.plotter.window_size
        if self.stage is None:
            return point_size_for(max(width, 1), max(height, 1))
        return point_size_for(max(width, 1), max(height, 1), self.zoom, self.distance)

    def _edge(self):
        width, height = self.plotter.window_size
        return screen_edge(max(width, 1), max(height, 1), self.zoom, self.distance)
