"""Draws the part labels, their lines and the open card over the 3D view.

Everything is drawn by VTK, as 2D shapes and text on renderer layers above
the flowers (layer 2, the card on 3), not as Qt widgets: a widget repainted over the 3D view
every frame halves the frame rate. render/labels.py says where things go;
this draws them and says what is under the pointer (hit).

Looks like the page's: a label is a box with sharp corners (black at 60%, a faint white border)
in a soft white glow (bands fading outward: GLOW), with the part's name; a
thin white line with a faint glow runs from the label to the part. The label
under the pointer, or whose card is open, glows more and its border
brightens (and its part lights up in the flower: highlight_target). The card
is a dark sharp-cornered box with the part's name, what it is, and a pink note about
this flower, with a close button.
"""
import math
import os

import numpy as np
import vtk
from vtk.util import numpy_support

from geometry.conditions import STRESSES
from geometry.symptoms import symptom_card
from .labels import DIM, LabelLayout, card_place, outline_points

SYMPTOM_COLOR = (0.953, 0.706, 0.765)   # a label showing a symptom (geometry/symptoms.py): pink, as the conditions' status

FONTS = {"regular": r"C:\Windows\Fonts\segoeui.ttf", "bold": r"C:\Windows\Fonts\segoeuib.ttf",
         "italic": r"C:\Windows\Fonts\segoeuii.ttf"}
LABEL_FONT, PAD_X, PAD_Y = 13, 11, 6           # logical px
CARD_W, CARD_PAD = 300, 14
LABEL_RADIUS = CARD_RADIUS = 0     # sharp corners (logical px of rounding)
TITLE_FONT, BODY_FONT, NOTE_FONT, CLOSE_FONT = 16, 13, 12, 18
FILL, BORDER, LINE = (0, 0, 0, 0.6), (1, 1, 1, 0.32), (1, 1, 1, 0.85)
HOT_FILL, HOT_BORDER = (0.16, 0.16, 0.18, 0.78), (1, 1, 1, 0.75)   # hovered, or its card open
GLOW_COLOR = (1.0, 0.98, 0.94)
GLOW = ((1.5, 0.20), (3.0, 0.12), (4.5, 0.06), (6.0, 0.025))       # bands: (logical px out, strength)
HOT_GLOW = 1.8                       # the hovered label's glow is this much stronger
LINE_GLOW, GLOW_WIDTH = 0.14, 2.5    # the line's glow: strength, and the glow's line width (logical px)
CARD_FILL, CARD_BORDER = (12 / 255, 13 / 255, 17 / 255, 0.95), (1, 1, 1, 0.22)
BODY_COLOR, NOTE_COLOR = (0.86, 0.86, 0.88), (0.953, 0.706, 0.765)   # the menu's pink


_measure = vtk.vtkTextRenderer()


def text_property(size, kind="regular", color=(1, 1, 1)):
    prop = vtk.vtkTextProperty()
    prop.SetFontSize(max(1, int(round(size))))
    path = FONTS.get(kind)
    if path and not os.path.exists(path):
        path = FONTS["regular"] if os.path.exists(FONTS["regular"]) else None
    if path:
        prop.SetFontFamily(vtk.VTK_FONT_FILE)
        prop.SetFontFile(path)
    else:
        prop.SetFontFamilyToArial()
        prop.SetBold(kind == "bold")
        prop.SetItalic(kind == "italic")
    prop.SetColor(*color)
    prop.SetLineSpacing(1.2)
    return prop


def label_text_property():
    """The labels' text: white with a dark shadow, readable over bright petals."""
    prop = text_property(LABEL_FONT)
    prop.SetShadow(True)
    prop.SetShadowOffset(1, -1)
    return prop


def text_size(prop, text, dpi=72):
    """(width, height) in pixels of this text drawn with this property. VTK
    scales text by the render window's DPI / 72 (the screen's scaling), so font
    sizes are in logical pixels and the measure needs that DPI."""
    box = [0, 0, 0, 0]
    _measure.GetBoundingBox(prop, text or " ", box, int(dpi))
    return box[1] - box[0] + 1, box[3] - box[2] + 1


def wrap(prop, text, width, dpi=72):
    """Greedy word wrap to this width (pixels)."""
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}" if line else word
        if line and text_size(prop, trial, dpi)[0] > width:
            lines.append(line)
            line = word
        else:
            line = trial
    return lines + ([line] if line else [])


_BOX = np.array([(0, 0), (1, 0), (1, 1), (0, 1)], dtype=float)
_OUT = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)], dtype=float)
_NEXT = np.array([1, 2, 3, 0])


def _bands(x, y, w, h, edges):
    """The frames between the box pushed out by edges[k] and by edges[k + 1],
    each as four quads meeting at mitred corners (no overlap, so no bright
    corners): (len(edges) - 1, 4, 4, 2)."""
    box = (x, y) + _BOX * (w, h)
    pushed = box[None] + _OUT[None] * np.asarray(edges, dtype=float)[:, None, None]   # (E, 4, 2)
    i, o = pushed[:-1], pushed[1:]
    return np.stack([o, o[:, _NEXT], i[:, _NEXT], i], axis=2)


_rounded_cache = {}


def rounded(x, y, w, h, r, steps=6):
    """Outline of a rounded rectangle (top-left x, y; y down) as (N, 2)."""
    key = (round(w, 2), round(h, 2), round(r, 2), steps)
    shape = _rounded_cache.get(key)
    if shape is None and r <= 0:  # sharp corners
        shape = _rounded_cache[key] = np.array([(w, 0.0), (w, h), (0.0, h), (0.0, 0.0)])
    if shape is None:
        r = max(0.0, min(r, w / 2, h / 2))
        corners = [(w - r, r, -90), (w - r, h - r, 0), (r, h - r, 90), (r, r, 180)]
        pts = []
        for cx, cy, start in corners:
            for k in range(steps + 1):
                a = math.radians(start + 90 * k / steps)
                pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        shape = _rounded_cache[key] = np.array(pts)
    return shape + (x, y)


class Shapes:
    """2D polygons and lines (window pixels, y down) with a color per shape, in one VTK actor."""

    def __init__(self, renderer, layer):
        self.poly = vtk.vtkPolyData()
        mapper = vtk.vtkPolyDataMapper2D()
        mapper.SetInputData(self.poly)
        mapper.SetScalarModeToUsePointData()
        mapper.SetColorModeToDirectScalars()
        mapper.ScalarVisibilityOn()
        self.actor = vtk.vtkActor2D()
        self.actor.SetMapper(mapper)
        self.actor.SetLayerNumber(layer)
        renderer.AddViewProp(self.actor)
        self.height = 1
        self._empty = False
        self.reset()

    def reset(self, height=1):
        self.height = height
        # Each shape: its points, its color, and its cell (start, count, closed); made into arrays in commit().
        self.points, self.colors, self.counts, self.polys, self.lines = [], [], [], [], []
        self.count = 0

    def _add(self, xy, rgba):
        n = len(xy)
        start, self.count = self.count, self.count + n
        self.points.append(xy)
        self.colors.append(rgba)
        self.counts.append(n)
        return start, n

    def polygon(self, xy, rgba):
        self.polys.append((*self._add(xy, rgba), 0))

    def polygons(self, stack, colors):
        """Groups of polygons of the same size, a color for each group: stack (groups, k, n, 2)."""
        groups, k, n = stack.shape[:3]
        start = self.count
        self.count += groups * k * n
        self.points.append(stack.reshape(-1, 2))
        self.colors.extend(colors)
        self.counts.extend([k * n] * groups)
        self.polys.extend((start + j * n, n, 0) for j in range(groups * k))

    def polyline(self, xy, rgba, closed=False):
        self.lines.append((*self._add(xy, rgba), int(closed)))   # closed: back to its first point

    def set_line_width(self, width):
        self.actor.GetProperty().SetLineWidth(width)

    def commit(self):
        if not self.points and self._empty:
            return  # was empty, still is
        self._empty = not self.points
        if self.points:
            xy = np.vstack(self.points).astype(float)
            pts = np.column_stack([xy[:, 0], self.height - xy[:, 1], np.zeros(len(xy))])  # VTK: y up
            rgba = np.clip(np.asarray(self.colors, dtype=float), 0.0, 1.0)
            colors = np.repeat((rgba * 255).astype(np.uint8), self.counts, axis=0)
        else:
            pts, colors = np.zeros((0, 3)), np.zeros((0, 4), np.uint8)
        points = vtk.vtkPoints()
        points.SetData(numpy_support.numpy_to_vtk(np.ascontiguousarray(pts, dtype=np.float32), deep=True))
        rgba = numpy_support.numpy_to_vtk(np.ascontiguousarray(colors), deep=True)
        rgba.SetName("rgba")
        polys, lines = vtk.vtkCellArray(), vtk.vtkCellArray()
        for cells, shapes in ((polys, self.polys), (lines, self.lines)):
            if shapes:
                start, n, closed = np.asarray(shapes, dtype=np.int64).T
                length = n + closed
                offsets = np.concatenate([[0], np.cumsum(length)])
                at = np.arange(offsets[-1]) - np.repeat(offsets[:-1], length)   # place within its cell
                connectivity = np.repeat(start, length) + np.where(at < np.repeat(n, length), at, 0)
                cells.SetData(numpy_support.numpy_to_vtkIdTypeArray(offsets.astype(np.int64), deep=True),
                              numpy_support.numpy_to_vtkIdTypeArray(connectivity.astype(np.int64), deep=True))
        self.poly.SetPoints(points)
        self.poly.SetPolys(polys)
        self.poly.SetLines(lines)
        self.poly.GetPointData().SetScalars(rgba)
        self.poly.Modified()


def _text_actor(renderer, layer):
    actor = vtk.vtkTextActor()
    actor.GetPositionCoordinate().SetCoordinateSystemToDisplay()
    actor.SetLayerNumber(layer)
    actor.VisibilityOff()
    renderer.AddViewProp(actor)
    return actor


class LabelOverlay:
    """The labels of the bouquet on screen. set_scene() when the bouquet
    changes, update() every frame, hit() and click() for the pointer."""

    def __init__(self, render_window):
        render_window.SetNumberOfLayers(max(3, render_window.GetNumberOfLayers()))
        self.renderer = vtk.vtkRenderer()
        self.renderer.SetLayer(2)
        self.renderer.InteractiveOff()
        render_window.AddRenderer(self.renderer)
        # The card on a layer of its own above the labels (VTK draws all 2D
        # text after the 2D shapes of the same renderer, whatever their order).
        render_window.SetNumberOfLayers(max(4, render_window.GetNumberOfLayers()))
        self.card_renderer = vtk.vtkRenderer()
        self.card_renderer.SetLayer(3)
        self.card_renderer.InteractiveOff()
        render_window.AddRenderer(self.card_renderer)
        self._avoid, self._floor = (), None  # the menu and the growth slider, as update() last had them
        self.window = render_window
        self.glow = Shapes(self.renderer, 0)
        self.fills, self.lines = Shapes(self.renderer, 1), Shapes(self.renderer, 2)
        self.card_fill, self.card_lines = Shapes(self.card_renderer, 0), Shapes(self.card_renderer, 1)
        self.card_texts = {key: _text_actor(self.card_renderer, 2) for key in ("title", "body", "note", "close")}
        self.texts = []
        self.data = None
        self.layout = None
        self.placed = []
        self.open = None          # the label whose card is open
        self.card_rect = self.close_rect = None
        self.scale = None
        self._props = {}
        self._card_cache = None
        self._hidden = False      # everything hidden already: nothing to do while it stays so

    # -- content -----------------------------------------------------------------

    def set_scale(self, scale):
        """Pixels per logical pixel (the screen's scaling)."""
        if scale == self.scale:
            return
        self.scale = scale
        self._props = {
            "label": label_text_property(),
            "title": text_property(TITLE_FONT, "bold"),
            "body": text_property(BODY_FONT, color=BODY_COLOR),
            "note": text_property(NOTE_FONT, "italic", NOTE_COLOR),
            "close": text_property(CLOSE_FONT, color=(0.8, 0.8, 0.82)),
        }
        for actor in self.texts:
            self._style_label(actor)
        self._symptoms = [None] * len(self.texts)   # restyled plain: any symptom labels are set again
        for key, actor in self.card_texts.items():
            actor.GetTextProperty().ShallowCopy(self._props[key])
            actor.GetTextProperty().SetJustificationToLeft()
            actor.GetTextProperty().SetVerticalJustificationToTop()
        self._card_cache = None
        self._sizes = None

    def highlight_target(self, hover):
        """The part number to light up in the flower (0: none): the label under
        the pointer (hover: what hit() found there), else the one whose card is open."""
        labels = self.labels
        if hover is not None and hover[0] == "label" and hover[1] < len(labels):
            return labels[hover[1]]["id"]
        if self.open is not None and self.open < len(labels):
            return labels[self.open]["id"]
        return 0

    def _style_label(self, actor):
        prop = actor.GetTextProperty()
        prop.ShallowCopy(self._props["label"])
        prop.SetJustificationToCentered()
        prop.SetVerticalJustificationToCentered()

    def set_scene(self, data, axis_xz):
        """The labels of this built bouquet (geometry/labels.py data["labels"])."""
        for actor in self.texts:
            self.renderer.RemoveViewProp(actor)
        self._card_cache = None
        self.data = data
        labels = data.get("labels", []) if data else []
        roots = data.get("root_points") if data else None
        self.layout = LabelLayout(labels, outline_points(data["points"]) if data else np.zeros((0, 3)), axis_xz,
                                  outline_points(roots, 300) if roots is not None and len(roots) else ())
        self.texts = []
        for label in labels:
            actor = _text_actor(self.renderer, 3)
            actor.SetInput(label["title"])
            if self._props:
                self._style_label(actor)
            self.texts.append(actor)
        self.open = None
        self.placed = []
        self._sizes = None
        self._hidden = False
        self._symptoms = [None] * len(labels)   # each label's symptom card (geometry/symptoms.py), or None

    def card_of(self, i):
        """(title, text, note) label i shows: its symptom's while the plant shows one, else its part's."""
        label = self.layout.labels[i]
        return self._symptoms[i] or (label["title"], label["text"], label["note"])

    def _update_symptoms(self, view):
        """The stressed plant's labels say what it shows (geometry/symptoms.py)."""
        stress = dict(zip(STRESSES, getattr(view, "stress", (0.0,) * len(STRESSES))))
        note = getattr(view, "needs_note", "")
        harmed = getattr(view, "harmed", None)   # (Flower Sim's; None in the Garden)
        cards = [symptom_card(label["part"], stress, note, harmed) for label in self.layout.labels]
        if cards == self._symptoms:
            return
        self._symptoms = cards
        self._sizes = None
        self._card_cache = None
        for actor, card, label in zip(self.texts, cards, self.layout.labels):
            actor.SetInput(card[0] if card else label["title"])
            if self._props:
                self._style_label(actor)
                if card:
                    actor.GetTextProperty().SetColor(*SYMPTOM_COLOR)

    @property
    def labels(self):
        return self.layout.labels if self.layout else []

    # -- per frame -----------------------------------------------------------------

    def update(self, view, t, dt, show, roots_shown, avoid=(), hover=None, grown=math.inf, floor=None):
        """Place and draw the labels for this frame (view: the FlowerView;
        hover: what hit() found under the pointer; floor: the labels stay above it, pixels)."""
        width, height = self.window.GetSize()
        s = self.scale or 1.0
        self._avoid, self._floor = avoid, floor  # the card keeps clear of them too
        if not show:
            self.open = None  # its label is going: so is the card
            if self.layout is None or all(a < 0.01 for a in self.layout.alpha):
                self.placed, self.card_rect, self.close_rect = [], None, None
                if self.layout is not None:  # they reappear at their places, not gliding from old ones
                    self.layout.pos = [None] * len(self.layout.pos)
                if not self._hidden:
                    self._hide()
                return
        self._hidden = False
        for shapes in (self.glow, self.fills, self.lines, self.card_fill, self.card_lines):
            shapes.reset(height)
        self.lines.set_line_width(max(1.0, 1.2 * s))
        self.glow.set_line_width(GLOW_WIDTH * s)
        self.card_lines.set_line_width(max(1.0, s))
        self.placed, self.card_rect, self.close_rect = [], None, None
        if self.layout is None or not self.layout.labels or not width or not height:
            self._hide()
            return
        self._update_symptoms(view)
        if self._sizes is None:
            self._sizes = []
            dpi = self.window.GetDPI()
            for i in range(len(self.layout.labels)):
                w, _ = text_size(self._props["label"], self.card_of(i)[0], dpi)
                _, h = text_size(self._props["label"], "Ag", dpi)
                self._sizes.append((w + 2 * PAD_X * s, h + 2 * PAD_Y * s))
        self.placed = self.layout.update(t, view.matrix, view.zoom, view.shift, view.distance, width, height,
                                         self._sizes, s, avoid, dt, show, roots_shown, grown, floor,
                                         gust=getattr(getattr(view, "weather", None), "gust", 0.0),
                                         stress=getattr(view, "stress", (0.0, 0.0, 0.0, 0.0)),
                                         vital=getattr(view, "vital", (0.0, 0.0, 0.0, 0.0)),
                                         stress2=getattr(view, "stress2", (0.0, 0.0, 0.0, 0.0)),
                                         sway=0.0 if getattr(view, "staked", False) else 1.0,
                                         open_label=self.open if show else None,
                                         card_size=(CARD_W * s, self._card_cache[6])
                                         if self._card_cache is not None and self._card_cache[0] == self.open else None)
        hot = hover[1] if hover is not None and hover[0] == "label" else self.open
        for i, (actor, o) in enumerate(zip(self.texts, self.placed)):
            a = o["alpha"]
            if a < 0.01:
                actor.VisibilityOff()
                continue
            x, y, w, h = o["x"], o["y"], o["w"], o["h"]
            fill, border, boost = (HOT_FILL, HOT_BORDER, HOT_GLOW) if i == hot else (FILL, BORDER, 1.0)
            # the soft halo: bands around the box, fading outward
            self.glow.polygons(_bands(x, y, w, h, [0.0] + [out * s for out, _ in GLOW]),
                               [(*GLOW_COLOR, min(1.0, strength * boost) * a) for _, strength in GLOW])
            outline = rounded(x, y, w, h, LABEL_RADIUS * s)
            self.fills.polygon(outline, (*fill[:3], fill[3] * a))
            self.lines.polyline(outline, (*border[:3], border[3] * a), closed=True)
            (sx, sy), (tx, ty) = o["start"], o["tip"]
            if math.hypot(tx - sx, ty - sy) > 4 * s:
                self.glow.polyline([(sx, sy), (tx, ty)], (*GLOW_COLOR, LINE_GLOW * boost * a))
                self.lines.polyline([(sx, sy), (tx, ty)], (*LINE[:3], LINE[3] * a))
            actor.SetPosition(x + w / 2, height - (y + h / 2))
            actor.GetTextProperty().SetOpacity(a)
            actor.VisibilityOn()
        self._draw_card(width, height, show)
        for shapes in (self.glow, self.fills, self.lines, self.card_fill, self.card_lines):
            shapes.commit()

    def _draw_card(self, width, height, show):
        i = self.open
        if i is None or i >= len(self.placed) or not show:
            for actor in self.card_texts.values():
                actor.VisibilityOff()
            return
        s = self.scale or 1.0
        card_title, card_text, card_note = self.card_of(i)
        if self._card_cache is None or self._card_cache[0] != i:
            dpi = self.window.GetDPI()
            inner = (CARD_W - 2 * CARD_PAD) * s - 4 * s
            close_w, close_h = text_size(self._props["close"], "\u00d7", dpi)
            title = card_title
            body = "\n".join(wrap(self._props["body"], card_text, inner, dpi))
            note = "\n".join(wrap(self._props["note"], card_note, inner, dpi)) if card_note else ""
            th = text_size(self._props["title"], title + "g", dpi)[1]
            bh = text_size(self._props["body"], body, dpi)[1]
            nh = text_size(self._props["note"], note, dpi)[1] if note else 0
            card_h = 2 * CARD_PAD * s + th + 8 * s + bh + ((10 * s + nh) if note else 0)
            self._card_cache = (i, title, body, note, th, bh, card_h, (close_w, close_h))
        _, title, body, note, th, bh, card_h, (close_w, close_h) = self._card_cache
        card_w = CARD_W * s
        o = self.placed[i]
        x, y = self.layout.card_at or card_place(o, card_w, card_h, width, height, s, self.placed, self._avoid, self._floor)
        a = min(1.0, o["alpha"] / DIM)  # full strength while its label shows (even dimmed)
        outline = rounded(x, y, card_w, card_h, CARD_RADIUS * s)
        self.card_fill.polygon(outline, (*CARD_FILL[:3], CARD_FILL[3] * a))
        self.card_lines.polyline(outline, (*CARD_BORDER[:3], CARD_BORDER[3] * a), closed=True)
        pad = CARD_PAD * s
        places = {"title": (x + pad, y + pad, title), "body": (x + pad, y + pad + th + 8 * s, body),
                  "note": (x + pad, y + pad + th + 8 * s + bh + 10 * s, note),
                  "close": (x + card_w - pad - close_w, y + pad - 4 * s, "\u00d7")}
        for key, actor in self.card_texts.items():
            px, py, text = places[key]
            actor.SetInput(text)
            actor.SetPosition(px, height - py)
            actor.GetTextProperty().SetOpacity(a)
            actor.SetVisibility(bool(text) and a > 0.01)
        self.card_rect = (x, y, x + card_w, y + card_h)
        r = 13 * s
        cx, cy = x + card_w - pad - close_w / 2, y + pad + close_h / 2 - 4 * s
        self.close_rect = (cx - r, cy - r, cx + r, cy + r)

    def _hide(self):
        self._hidden = True
        for shapes in (self.glow, self.fills, self.lines, self.card_fill, self.card_lines):
            shapes.reset()
        for actor in self.texts:
            actor.VisibilityOff()
        for actor in self.card_texts.values():
            actor.VisibilityOff()
        for shapes in (self.glow, self.fills, self.lines, self.card_fill, self.card_lines):
            shapes.commit()

    # -- pointer ---------------------------------------------------------------------

    def hit(self, x, y):
        """What is under this point (window pixels, y down): ("close",), ("card",),
        ("label", i) or None."""
        def inside(rect):
            return rect is not None and rect[0] <= x <= rect[2] and rect[1] <= y <= rect[3]
        if inside(self.close_rect):
            return ("close",)
        if inside(self.card_rect):
            return ("card",)
        for i, o in enumerate(self.placed):
            if o["alpha"] > 0.15 and inside((o["x"], o["y"], o["x"] + o["w"], o["y"] + o["h"])):
                return ("label", i)
        return None

    def click(self, hit):
        """Act on a click at what hit() found: a label opens (or closes) its card,
        the close button or anything else closes it. Returns True if it was ours."""
        if hit is None:
            self.open = None
            return False
        if hit[0] == "label":
            self.open = None if self.open == hit[1] else hit[1]
        elif hit[0] == "close":
            self.open = None
        return True

    def close_card(self):
        was = self.open is not None
        self.open = None
        return was
