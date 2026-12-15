"""Labels for the soil's layers (geometry/soil.py), next to the plant's own
(geometry/labels.py), in the same form:

    {"part": "soil-<k>", "id": SOIL_FIRST_ID + k (the layer lights up as this
     part, render/motion.py GLSL_SOIL), "title": the layer's name, "text":
     what the layer is, "note": why this flower grows best in this soil (or,
     in another soil the Soil list chose, which soil it grows best in),
     "roots": False, "still": True (the soil doesn't sway: its anchors stay
     put), "born": 0, "anchors": [[x, y, z, 0, 0], ...]}

Each layer gets anchors on the block's four sides at the middle of its depth
(3 along each side), so its arrow points at the side facing the viewer.
"""
import catalog

from . import frames
from .soil import STYLES, bands

SOIL_FIRST_ID = 20   # render/motion.py SOIL_FIRST_ID
ALONG = (0.25, 0.5, 0.75)

# What each layer is (by soil kind and layer name).
LAYER_TEXTS = {
    ("loam", "Topsoil"): "Dark and crumbly, full of humus, worms and fine roots: most of a plant's food is here.",
    ("loam", "Subsoil"): "Firmer and paler, with less humus. Deep roots reach down here for water.",
    ("loam", "Sandy subsoil"): "Coarser, sandier earth with stones, worn from the rock below.",
    ("sandy", "Sandy topsoil"): "A thin layer of sand darkened by a little humus.",
    ("sandy", "Sand"): "Loose grains that water runs straight through. It warms up fast in spring but holds little "
                       "food. The faint stripes are layers laid down by water long ago.",
    ("sandy", "Gravelly sand"): "Coarse sand and gravel deeper down, draining even faster.",
    ("chalky", "Topsoil"): "A thin, dark, stony layer over the chalk: alkaline and quick to dry out.",
    ("chalky", "Chalk rubble"): "Broken lumps of chalk, loosened by frost and roots, with dark flints in pale rinds.",
    ("chalky", "Chalk"): "Soft white rock made of the shells of tiny sea creatures. It soaks up water and keeps the "
                         "soil alkaline.",
    ("clay", "Topsoil"): "Dark and rich, full of food for the plant, but sticky when wet and it cracks as it dries.",
    ("clay", "Clay"): "Very fine particles packed tight: it holds water and food but drains slowly. The grey "
                      "patches are where it stays wet.",
    ("clay", "Waterlogged clay"): "Always wet and short of air, the clay turns blue-grey, with rusty streaks along old "
                                  "root channels.",
    ("woodland", "Leaf litter"): "Fallen leaves and twigs, slowly broken down by worms, fungi and insects.",
    ("woodland", "Leaf mould"): "Rotted leaves: dark, soft and spongy, holding water like a sponge. The pale threads "
                                "are fungi.",
    ("woodland", "Subsoil"): "Firmer earth below, where the trees' roots reach.",
    ("acid", "Peat"): "Dark, fibrous and acidic: plant remains that rot only slowly in the wet.",
    ("acid", "Bleached layer"): "Acid water from the peat has washed the iron out of this sand, leaving it ash-grey.",
    ("acid", "Rusty layer"): "The washed-out iron settles here and stains the soil rust-brown. The dark band at its "
                             "top is an iron pan.",
    ("bark", "Sphagnum moss"): "A layer of moss on top keeps a little moisture near the roots.",
    ("bark", "Bark chunks"): "Pieces of pine or fir bark with air between them. The white bits are perlite, which "
                             "keeps the mix open.",
}


def why(flower, kind=None):
    """Why this flower grows best in its soil (catalog.py SOILS and SOIL_NOTES); in another soil (kind),
    what this soil is and which one it grows best in."""
    best = catalog.soil_of(flower.type)
    if kind is not None and kind != best:
        here, there = catalog.SOILS[kind], catalog.SOILS[best]
        return (f"This is {here['name'].lower()}: {here['summary']}. {flower.title} grows best in "
                f"{there['name'].lower()}: {there['summary']}.")
    soil = catalog.SOILS[best]
    text = soil["why"].replace("It grows", f"{flower.title} grows", 1)
    note = catalog.SOIL_NOTES.get(flower.type)
    return f"{text} {note}" if note else text


def build_soil_labels(flower, kind=None):
    """The labels of the soil this flower grows in (see the module docstring): its best, or this kind."""
    note = why(flower, kind)
    kind = kind or catalog.soil_of(flower.type)
    low, high = frames.inside()
    high[1] = frames.GROUND
    x0, _, z0 = low
    x1, _, z1 = high
    labels = []
    for k, (layer, (top, bottom)) in enumerate(zip(STYLES[kind]["layers"], bands(kind, high[1] - low[1]))):
        y = round(float(frames.GROUND - (top + bottom) / 2), 5)
        anchors = []
        for a in ALONG:
            x, z = x0 + a * (x1 - x0), z0 + a * (z1 - z0)
            for px, pz in ((x, z1), (x1, z), (x, z0), (x0, z)):   # front, right, back, left
                anchors.append([round(float(px), 5), y, round(float(pz), 5), 0.0, 0.0])
        labels.append({"part": f"soil-{k}", "id": SOIL_FIRST_ID + k, "title": layer["name"],
                       "text": LAYER_TEXTS[kind, layer["name"]], "note": note, "roots": False, "still": True,
                       "born": 0.0, "anchors": anchors})
    return labels
