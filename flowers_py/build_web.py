"""Make the browser page: ../Flower Garden.html (next to Flowers.html).

The page runs this folder's Python code in the browser (Pyodide). It carries
a copy of the code it needs (catalog.py, geometry/*.py, render/wind.py,
render/fit.py and web/garden/web_entry.py), so it opens with a double-click like Flowers.html, no
server. Run this again after changing that code or the page itself
(web/template.html and the files it pulls in: web/shared/ for all places,
web/garden/ for the Garden and Flower Sim, web/jar/ for the Jar Garden):

    python build_web.py
"""
import base64
import json
import os
import re
import sys
from dataclasses import asdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # (for geometry.lighting)
from geometry import lighting  # noqa: E402
from version import __version__  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(os.path.dirname(HERE), "web")   # the page's own files
TEMPLATE = os.path.join(WEB, "template.html")
OUT = os.path.join(os.path.dirname(HERE), "Flower Garden.html")
# The page's parts: a line /*@FILE:shared/core.js@*/ in the template is replaced by web/shared/core.js, in place and in
# order, so they run exactly as if they were one file. The scripts share one <script>: what one defines, the later ones
# use. A line <!--@FILE:garden/garden.html#labels@--> is replaced by the part of that file under <!--@PART:labels@-->.
FILE_LINE = re.compile(r"^/\*@FILE:([\w./-]+)@\*/$", re.M)
PART_LINE = re.compile(r"^<!--@FILE:([\w./-]+)#(\w+)@-->$", re.M)


def read_part(name):
    with open(os.path.join(WEB, name), encoding="utf-8") as f:
        return f.read().removesuffix("\n")


def with_markup(page):
    """The template with each <!--@FILE:...#name@--> line replaced by that part."""
    def markup(match):
        name, wanted = match.groups()
        parts = re.split(r"^<!--@PART:(\w+)@-->\n", read_part(name), flags=re.M)   # (what is before the first, then name, part, name, part ...)
        parts = dict(zip(parts[1::2], parts[2::2]))
        if wanted not in parts:
            raise SystemExit(f"web/{name} has no part {wanted}")
        return parts[wanted].removesuffix("\n")
    return PART_LINE.sub(markup, page)


def with_parts(page):
    """The whole page: the template with every such line replaced by what it names."""
    def part(match):
        text = read_part(match.group(1))
        if "</script" in text.lower():
            raise SystemExit(f"web/{match.group(1)} must not contain </script (it would end the page's script)")
        return text
    return FILE_LINE.sub(part, with_markup(page))


def sources():
    """Path inside Pyodide -> source text."""
    files = {"catalog.py": "catalog.py", "render/wind.py": "render/wind.py", "render/fit.py": "render/fit.py",
             "web_entry.py": os.path.join(WEB, "garden", "web_entry.py")}
    for name in sorted(os.listdir(os.path.join(HERE, "geometry"))):
        if name.endswith(".py"):
            files["geometry/" + name] = "geometry/" + name
    out = {"render/__init__.py": ""}  # the page needs nothing else from render/
    for path, disk in files.items():
        with open(os.path.join(HERE, disk), encoding="utf-8") as f:
            out[path] = f.read()
    return out


def soil_pictures():
    """The Jar's soil, a photo scan (web/jar/soil/, see web/jar/ground.js): name -> the picture as a data: address."""
    out = {}
    for name in ("colour", "relief", "more"):
        with open(os.path.join(WEB, "jar", "soil", name + ".webp"), "rb") as f:
            out[name] = "data:image/webp;base64," + base64.b64encode(f.read()).decode("ascii")
    return out


def script_json(value):
    """JSON that is safe inside a <script> element."""
    return json.dumps(value, ensure_ascii=False).replace("</", "<\\/")


def page_text():
    """The page, as text. The same sources always give the same page (nothing in it
    depends on the time), so checks/check_page_fresh.py can compare it byte for byte."""
    sys.path.insert(0, HERE)
    import catalog
    from geometry import conditions as cd, symptoms
    from geometry import weather as w
    from geometry import sim
    from geometry import clock
    from geometry import lifecycle, story
    from flower_info import info_data
    from ui.sidebar import sidebar_data
    from render import motion, wind
    from render import weather as particles

    with open(TEMPLATE, encoding="utf-8") as f:
        page = with_parts(f.read())
    values = {
        "/*@VERSION@*/''": script_json(__version__),
        "<!--@VERSION@-->": __version__,
        "/*@SOURCES@*/{}": script_json(sources()),
        "/*@CATALOG@*/[]": script_json([asdict(f) for f in catalog.FLOWERS]),
        "/*@WIND@*/{}": script_json({"glsl": wind.GLSL_WIND, "duration": wind.DURATION,
                                     "arriveAfter": wind.ARRIVE_AFTER, "hold": wind.WindChange.HOLD}),
        "/*@HIGHLIGHT@*/''": script_json(motion.GLSL_HI_CONSTANTS),
        "/*@SOIL_GLSL@*/''": script_json(motion.GLSL_SOIL),
        "/*@OPEN@*/{}": script_json({"glsl": motion.GLSL_OPEN, "maxPieces": motion.MAX_PIECES,
                                     "pieceCode": motion.PIECE_CODE, "headOpen": motion.HEAD_OPEN,
                                     "leafOpen": motion.LEAF_OPEN, "budSize": motion.BUD_SIZE,
                                     "budClosed": motion.BUD_CLOSED, "budLift": motion.BUD_LIFT,
                                     "leafSize": motion.LEAF_SIZE, "leafFold": motion.LEAF_FOLD}),
        "/*@WEATHER@*/{}": script_json({
            "glsl": particles.GLSL_WEATHER, "gust": motion.GLSL_GUST, "soil": motion.GLSL_SOIL_WEATHER,
            "lamp": motion.GLSL_LAMP, "lights": {"lights": lighting.LIGHTS, "titles": lighting.TITLES, "defaultOn": lighting.DEFAULT_ON,
                       "levels": lighting.LEVELS, "levelTitles": lighting.LEVEL_TITLES,
                       "defaultLevel": lighting.DEFAULT_LEVEL, "levelGain": lighting.LEVEL_GAIN,
                       "levelScene": lighting.LEVEL_SCENE, "base": [lighting.LAMP, lighting.FILL, lighting.BOUNCE],
                       "fog": [lighting.FOG_LAMP, lighting.FOG_FILL], "times": lighting.TIMES,
                       "timeTitles": lighting.TIME_TITLES, "defaultTime": lighting.DEFAULT_TIME,
                       "timeEase": lighting.TIME_EASE, "looks": lighting.LOOKS},
            "kinds": w.KINDS, "titles": w.TITLES, "effects": w.EFFECTS, "amounts": w.AMOUNTS,
            "amountOf": w.AMOUNT_OF, "shaderKind": w.SHADER_KIND, "pointScale": particles.POINT_SCALE,
            "fade": w.WEATHER_FADE, "heldFade": w.HELD_FADE, "snowTime": w.SNOW_TIME,
            "meltTime": w.MELT_TIME, "lightStep": w.LIGHT_STEP, "flashEvery": w.FLASH_EVERY, "flashGain": w.FLASH_GAIN,
            "mistSoft": particles.MIST_SOFT, "sky": particles.GLSL_SKY, "sunFrag": particles.SUN_FRAG,
            "ground": motion.GROUND, "side": motion.SIDE, "gustLean": motion.GUST_LEAN, "gustSide": motion.GUST_SIDE}),
        "/*@CONDITIONS@*/{}": script_json({
            "needs": {f.type: catalog.needs_of(f.type) for f in catalog.FLOWERS}, "notes": catalog.NEEDS_NOTES,
            "waterRange": cd.WATER_RANGE, "tempRange": cd.TEMP_RANGE, "coldLimit": cd.COLD_LIMIT,
            "frostBlooms": cd.FROST_BLOOMS, "hardyFrost": cd.HARDY_FROST, "drain": cd.DRAIN, "field": cd.FIELD,
            "drainRate": cd.DRAIN_RATE, "frozen": cd.FROZEN, "meltWater": cd.MELT_WATER, "climate": cd.CLIMATE,
            "build": cd.BUILD, "recover": cd.RECOVER, "stresses": cd.STRESSES, "words": cd.WORDS, "special": cd.SPECIAL,
            "shows": cd.SHOWS, "wetFrom": cd.WET_FROM, "wetTo": cd.WET_TO, "waterMin": cd.WATER_MIN,
            "waterMax": cd.WATER_MAX, "tempMin": cd.TEMP_MIN, "tempMax": cd.TEMP_MAX, "startWater": cd.START_WATER,
            "startTemp": cd.START_TEMP, "symptomGlsl": motion.GLSL_SYMPTOM, "droopOut": motion.DROOP_OUT,
            "droopDown": motion.DROOP_DOWN, "droopHead": motion.DROOP_HEAD, "droopLeaf": motion.DROOP_LEAF,
            "curl": motion.CURL, "shut": motion.SHUT, "leanSide": motion.LEAN_SIDE, "leanDown": motion.LEAN_DOWN,
            "stems": [float(motion._STEMS[0]), float(motion._STEMS[2])], "cards": symptoms.CARDS,
            "risks": symptoms.RISKS, "harmed": symptoms.HARMED, "harmsAt": symptoms.HARMS_AT,
            "feed": {f.type: catalog.feed_of(f.type) for f in catalog.FLOWERS}, "feedRange": cd.FEED_RANGE,
            "windOf": {f.type: catalog.wind_of(f.type) for f in catalog.FLOWERS}, "windTolerance": cd.WIND_TOLERANCE,
            "soilFood": cd.SOIL_FOOD, "mineralize": cd.MINERALIZE, "leach": cd.LEACH, "builds": cd.BUILDS,
            "windSpan": cd.WIND_SPAN, "foodMin": cd.NUTRIENTS_MIN, "foodMax": cd.NUTRIENTS_MAX}),
        "/*@SIM@*/{}": script_json(sim.sim_data()),
        "/*@STAKE@*/[]": script_json([round(float(v), 4) for v in __import__("numpy").hstack(
            __import__("geometry.stake", fromlist=["build_stake"]).build_stake()).ravel()]),
        "/*@STORY@*/{}": script_json(story.story_data()),
        "/*@INFO@*/{}": script_json(info_data()),
        "/*@CLOCK@*/{}": script_json(clock.clock_data()),
        "/*@LIFE@*/{}": script_json(lifecycle.life_data()),
        "/*@SIDEBAR@*/{\"groups\": [], \"icons\": {}, \"tips\": {}}": script_json(sidebar_data()),
        "/*@JAR_SOIL@*/{}": script_json(soil_pictures()),
        "/*@SOILS@*/{}": script_json({"soils": catalog.SOILS, "notes": catalog.SOIL_NOTES, "fade": motion.SOIL_FADE,
                                      "firstId": motion.SOIL_FIRST_ID, "layerAlpha": motion.LAYER_ALPHA}),
    }
    for marker, value in values.items():
        if page.count(marker) != 1:
            raise SystemExit(f"{marker} should be in web/template.html or its parts once")
        page = page.replace(marker, value)
    return page


def build(out=OUT):
    page = page_text()
    tmp = out + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        f.write(page)
    os.replace(tmp, out)  # never a half-written page
    print(f"wrote {out} ({len(page) // 1024} KB)")


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else OUT)
