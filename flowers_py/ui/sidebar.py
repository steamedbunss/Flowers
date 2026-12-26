"""The sidebar's tree (design B): its groups, their items and the icons, for the app and the page.

    Plant    Growth on · 1×     each group, closed, says what it is set to now;
    Weather  Auto · Rain        one is open at a time, its items under it on a
    Time     Auto 2× · Dusk     line, the chosen one lit
    Soil     Best
    Light    Normal · 4 on
    View     Follow cursor

Item kinds: "choice" (one of the group's, lit when chosen), "toggle" (on or off,
said on the right), "action" (does something: Random, Refresh), "cycle" (steps
through values: the growth speed), "head" (a small heading, not an item). A group
with two lists of choices (Time: a speed, a time of day) names the second one's
"set"; the others' is their group.

No Qt here: ui/side_tree.py draws it in the app, build_web.py puts GROUPS and
ICONS in the page (web/shared/sidebar.js). Icons are drawn for this app: 24 x 24,
round-capped strokes (svg()).
"""
import catalog
from geometry.clock import SPEED_TITLES, SPEEDS
from geometry.lighting import LEVEL_TITLES, LEVELS, LIGHTS, TIME_TITLES, TIMES
from geometry.lighting import TITLES as LIGHT_TITLES
from geometry.weather import KINDS, TITLES as WEATHER_TITLES


def _circle(cx, cy, r):
    return f"M{cx - r} {cy}a{r} {r} 0 1 0 {2 * r} 0a{r} {r} 0 1 0 {-2 * r} 0"


_RAYS = "M12 2.5v2M12 19.5v2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M2.5 12h2M19.5 12h2M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
_CLOUD_UP = "M7 14.5h10a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.7 1.3A3 3 0 0 0 7 14.5z"
ICONS = {
    # groups
    "plant": "M12 21v-9M12 13c-4 0-6.5-2.5-6.5-6.5 4 0 6.5 2.5 6.5 6.5zM12 11c0-4 2.5-6.5 6.5-6.5 0 4-2.5 6.5-6.5 6.5z",
    "cloud": "M7 18h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.6A3.2 3.2 0 0 0 7 18z",
    "clock": _circle(12, 12, 8.5) + "M12 7.5V12l3 2",
    "spade": "M12 3v9M9.5 3h5M7.5 12h9v3a4.5 4.5 0 0 1-9 0z",
    "bulb": "M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.8 10.6c.8.7 1.3 1.5 1.3 2.4h5c0-.9.5-1.7 1.3-2.4A6 6 0 0 0 12 3z",
    "eye": "M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" + _circle(12, 12, 2.8),
    # Plant
    "shuffle": "M3.5 7h3c5 0 6 10 11 10h3M3.5 17h3c2 0 3-1.3 4-3.2M13.3 10c1-1.7 2.2-3 4.2-3h3M18 4.5l2.5 2.5-2.5 2.5M18 14.5l2.5 2.5-2.5 2.5",
    "refresh": "M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4.5H15",
    "sprout": "M12 20v-7.5M12 12.5c0-3-2.3-5-6-5 0 3.3 2.4 5 6 5zM12 10.5c0-3 2-5 5.5-5 0 3-2 5-5.5 5zM8 20h8",
    "fast": "M4 6.5l7 5.5-7 5.5zM13 6.5l7 5.5-7 5.5z",
    # Weather
    "wand": "M4.5 19.5l10-10M13 7.5l3.5 3.5M17.5 3v3M16 4.5h3M20.5 8.5v2M19.5 9.5h2M8.5 3.5v2M7.5 4.5h2",
    "clear": _circle(12, 12, 4.5),
    "sun": _circle(12, 12, 4) + _RAYS,
    "rain": _CLOUD_UP + "M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5",
    "storm": _CLOUD_UP + "M12.5 16l-2 3.2h3.2l-1.7 2.8",
    "snow": "M12 3.5v17M4.6 7.8l14.8 8.4M4.6 16.2l14.8-8.4M10 4.5l2 2 2-2M10 19.5l2-2 2 2",
    "fog": "M4 8.5h16M6.5 12.5h13M4 16.5h11",
    "wind": "M3.5 9h10a2.8 2.8 0 1 0-2.8-2.8M3.5 13h14a2.8 2.8 0 1 1-2.8 2.8M3.5 17h6",
    # Time
    "sunrise": "M3.5 18h17M7 18a5 5 0 0 1 10 0M12 4.5v5M9.5 7l2.5-2.5L14.5 7M4.5 13.5l1.5.9M19.5 13.5l-1.5.9",
    "day": _circle(12, 12, 4) + _RAYS,
    "sunset": "M3.5 18h17M7 18a5 5 0 0 1 10 0M12 4.5v5M9.5 7l2.5 2.5L14.5 7M4.5 13.5l1.5.9M19.5 13.5l-1.5.9",
    "moon": "M19.5 14.5A7.8 7.8 0 1 1 9.5 4.5a6.3 6.3 0 0 0 10 10z",
    # Soil
    "star": "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z",
    "loam": "M4 11c2.7-1.8 5.3 1.8 8 0s5.3-1.8 8 0M4 15c2.7-1.8 5.3 1.8 8 0s5.3-1.8 8 0M4 19c2.7-1.8 5.3 1.8 8 0s5.3-1.8 8 0",
    "sand": "".join(_circle(x, y, 0.7) for x, y in ((6, 17.5), (10, 19.5), (14.5, 16.5), (18, 19.5), (8, 13), (16.5, 12),
                                                     (12, 9), (12, 14))),
    "stones": "M4 18.5l3-5.5 4 1 2 4.5zM13 18.5l3.2-6.5 3.8 6.5zM8 10l2-3.5 3.2 2-1 2.7z",
    "drop": "M12 3.5c3 4 6 7.3 6 10.8a6 6 0 0 1-12 0c0-3.5 3-6.8 6-10.8z",
    "tree": "M12 3l5.5 8H15l3.5 6h-13L9 11H6.5zM12 17v4",
    "leaf": "M5 19C5 10.5 10.5 5 19.5 4.5 19.5 13.5 14 19 5 19zM5 19l7-7",
    "bark": "M4 9.5l5-3 5 2-2 5-6 1zM13 17.5l4-5 3 3-2 4zM5 18.5l3-2 2 3-4 .8z",
    # Light
    "dim": _circle(12, 12, 3.5) + "M12 5.5h.01M12 18.5h.01M5.5 12h.01M18.5 12h.01",
    "half": _circle(12, 12, 4) + "M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2",
    "bright": _circle(12, 12, 4) + _RAYS,
    "lamp": "M5.5 4.5h13l-2.5 6h-8zM12 10.5v2M9 14.5l-1 3M12 14.5v3.5M15 14.5l1 3",
    "fill": "M4.5 5.5h15v9h-15zM8 19.5h8M12 14.5v5",
    "bounce": "M3.5 19.5h17M6 6l4 9 4-5 4 5",
    "glow": _circle(12, 12, 3) + "M12 4v1M12 19v1M4 12h1M19 12h1M6.3 6.3l.7.7M17 17l.7.7M6.3 17.7l.7-.7M17 7l.7-.7",
    # View
    "pointer": "M6 3.5l12 7.2-5.3 1.5-2.4 5.3z",
    "orbit": "M3.5 12c0 2.3 3.8 4.2 8.5 4.2s8.5-1.9 8.5-4.2-3.8-4.2-8.5-4.2M13.5 5.8L11.7 7.8l1.8 2",
    "tag": "M3.5 12V3.5H12l8.5 8.5-8.5 8.5zM7.5 7.5h.01",
    "gauge": "M4.5 17.5a8.5 8.5 0 1 1 15 0zM12 14l3.5-5M12 14h.01",
    # the rest of the sidebar
    "gamepad": "M6.5 8.5h11a3.5 3.5 0 0 1 3.5 3.5v1.5a3 3 0 0 1-5.5 1.7L14 13.5h-4l-1.5 1.7A3 3 0 0 1 3 13.5V12a3.5 3.5 0 0 1 3.5-3.5zM8 10.5v3M6.5 12h3M15.5 12h.01M17.5 12h.01",
    "flower": _circle(12, 12, 2) + _circle(12, 6.5, 2.8) + _circle(12, 17.5, 2.8) + _circle(6.5, 12, 2.8) + _circle(17.5, 12, 2.8),
    "chevron": "M7 14l5-5 5 5",
    "menu": "M4 7h16M4 12h16M4 17h16",
    "close": "M6 6l12 12M18 6L6 18",
}

WEATHER_ICONS = {"clear": "clear", "sunny": "sun", "rain": "rain", "storm": "storm", "snow": "snow", "fog": "fog",
                 "windy": "wind"}
TIME_ICONS = {"dawn": "sunrise", "day": "day", "dusk": "sunset", "night": "moon"}
SOIL_ICONS = {"loam": "loam", "sandy": "sand", "chalky": "stones", "clay": "drop", "woodland": "tree", "acid": "leaf",
              "bark": "bark"}
LEVEL_ICONS = {"soft": "dim", "normal": "half", "bright": "bright"}
LIGHT_ICONS = {"lamp": "lamp", "fill": "fill", "bounce": "bounce", "glow": "glow"}


def _item(key, title, icon, kind="choice", **more):   # garden=True: Flower Sim hides it (the clock is the Garden's)
    return {"key": key, "title": title, "icon": icon, "kind": kind, **more}


GROUPS = [
    {"key": "plant", "title": "Plant", "icon": "plant", "sim": False, "items": [
        _item("random", "Random", "shuffle", "action"), _item("refresh", "Refresh", "refresh", "action"),
        _item("growth", "Growth", "sprout", "toggle"), _item("speed", "Growth speed", "fast", "cycle")]},
    {"key": "weather", "title": "Weather", "icon": "cloud", "sim": False, "items": [
        _item("auto", "Auto (forecast)", "wand")] + [_item(k, WEATHER_TITLES[k], WEATHER_ICONS[k]) for k in KINDS]},
    {"key": "time", "title": "Time", "icon": "clock", "sim": True, "items": [
        _item("auto", "Auto", "clock", "toggle", garden=True), _item("speed", "Speed", "", "head", garden=True)]
        + [_item(k, SPEED_TITLES[k], "fast", set="time-speed", garden=True) for k in SPEEDS]
        + [_item("times", "Time of day", "", "head")] + [_item(k, TIME_TITLES[k], TIME_ICONS[k]) for k in TIMES]},
    {"key": "soil", "title": "Soil", "icon": "spade", "sim": False, "items": [
        _item("best", "Best for each flower", "star")]
        + [_item(k, v["name"], SOIL_ICONS.get(k, "loam")) for k, v in catalog.SOILS.items()]},
    {"key": "light", "title": "Light", "icon": "bulb", "sim": True, "items": [
        _item("brightness", "Brightness", "", "head")] + [_item(k, LEVEL_TITLES[k], LEVEL_ICONS[k]) for k in LEVELS]
        + [_item("lights", "Lights", "", "head")] + [_item(k, LIGHT_TITLES[k], LIGHT_ICONS[k], "toggle") for k in LIGHTS]},
    {"key": "view", "title": "View", "icon": "eye", "sim": True, "items": [
        _item("follow", "Follow cursor", "pointer"), _item("drag", "Drag 360", "orbit"),
        _item("labels", "Part labels", "tag", "toggle")]},
]
PAGE_ONLY = {   # group: more items, which only the page has (sidebar_data)
    "view": [_item("fps", "Frame rate", "gauge", "toggle")],
}
GROUP_KEYS = tuple(g["key"] for g in GROUPS)
TIPS = {   # what each item does (its tooltip)
    ("plant", "random"): "Choose a random flower",
    ("plant", "refresh"): "Generate another version of this flower",
    ("plant", "growth"): "On: each new flower grows, then lives its life with the clock. Off: it blows in whole and stays in bloom (G)",
    ("plant", "speed"): "How fast plants grow: 1× or 2× (2)",
    ("weather", "auto"): "The weather changes on its own, from a forecast",
    ("time", "auto"): "On: day and night go round at the speed chosen. Off: it stays the time it is",
    ("time", "x1"): "With Time or Weather on Auto: a day in 4 minutes",
    ("time", "x2"): "With Time or Weather on Auto: a day in 2 minutes",
    ("time", "x4"): "With Time or Weather on Auto: a day in 1 minute",
    ("view", "follow"): "Move the cursor to tilt the flower (M)",
    ("view", "drag"): "Drag to turn the flower all the way round (M)",
    ("view", "labels"): "Show the names of the flower's parts (L)",
    ("view", "fps"): "Show how many pictures are drawn each second (F)",
}


def svg(name, color="currentColor", size=24, width=1.7):
    """The icon as an SVG document."""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="{size}" height="{size}" fill="none" '
            f'stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round">'
            f'<path d="{ICONS[name]}"/></svg>')


def sidebar_data():
    """What the page needs (build_web.py)."""
    groups = [{**g, "items": g["items"] + PAGE_ONLY.get(g["key"], [])} for g in GROUPS]
    return {"groups": groups, "icons": ICONS, "tips": {f"{g}.{i}": t for (g, i), t in TIPS.items()}}
