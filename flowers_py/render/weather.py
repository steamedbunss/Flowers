"""The weather in the box (geometry/weather.py), drawn on the graphics card.

The particles' rest data (their place in the box as fractions, seed and part)
is uploaded once; each frame only uniforms change:
    uT       animation time
    uGust    the wind's strength now (0..1): rain slants with it
    uDrift   the wind so far, the integral of uGust over time: snow and leaf
             bits are carried along by it (so they never jump when it changes)
    uAmt     how much of this set shows (0..1; each particle shows while its
             seed is below about the amount, so it thins out)
    uLow, uSize   the box above the ground (geometry/frames.py air)
    uKind    which set (geometry/weather.py SHADER_KIND)

Where a particle is, as fractions f of the box (p = low + size f), with
u its place, s its seed:
    rain (1)    falls at RAIN_SPEED (0.85..1.15 times):  phi = fract(u.y - t rate),
                f = (fract(u.x + slant (1 - phi)), phi, u.z),  slant = 0.08 + 0.30 gust
                its tail (part 1) RAIN_LEN back up along its fall;
                splash bits (part 2..) fly out from where it last landed for
                SPLASH_TIME seconds: age = (1 - phi) / rate
    snow (2)    drifts down at 0.45..0.70 units/s, sideways with the wind
                (0.10 drift) and a little wobble; fades in at the top, out at
                the ground and near the walls it wraps through
    windy (3)   leaf bits carried across by the wind (0.45 drift), bobbing
    sunny (4)   motes rising slowly, twinkling
    cloud (6), overcast (7)   soft puffs along the top of the box, drifting with the wind (0.06 and
                0.04 drift) and slowly on their own, fading at the walls; tinted by
                uGloom (white .. storm grey) and the light (uLight, lightning too)
    sun (8)     one point, standing still at its place (uSunAt: the time of day's, geometry/lighting.py
                LOOKS; its own place geometry/weather.py SUN_IN_BOX is the day's),
                drawn as a disc, a glow and, with much sun, rays (SUN_FRAG); dimmed now and
                then by passing clouds in a strong wind
    mist (5)    big soft puffs lying on the soil (all in the lowest quarter
                of the box, most just over the soil), overlapping into a haze, drifting slowly with the wind (0.04 drift) and breathing up
                and down; drawn round and soft (MIST_SOFT), fading at the walls
weather_at is the NumPy reference (checks/check_weather.py tests the shader
against it). The page uses the same GLSL (build_web.py puts it in).
"""
import numpy as np
import pyvista as pv
import vtk

from geometry.weather import AMOUNT_OF, PARTICLES, SHADER_KIND, SUN_IN_BOX, SUN_RAYS as SUN_RAYS_AT, particles

RAIN_SPEED, RAIN_LEN, SPLASH_TIME = 5.5, 0.34, 0.28
# Each set's point size, times the flowers' (render/viewer.py point size).
POINT_SCALE = {"splash": 1.0, "snow": 1.6, "windy": 2.4, "sunny": 2.0, "mist": 70.0, "cloud": 52.0,
               "overcast": 72.0, "sun": 85.0}
CLOUD_DARK = (0.40, 0.42, 0.48)   # the clouds' color at full gloom (times their own)
# A mist puff's alpha across its point: full in the middle, nothing at the rim.
MIST_SOFT = "exp(-18.0 * dot(gl_PointCoord - vec2(0.5), gl_PointCoord - vec2(0.5)))"   # (1 % left at the rim)

GLSL_WEATHER = f"""
float weatherShown(float s, float amount) {{ return clamp((amount - s * 0.92) * 12.5, 0.0, 1.0); }}
float edgeFade(float f) {{ return smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.95, 1.0, f)); }}
vec4 weatherAt(vec3 u, float s, float part, float kind, float t, float gust, float drift, vec3 low, vec3 size) {{
  vec3 f;
  float alpha = 1.0;
  if (kind < 1.5) {{
    float rate = {RAIN_SPEED:.4f} * (0.85 + 0.3 * s) / size.y;
    float phi = fract(u.y - t * rate);
    float slant = 0.08 + 0.30 * gust;
    if (part > 1.5) {{
      float age = (1.0 - phi) / rate;
      float k = clamp(age / {SPLASH_TIME:.4f}, 0.0, 1.0);
      float a = s * 40.0 + part * 2.094;
      vec3 land = low + size * vec3(fract(u.x + slant), 0.0, u.z);
      return vec4(land + vec3(cos(a) * 0.10 * k, 0.07 * sin(3.14159 * k) + 0.005, sin(a) * 0.10 * k),
                  age < {SPLASH_TIME:.4f} ? 1.0 - k : 0.0);
    }}
    f = vec3(fract(u.x + slant * (1.0 - phi)), phi, u.z);
    vec3 p = low + size * f;
    if (part > 0.5) {{
      p += {RAIN_LEN:.4f} * normalize(vec3(-slant * size.x / size.y, 1.0, 0.0));
      p.x = max(p.x, low.x);
      p.y = min(p.y, low.y + size.y);
    }}
    return vec4(p, 1.0);
  }}
  if (kind < 2.5) {{
    float phi = fract(u.y - t * (0.45 + 0.25 * s) / size.y);
    f = vec3(fract(u.x + 0.10 * drift * (0.7 + 0.6 * s) + 0.025 * sin(t * 0.9 + s * 40.0)), phi,
             fract(u.z + 0.02 * cos(t * 0.7 + s * 30.0)));
    alpha = edgeFade(f.x) * edgeFade(f.z) * smoothstep(0.0, 0.015, phi) * (1.0 - smoothstep(0.95, 1.0, phi));
  }} else if (kind < 3.5) {{
    f = vec3(fract(u.x + 0.45 * drift * (0.6 + 0.8 * s)), 0.06 + 0.86 * u.y + 0.03 * sin(t * 1.1 + s * 20.0),
             fract(u.z + 0.03 * sin(t * 0.9 + s * 13.0)));
    alpha = edgeFade(f.x) * edgeFade(f.z);
  }} else if (kind < 4.5) {{
    f = vec3(u.x + 0.02 * sin(t * 0.3 + s * 17.0), fract(u.y + t * 0.015 * (0.5 + s)), u.z + 0.02 * cos(t * 0.27 + s * 11.0));
    float tw = 0.5 + 0.5 * sin(t * 1.7 + s * 60.0);
    alpha = edgeFade(f.x) * edgeFade(f.y) * edgeFade(f.z) * (0.25 + 0.75 * tw * tw * tw * tw);
  }} else if (kind > 7.5) {{
    f = u;
  }} else if (kind > 5.5) {{
    f = vec3(fract(u.x + (kind < 6.5 ? 0.06 : 0.04) * drift + 0.004 * t * (0.6 + 0.8 * s)),
             u.y + 0.006 * sin(t * 0.2 + s * 17.0), u.z + 0.01 * sin(t * 0.13 + s * 11.0));
    alpha = smoothstep(0.0, 0.12, f.x) * (1.0 - smoothstep(0.88, 1.0, f.x)) * smoothstep(0.0, 0.08, f.z)
            * (1.0 - smoothstep(0.92, 1.0, f.z));
  }} else {{
    f = vec3(fract(u.x + 0.04 * drift + 0.03 * sin(t * 0.13 + s * 9.0)), u.y + 0.025 * sin(t * 0.21 + s * 23.0),
             u.z + 0.03 * cos(t * 0.11 + s * 7.0));
    float wall = smoothstep(0.0, 0.18, f.x) * (1.0 - smoothstep(0.82, 1.0, f.x));
    alpha = wall * smoothstep(-0.02, 0.05, f.y) * smoothstep(0.0, 0.12, f.z) * (1.0 - smoothstep(0.88, 1.0, f.z));
  }}
  return vec4(low + size * f, alpha);
}}
"""


def _fract(x):
    return x - np.floor(x)


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _edge(f):
    return _smooth(0.0, 0.05, f) * (1.0 - _smooth(0.95, 1.0, f))


def shown(seed, amount):
    return np.clip((amount - np.asarray(seed) * 0.92) * 12.5, 0.0, 1.0)


def weather_at(unit, seed, part, kind, t, gust, drift, low, size):
    """GLSL weatherAt in NumPy: positions (N, 3) and alphas (N,) of one set's particles."""
    u, s, part = np.asarray(unit, float), np.asarray(seed, float), np.asarray(part, float)
    low, size = np.asarray(low, float), np.asarray(size, float)
    alpha = np.ones(len(u))
    if kind < 1.5:
        rate = RAIN_SPEED * (0.85 + 0.3 * s) / size[1]
        phi = _fract(u[:, 1] - t * rate)
        slant = 0.08 + 0.30 * gust
        f = np.stack([_fract(u[:, 0] + slant * (1 - phi)), phi, u[:, 2]], axis=1)
        p = low + size * f
        tail = part > 0.5
        d = np.array([-slant * size[0] / size[1], 1.0, 0.0])
        p[tail] += RAIN_LEN * d / np.linalg.norm(d)
        p[tail, 0] = np.maximum(p[tail, 0], low[0])
        p[tail, 1] = np.minimum(p[tail, 1], low[1] + size[1])
        splash = part > 1.5
        age = (1 - phi) / rate
        k = np.clip(age / SPLASH_TIME, 0.0, 1.0)
        a = s * 40.0 + part * 2.094
        land = low + size * np.stack([_fract(u[:, 0] + slant), np.zeros(len(u)), u[:, 2]], axis=1)
        bits = land + np.stack([np.cos(a) * 0.10 * k, 0.07 * np.sin(3.14159 * k) + 0.005, np.sin(a) * 0.10 * k], axis=1)
        p[splash] = bits[splash]
        alpha = np.where(splash, np.where(age < SPLASH_TIME, 1 - k, 0.0), 1.0)
        return p, alpha
    if kind < 2.5:
        phi = _fract(u[:, 1] - t * (0.45 + 0.25 * s) / size[1])
        f = np.stack([_fract(u[:, 0] + 0.10 * drift * (0.7 + 0.6 * s) + 0.025 * np.sin(t * 0.9 + s * 40.0)), phi,
                      _fract(u[:, 2] + 0.02 * np.cos(t * 0.7 + s * 30.0))], axis=1)
        alpha = _edge(f[:, 0]) * _edge(f[:, 2]) * _smooth(0.0, 0.015, phi) * (1 - _smooth(0.95, 1.0, phi))
    elif kind < 3.5:
        f = np.stack([_fract(u[:, 0] + 0.45 * drift * (0.6 + 0.8 * s)),
                      0.06 + 0.86 * u[:, 1] + 0.03 * np.sin(t * 1.1 + s * 20.0),
                      _fract(u[:, 2] + 0.03 * np.sin(t * 0.9 + s * 13.0))], axis=1)
        alpha = _edge(f[:, 0]) * _edge(f[:, 2])
    elif kind < 4.5:
        f = np.stack([u[:, 0] + 0.02 * np.sin(t * 0.3 + s * 17.0), _fract(u[:, 1] + t * 0.015 * (0.5 + s)),
                      u[:, 2] + 0.02 * np.cos(t * 0.27 + s * 11.0)], axis=1)
        tw = 0.5 + 0.5 * np.sin(t * 1.7 + s * 60.0)
        alpha = _edge(f[:, 0]) * _edge(f[:, 1]) * _edge(f[:, 2]) * (0.25 + 0.75 * tw ** 4)
    elif kind > 7.5:
        f = u.copy()
    elif kind > 5.5:
        f = np.stack([_fract(u[:, 0] + (0.06 if kind < 6.5 else 0.04) * drift + 0.004 * t * (0.6 + 0.8 * s)),
                      u[:, 1] + 0.006 * np.sin(t * 0.2 + s * 17.0), u[:, 2] + 0.01 * np.sin(t * 0.13 + s * 11.0)], axis=1)
        alpha = (_smooth(0.0, 0.12, f[:, 0]) * (1 - _smooth(0.88, 1.0, f[:, 0])) * _smooth(0.0, 0.08, f[:, 2])
                 * (1 - _smooth(0.92, 1.0, f[:, 2])))
    else:
        f = np.stack([_fract(u[:, 0] + 0.04 * drift + 0.03 * np.sin(t * 0.13 + s * 9.0)),
                      u[:, 1] + 0.025 * np.sin(t * 0.21 + s * 23.0), u[:, 2] + 0.03 * np.cos(t * 0.11 + s * 7.0)], axis=1)
        wall = _smooth(0.0, 0.18, f[:, 0]) * (1 - _smooth(0.82, 1.0, f[:, 0]))
        alpha = wall * _smooth(-0.02, 0.05, f[:, 1]) * _smooth(0.0, 0.12, f[:, 2]) * (1 - _smooth(0.88, 1.0, f[:, 2]))
    return low + size * f, alpha


# What the shaders work out besides the place (the page uses the same GLSL): how a point is drawn (0
# plain, 1 a soft puff, 2 the sun), the clouds' tint, and the sun's strength now.
GLSL_SKY = f"""
float weatherLook(float kind) {{ return kind > 7.5 ? 2.0 : (kind > 4.5 ? 1.0 : 0.0); }}
vec3 weatherTint(float kind, float gloom, vec3 light) {{
  return kind > 5.5 && kind < 7.5 ? mix(vec3(1.0), vec3{CLOUD_DARK}, gloom) * light : vec3(1.0);
}}
float sunNow(float amount, float gust, float drift) {{
  float by = 0.5 + 0.5 * sin(drift * 1.3);   // a cloud going by
  return amount * (1.0 - 0.55 * smoothstep(0.5, 1.0, gust) * by * by * by);
}}
"""
# The sun on its point (pc: gl_PointCoord; sun: sunNow): a disc, hot white-yellow in the middle and golden
# orange at the rim, a warm glow, and from SUN_RAYS on a ring of crisp rays (so it can't pass for the moon);
# pale, small and rayless with little sun (behind cloud), warm and big with much. ink: 1 on the page's light
# theme, where pale tones vanish into the pale backdrop: every color a step deeper and more golden (0
# elsewhere). Gives (color, alpha).
SUN_FRAG = f"""
vec4 sunLook(vec2 pc, float sun, vec3 disc, float ink) {{
  vec2 d = pc - vec2(0.5);
  float r = length(d) * 2.0;
  float warm = smoothstep(0.25, 0.75, sun);
  float R = mix(0.16, 0.30, sun);
  float body = 1.0 - smoothstep(R * 0.86, R, r);
  float glow = exp(-r * r * mix(13.0, 5.0, sun)) * mix(0.30, 0.70, sun) * (1.0 + 0.35 * ink);
  float a = atan(d.y, d.x);
  float spikes = pow(0.5 + 0.5 * cos(a * 12.0), 22.0) + 0.6 * pow(0.5 + 0.5 * cos(a * 12.0 + 3.14159), 40.0);
  float rays = smoothstep({SUN_RAYS_AT:.3f}, 0.8, sun) * spikes * 0.95
               * smoothstep(R * 1.12, R * 1.3, r) * (1.0 - smoothstep(R * 1.32, 0.42 + R * 0.56, r));
  vec3 core = mix(mix(vec3(0.95, 0.96, 1.0), vec3(1.0, 0.98, 0.84), warm), vec3(1.0, 0.88, 0.45), ink);
  vec3 rim = mix(mix(vec3(0.85, 0.87, 0.92), vec3(1.0, 0.74, 0.20), warm), vec3(0.98, 0.58, 0.08), ink);
  vec3 face = mix(core, rim, smoothstep(0.0, R, r));
  vec3 halo = mix(mix(vec3(0.82, 0.86, 0.94), vec3(1.0, 0.70, 0.22), warm), vec3(1.0, 0.62, 0.12), ink);
  vec3 ray = mix(vec3(1.0, 0.80, 0.30), vec3(0.98, 0.60, 0.10), ink);
  float shine = glow + rays;
  vec3 outside = (halo * glow + ray * rays) / max(shine, 1e-4);
  float alpha = clamp(max(body, shine), 0.0, 1.0) * min(1.0, sun * 1.6) * (1.0 - smoothstep(0.88, 1.0, r));
  return vec4(mix(outside, face * mix(vec3(1.0), disc, 0.25), body), alpha);
}}
"""


# --- The actors ---------------------------------------------------------------
WEATHER_DEC = ("//VTK::PositionVC::Dec\nin float seed;\nin float part;\nout float weatherAlpha;\nout float weatherSoft;\n"
               "out vec3 weatherTintV;\nout float weatherSun;\n" + GLSL_WEATHER + GLSL_SKY)
WEATHER_IMPL = ("  vec4 placed = weatherAt(uKind > 7.5 ? uSunAt : vertexMC.xyz, seed, part, uKind, uT, uGust, uDrift, uLow, uSize);\n"
                "  weatherAlpha = placed.w * weatherShown(seed, uAmt);\n"
                "  weatherSoft = weatherLook(uKind);\n"
                "  weatherTintV = weatherTint(uKind, uGloom, uLight);\n"
                "  weatherSun = sunNow(uAmt, uGust, uDrift);\n"
                "  vec4 movedMC = vec4(placed.xyz, 1.0);\n#define vertexMC movedMC\n  //VTK::PositionVC::Impl")
WEATHER_FRAG_DEC = ("//VTK::Color::Dec\nin float weatherAlpha;\nin float weatherSoft;\nin vec3 weatherTintV;\n"
                    "in float weatherSun;\n" + SUN_FRAG)
WEATHER_FRAG_IMPL = ("//VTK::Color::Impl\n  opacity *= weatherAlpha;\n"
                     "  diffuseColor *= weatherTintV;\n  ambientColor *= weatherTintV;\n"
                     f"  if (weatherSoft > 1.5) {{ vec4 sunC = sunLook(gl_PointCoord, weatherSun, diffuseColor, 0.0);\n"
                     "    diffuseColor = sunC.rgb; ambientColor = vec3(0.0); opacity = sunC.a; }\n"
                     f"  else if (weatherSoft > 0.5) opacity *= {MIST_SOFT};\n  if (opacity < 0.005) discard;")
VERTEX_UNIFORMS = ("uT", "uGust", "uDrift", "uAmt", "uKind", "uGloom")


def particle_actor(name, data, air):
    """One set of particles (geometry/weather.py particles): rain as lines, the rest as points."""
    unit = np.asarray(data["unit"], dtype=np.float32)
    n = len(unit)
    if name == "rain":
        mesh = pv.PolyData(unit, lines=np.column_stack([np.full(n // 2, 2), np.arange(0, n, 2),
                                                        np.arange(1, n, 2)]).ravel())
    else:
        mesh = pv.PolyData(unit)
    mesh["rgba"] = (np.clip(data["rgba"], 0, 1) * 255).astype(np.uint8)
    mesh["seeds"] = np.asarray(data["seed"], dtype=np.float32)
    mesh["parts"] = np.asarray(data["part"], dtype=np.float32)
    mapper = vtk.vtkOpenGLPolyDataMapper()
    mapper.SetInputData(mesh)
    mapper.SetScalarModeToUsePointFieldData()
    mapper.SelectColorArray("rgba")
    mapper.SetColorModeToDirectScalars()
    mapper.ScalarVisibilityOn()
    for attribute, array in (("seed", "seeds"), ("part", "parts")):
        mapper.MapDataArrayToVertexAttribute(attribute, array, vtk.vtkDataObject.FIELD_ASSOCIATION_POINTS, -1)
    actor = vtk.vtkActor()
    actor.SetMapper(mapper)
    prop = actor.GetProperty()
    prop.LightingOff()
    if name != "rain":
        prop.SetRepresentationToPoints()
    shader = actor.GetShaderProperty()
    shader.AddVertexShaderReplacement("//VTK::PositionVC::Dec", True, WEATHER_DEC, False)
    shader.AddVertexShaderReplacement("//VTK::PositionVC::Impl", True, WEATHER_IMPL, False)
    shader.AddFragmentShaderReplacement("//VTK::Color::Dec", True, WEATHER_FRAG_DEC, False)
    shader.AddFragmentShaderReplacement("//VTK::Color::Impl", True, WEATHER_FRAG_IMPL, False)
    uniforms = shader.GetVertexCustomUniforms()
    for uniform in VERTEX_UNIFORMS:
        uniforms.SetUniformf(uniform, 0.0)
    uniforms.SetUniformf("uKind", SHADER_KIND[name])
    uniforms.SetUniform3f("uLight", [1.0, 1.0, 1.0])
    uniforms.SetUniform3f("uSunAt", [float(v) for v in SUN_IN_BOX])
    low, high = (np.asarray(v, dtype=float) for v in air)
    uniforms.SetUniform3f("uLow", [float(v) for v in low])
    uniforms.SetUniform3f("uSize", [float(v) for v in high - low])
    actor.VisibilityOff()
    return actor


class WeatherLayer:
    """The particle sets in the box (one actor each), shown while their
    weather's amount is above nothing. The box's air comes from the frame
    data ("air", geometry/frames.py)."""

    def __init__(self, air):
        self.air = air
        self.sets = particles()
        self.actor = {name: particle_actor(name, self.sets[name], air) for name in PARTICLES}
        self.values = {}

    @property
    def actors(self):
        return list(self.actor.values())

    def set_uniform(self, name, value):
        """uT, uGust, uDrift, uGloom for every set."""
        if self.values.get(name) == value:
            return
        self.values[name] = value
        for actor in self.actors:
            actor.GetShaderProperty().GetVertexCustomUniforms().SetUniformf(name, float(value))

    def set_light(self, light):
        """The light the clouds are seen in (geometry/weather.py lit)."""
        light = [float(v) for v in light]
        if self.values.get("uLight") == light:
            return
        self.values["uLight"] = light
        for actor in self.actors:
            actor.GetShaderProperty().GetVertexCustomUniforms().SetUniform3f("uLight", light)

    def set_sun(self, at):
        """Where the sun stands in the box (fractions; geometry/lighting.py LOOKS "sun")."""
        at = [round(float(v), 5) for v in at]
        if self.values.get("uSunAt") == at:
            return
        self.values["uSunAt"] = at
        self.actor["sun"].GetShaderProperty().GetVertexCustomUniforms().SetUniform3f("uSunAt", at)

    def set_amounts(self, amounts):
        """How much of each set shows (geometry/weather.py AMOUNT_OF: rain shows the splashes too)."""
        for name, actor in self.actor.items():
            amount = float(amounts.get(AMOUNT_OF[name], 0.0))
            actor.SetVisibility(amount > 0.001)
            actor.GetShaderProperty().GetVertexCustomUniforms().SetUniformf("uAmt", amount)

    def set_matrix(self, matrix):
        vtk_matrix = pv.vtkmatrix_from_array(matrix)
        for actor in self.actors:
            actor.SetUserMatrix(vtk_matrix)

    def set_point_size(self, size, line_width):
        for name, actor in self.actor.items():
            if name == "rain":   # 1 px: wider lines go through VTK's geometry shader, which drops weatherAlpha
                actor.GetProperty().SetLineWidth(1.0)
            else:
                actor.GetProperty().SetPointSize(max(1.0, size * POINT_SCALE[name]))

