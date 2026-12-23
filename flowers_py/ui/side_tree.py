"""The sidebar's tree in the app (design B; the groups and icons are ui/sidebar.py's).

Each group is a row with its icon, its title and, closed, what it's set to
("Weather  Auto · Rain"). Groups open and close on their own: a click on a
group's row opens it, another click closes it. Several can be open at once,
down to the room the menu gives the tree (set_room: down to the Conditions
panel); when the next one wouldn't fit, the one opened longest ago closes. Only
Plant (START_OPEN) starts open. Opening and closing slide (OPEN_S, CLOSE_S; at once if Windows is
set to show no animations).

Its items hang under it on a thin line, each joined by a short branch; the
chosen one is lit (a soft pill, its branch brighter), a toggle says On or Off on
the right. The row under the pointer (or marked by the keys) glows. A click on
an item emits `clicked` (group, item); the menu (ui/menu.py) does the rest and
tells the tree what is set now (set_value, set_chosen, set_toggle, set_tag).

When one group alone doesn't fit, it scrolls (the wheel or the keys). There is
no scroll bar: while it scrolls, a thin slider shows faintly at the right edge,
and fades away soon after it stops.

Keys (Tab to it): Up/Down move through the rows, Enter or Space click the one
marked, Right opens its group, Left closes it.

Like the Conditions panel it is a small OpenGL widget composited on top of the
3D view (WA_AlwaysStackOnTop), repainted only when what it shows changes.
"""
import time

from qtpy.QtCore import QByteArray, QPointF, QRectF, Qt, QTimer, Signal
from qtpy.QtGui import QColor, QFont, QPainter, QPen, QPixmap
from qtpy.QtOpenGLWidgets import QOpenGLWidget
from qtpy.QtSvg import QSvgRenderer

from ui.sidebar import GROUPS, TIPS, svg

PAD = 6                 # around the rows
GROUP_H, ITEM_H, HEAD_H = 32, 30, 22
GAP = 4                 # under an open group's items
INDENT = 18             # the items' line, from the panel's left edge
BRANCH = 12             # the branch from the line to an item
ICON = 16
SLIDE = 6               # px the items slide down as they open
INK = QColor(245, 245, 245)
SOFT = QColor(255, 255, 255, 160)     # an item not chosen
VALUE = QColor(255, 255, 255, 140)    # a closed group's value
LINE = QColor(255, 255, 255, 46)
LIT = QColor(255, 255, 255, 215)
PILL_ALPHA = 34                        # the chosen item's pill (more while it glows)
ON = QColor("#9fd89f")
PINK = QColor("#f3b4c3")
OPEN_S, CLOSE_S = 0.2, 0.15            # s to open, to close a group
GLOW_IN, GLOW_OUT = 0.1, 0.25          # s for a row's glow to come and go
START_OPEN = "plant"    # the group open at first
THUMB_ALPHA = 0.38      # the scroll slider at its most visible
THUMB_HOLD = 0.7        # s it stays after the last scroll, before fading
THUMB_FADE = 0.35       # s to fade out


def _animations_on():
    """Windows' "Animation effects" setting (off: groups open and close at once)."""
    try:
        import ctypes
        on = ctypes.c_bool(True)
        ctypes.windll.user32.SystemParametersInfoW(0x1042, 0, ctypes.byref(on), 0)   # SPI_GETCLIENTAREAANIMATION
        return bool(on.value)
    except Exception:
        return True


def _ease(a):
    """Ease-out (cubic): quick at first, settling gently."""
    return 1.0 - (1.0 - a) ** 3


def _items_h(g):
    return sum(HEAD_H if it["kind"] == "head" else ITEM_H for it in g["items"]) + GAP


class SideTree(QOpenGLWidget):
    clicked = Signal(str, str)   # (group, item)
    resized = Signal()           # frame_h changed (the menu lays itself out again)

    def __init__(self, parent):
        super().__init__(parent)
        self.setAttribute(Qt.WA_AlwaysStackOnTop)
        self.setFocusPolicy(Qt.TabFocus)
        self.setMouseTracking(True)
        self.setAccessibleName("Settings")
        self.font_group = QFont(self.font())
        self.font_group.setPixelSize(13)
        self.font_group.setWeight(QFont.DemiBold)
        self.font_item = QFont(self.font())
        self.font_item.setPixelSize(13)
        self.font_small = QFont(self.font())
        self.font_small.setPixelSize(11)
        self.groups = GROUPS
        self.hidden_groups = set()     # Flower Sim hides those it sets itself
        self.opened = [START_OPEN]     # the open groups, the one opened longest ago first
        self.room = None               # the most height it may take (set_room); None: not known yet
        self.values = {g["key"]: "" for g in GROUPS}       # a closed group's text
        self.chosen = {}               # group (or an item's "set") -> its chosen item's key (choices)
        self.toggles = {}              # (group, item) -> on
        self.tags = {}                 # (group, item) -> text on the right
        self.disabled = set()          # (group, item) greyed out
        self.scroll = 0.0
        self.hover = None              # the row under the pointer: (group, item or None)
        self.mark = None               # the row the keys move (shown while focused)
        self.solid = False             # a nearly solid background (the narrow window's drawer, over the view)
        self.animate = _animations_on()
        self._amount = {g["key"]: float(g["key"] in self.opened) for g in GROUPS}   # how open, 0..1 (eased when drawn)
        self._glow = {}                # row id -> its glow, 0..1
        self._icons = {}
        self._thumb = 0.0              # the scroll slider's visibility, 0..1
        self._thumb_wait = 0.0
        self._show_after = None        # the group to scroll into view once it has opened
        self._last = None              # when it last moved on (time.perf_counter)
        self._timer = QTimer(self)
        self._timer.setInterval(16)
        self._timer.timeout.connect(self._tick)
        self._rows = []
        self._blocks = {}
        self.frame_h = 0               # the height it asks the menu for: while groups open or close, the larger
        self._relayout()               # of before and after (it is resized once, not every frame)
        self.frame_h = self.content_h

    # -- what it shows ------------------------------------------------------------------

    def set_value(self, group, text):
        if self.values.get(group) != text:
            self.values[group] = text
            self.update()

    def set_chosen(self, group, item):   # (group: or a list of its own in it, an item's "set": ui/sidebar.py)
        if self.chosen.get(group) != item:
            self.chosen[group] = item
            self.update()

    def set_toggle(self, group, item, on):
        if self.toggles.get((group, item)) != bool(on):
            self.toggles[(group, item)] = bool(on)
            self.update()

    def set_tag(self, group, item, text):
        if self.tags.get((group, item)) != text:
            self.tags[(group, item)] = text
            self.update()

    def set_enabled_item(self, group, item, enabled):
        key = (group, item)
        if (key not in self.disabled) != bool(enabled):
            self.disabled.symmetric_difference_update({key})
            self.update()

    def item_enabled(self, group, item):
        return (group, item) not in self.disabled

    def set_hidden_groups(self, keys):
        """Flower Sim hides these groups, and in the others the items that are the Garden's (its clock)."""
        keys = set(keys)
        if keys != self.hidden_groups:
            self.hidden_groups = keys
            self.groups = GROUPS if not keys else [
                {**g, "items": [it for it in g["items"] if not it.get("garden")]} for g in GROUPS]
            self.opened = [k for k in self.opened if k not in keys]
            for k in keys:
                self._amount[k] = 0.0
            self._relayout()
            self._set_frame(self.content_h)

    def is_open(self, key):
        return key in self.opened

    def open_group(self, key, scroll=True):
        """Open this group (the newest open); the oldest open ones close if it wouldn't fit."""
        if key in self.hidden_groups or key is None:
            return
        if key in self.opened:
            self.opened.remove(key)
        self.opened.append(key)
        self._fit()
        if scroll:
            self._show_after = key
        self._start()

    def close_group(self, key):
        if key in self.opened:
            self.opened.remove(key)
            self._start()

    def toggle_group(self, key):
        if key in self.opened:
            self.close_group(key)
        else:
            self.open_group(key)

    def set_room(self, room):
        """The most height the tree may take (the menu's layout): when it gets shorter, the oldest
        open groups close until the rest fit."""
        room = int(room)
        if room == self.room:
            return
        self.room = room
        if self._fit():
            self._start()

    def click(self, group, item):
        """As if the item were clicked (the checks use this too)."""
        if self.item_enabled(group, item):
            self.clicked.emit(group, item)

    def summary(self):
        return {g["key"]: self.values[g["key"]] for g in self.groups if g["key"] not in self.hidden_groups}

    # -- which groups are open ----------------------------------------------------------------

    def _shown(self):
        return [g for g in self.groups if g["key"] not in self.hidden_groups]

    def full_height(self, opened=None):
        """The tree's height once settled with these groups open."""
        opened = self.opened if opened is None else opened
        return 2 * PAD + sum(GROUP_H + (_items_h(g) if g["key"] in opened else 0) for g in self._shown())

    def _fit(self):
        """Close the oldest open groups until the rest fit (keeping the newest). True if any closed."""
        closed = False
        while self.room is not None and len(self.opened) > 1 and self.full_height() > self.room:
            self.opened.pop(0)
            closed = True
        return closed

    # -- rows -------------------------------------------------------------------------------

    def _set_frame(self, h):
        h = int(h)
        if h != self.frame_h:
            self.frame_h = h
            self.resized.emit()

    def _relayout(self):
        """The rows from the top: (kind, group, item, y, height). An opening or closing group's items
        are laid out in full and drawn clipped to its block (self._blocks: top, bottom, eased amount)."""
        rows, blocks, y = [], {}, PAD
        for g in self._shown():
            rows.append(("group", g, None, y, GROUP_H))
            y += GROUP_H
            e = _ease(self._amount[g["key"]])
            if e > 0.0:
                full = _items_h(g)
                shift = -(1.0 - e) * (full * 0.35 + SLIDE)   # the items come down as the block grows
                iy = y + shift
                for it in g["items"]:
                    h = HEAD_H if it["kind"] == "head" else ITEM_H
                    rows.append(("head" if it["kind"] == "head" else "item", g, it, iy, h))
                    iy += h
                blocks[g["key"]] = (y, y + full * e, e)
                y += full * e
        self._rows, self._blocks, self.content_h = rows, blocks, int(round(y + PAD))
        self._clamp()
        self.update()

    def _clamp(self):
        self.scroll = min(max(self.scroll, 0.0), max(self.content_h - self.height(), 0.0))

    def _scroll_to(self, value):
        before = self.scroll
        self.scroll = value
        self._clamp()
        if self.scroll != before:
            self._thumb, self._thumb_wait = 1.0, THUMB_HOLD
            self._timer.start()
            self.update()

    def _show_rows(self, key):
        """Scroll so the group's rows are in view (its header first)."""
        rows = [r for r in self._rows if r[1]["key"] == key]
        if not rows:
            return
        top, bottom = rows[0][3], rows[-1][3] + rows[-1][4] + PAD
        if bottom - self.scroll > self.height():
            self._scroll_to(min(top - PAD, bottom - self.height()))
        elif top - self.scroll < 0:
            self._scroll_to(top - PAD)

    def _visible(self, row):
        """Whether the row shows (an item: inside its group's block, as it is now)."""
        kind, g, _, y, h = row
        if kind == "group":
            return True
        block = self._blocks.get(g["key"])
        return block is not None and y + h / 2 < block[1] and y + h / 2 > block[0]

    def _row_at(self, y):
        y += self.scroll
        for i, row in enumerate(self._rows):
            kind, _, _, top, h = row
            if top <= y < top + h and kind != "head" and self._visible(row):
                return i
        return None

    @staticmethod
    def _id(row):
        return (row[1]["key"], row[2]["key"] if row[2] else None)

    def _index(self, rid):
        return next((i for i, r in enumerate(self._rows) if self._id(r) == rid), None)

    def resizeEvent(self, event):
        super().resizeEvent(event)
        self._clamp()

    # -- what moves: groups opening and closing, glows, the scroll slider ----------------------

    def _start(self):
        if not self.animate:
            for g in self.groups:
                self._amount[g["key"]] = 1.0 if g["key"] in self.opened else 0.0
        self._relayout()
        self._set_frame(max(self.content_h, self.full_height()))
        self._timer.start()
        if not self.animate:
            self._set_frame(self.content_h)

    def _glow_target(self):
        targets = set()
        if self.hover is not None:
            targets.add(self.hover)
        if self.hasFocus() and self.mark is not None:
            targets.add(self.mark)
        return targets

    def step(self):
        """Move on by the time since the last step (the window calls this each frame: its frame loop
        keeps the timer from firing while it runs flat out; on its own the timer does it)."""
        if self._timer.isActive():
            self._tick()

    def _tick(self):
        now = time.perf_counter()
        dt = 0.016 if self._last is None else min(max(now - self._last, 0.0), 0.05)
        self._last = now
        busy = False
        moved = False
        for g in self.groups:   # groups opening and closing
            k = g["key"]
            goal = 1.0 if k in self.opened else 0.0
            a = self._amount[k]
            if a != goal:
                a = min(goal, a + dt / OPEN_S) if goal > a else max(goal, a - dt / CLOSE_S)
                self._amount[k] = a
                moved = True
                busy |= a != goal
        if moved:
            self._relayout()
            if not any(self._amount[g["key"]] != (1.0 if g["key"] in self.opened else 0.0) for g in self.groups):
                self._set_frame(self.content_h)   # settled: the menu fits it to its new height
            if not busy and self._show_after:
                self._show_rows(self._show_after)
                self._show_after = None
        elif self._show_after:
            self._show_rows(self._show_after)
            self._show_after = None
        targets = self._glow_target()   # glows
        for rid in set(self._glow) | targets:
            v = self._glow.get(rid, 0.0)
            v = min(1.0, v + dt / GLOW_IN) if rid in targets else max(0.0, v - dt / GLOW_OUT)
            if v <= 0.0:
                self._glow.pop(rid, None)
            else:
                self._glow[rid] = v
                busy |= v < 1.0 or rid not in targets
        if self._thumb_wait > 0.0:   # the scroll slider
            self._thumb_wait -= dt
            busy = True
        elif self._thumb > 0.0:
            self._thumb = max(0.0, self._thumb - dt / THUMB_FADE)
            busy = True
        self.update()
        if not busy:
            self._timer.stop()
            self._last = None

    # -- mouse and keys -------------------------------------------------------------------------

    def _activate(self, i):
        kind, g, it, _, _ = self._rows[i]
        if kind == "group":
            self.toggle_group(g["key"])
        elif kind == "item":
            self.click(g["key"], it["key"])

    def mousePressEvent(self, event):
        if event.button() == Qt.LeftButton:
            i = self._row_at(event.position().y())
            if i is not None:
                self.mark = self._id(self._rows[i])
                self._activate(i)
        event.accept()

    def mouseMoveEvent(self, event):
        i = self._row_at(event.position().y())
        rid = self._id(self._rows[i]) if i is not None else None
        if rid != self.hover:
            self.hover = rid
            tip = TIPS.get(rid) if rid and rid[1] else None
            self.setToolTip(tip or "")
            self.setCursor(Qt.PointingHandCursor if rid is not None else Qt.ArrowCursor)
            self._timer.start()
        event.ignore()   # the window still sees it (Follow cursor keeps tracking)

    def leaveEvent(self, event):
        self.hover = None
        self._timer.start()
        super().leaveEvent(event)

    def wheelEvent(self, event):
        if self.content_h > self.height():
            self._scroll_to(self.scroll - event.angleDelta().y() / 120.0 * 40.0)
            event.accept()
        else:
            event.ignore()

    def keyPressEvent(self, event):
        key = event.key()
        live = [i for i, r in enumerate(self._rows) if r[0] != "head" and self._visible(r)]
        if not live:
            return super().keyPressEvent(event)
        at = self._index(self.mark) if self.mark is not None else None
        mark = at if at in live else live[0]
        if key in (Qt.Key_Up, Qt.Key_Down):
            k = live.index(mark) + (-1 if key == Qt.Key_Up else 1)
            mark = live[min(max(k, 0), len(live) - 1)]
        elif key in (Qt.Key_Return, Qt.Key_Enter, Qt.Key_Space):
            self.mark = self._id(self._rows[mark])
            self._activate(mark)
            mark = self._index(self.mark)
        elif key in (Qt.Key_Right, Qt.Key_Left):
            g = self._rows[mark][1]
            if key == Qt.Key_Right:
                self.open_group(g["key"])
            else:
                self.close_group(g["key"])
            mark = self._index((g["key"], None))
        else:
            return super().keyPressEvent(event)
        self.mark = self._id(self._rows[mark])
        top, h = self._rows[mark][3], self._rows[mark][4]
        if top - self.scroll < 0:
            self._scroll_to(top - PAD)
        elif top + h - self.scroll > self.height():
            self._scroll_to(top + h + PAD - self.height())
        self._announce()
        self._timer.start()

    def _announce(self):
        i = self._index(self.mark) if self.mark is not None else None
        if i is None:
            return
        kind, g, it, _, _ = self._rows[i]
        if kind == "group":
            text = f"{g['title']}, {'open' if g['key'] in self.opened else 'closed'}. {self.values[g['key']]}"
        else:
            on = self._lit(g, it)
            text = f"{g['title']}: {it['title']}" + (", chosen" if on and it["kind"] == "choice" else "")
            if it["kind"] == "toggle":
                text += ", on" if self.toggles.get((g["key"], it["key"])) else ", off"
        self.setAccessibleName(text)

    def focusInEvent(self, event):
        super().focusInEvent(event)
        self._timer.start()

    def focusOutEvent(self, event):
        super().focusOutEvent(event)
        self._timer.start()

    # -- painting -------------------------------------------------------------------------------

    def _icon(self, name, color):
        dpr = self.devicePixelRatioF()
        key = (name, color.rgba(), dpr)
        if key not in self._icons:
            pix = QPixmap(int(ICON * dpr), int(ICON * dpr))
            pix.fill(Qt.transparent)
            renderer = QSvgRenderer(QByteArray(svg(name, color.name(QColor.HexRgb)).encode()))
            p = QPainter(pix)
            p.setOpacity(color.alphaF())
            renderer.render(p)
            p.end()
            pix.setDevicePixelRatio(dpr)
            self._icons[key] = pix
        return self._icons[key]

    def _lit(self, g, it):
        return it["kind"] == "choice" and self.chosen.get(it.get("set", g["key"])) == it["key"]

    @staticmethod
    def _mix(a, b, t):
        """Color a to b by t (0..1); alpha too. Rounded to steps so icons cache well."""
        t = round(t * 8) / 8
        return QColor(*(int(round(x + (y - x) * t)) for x, y in zip(a.getRgb(), b.getRgb())))

    def _paint_glow(self, p, r, glow, marked, fill_alpha=16):
        """The row's glow: a soft halo around it and a light fill, by glow (0..1)."""
        if glow <= 0.0 and not marked:
            return
        p.setBrush(Qt.NoBrush)
        for grow, alpha in ((3.0, 9), (2.0, 14), (1.0, 22)):   # the halo, fading outward
            p.setPen(QPen(QColor(255, 255, 255, int(alpha * glow)), 1.0))
            p.drawRoundedRect(r.adjusted(-grow, -grow, grow, grow), 7 + grow, 7 + grow)
        p.setPen(QPen(PINK, 1) if marked else Qt.NoPen)
        p.setBrush(QColor(255, 255, 255, int(fill_alpha * glow + (6 if marked else 0))))
        p.drawRoundedRect(r, 7, 7)

    def paintGL(self):
        gl = self.context().functions()
        gl.glClearColor(0.0, 0.0, 0.0, 0.0)
        gl.glClear(0x4000)  # GL_COLOR_BUFFER_BIT
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w = self.width()
        p.setPen(Qt.NoPen)
        p.setBrush(QColor(8, 9, 12, 225) if self.solid else QColor(0, 0, 0, 115))
        box_h = min(self.height(), self.content_h)   # (while a group closes, the widget is still its old height)
        p.drawRoundedRect(QRectF(0, 0, w, box_h), 12, 12)
        if self.hasFocus():
            p.setPen(QPen(PINK, 1))
            p.setBrush(Qt.NoBrush)
            p.drawRoundedRect(QRectF(0.5, 0.5, w - 1, box_h - 1), 12, 12)
        p.setClipRect(QRectF(0, 2, w, box_h - 4))
        p.translate(0, -self.scroll)
        x_line = INDENT
        mark = self.mark if self.hasFocus() else None
        for i, (kind, g, it, y, h) in enumerate(self._rows):
            if kind == "group":
                self._paint_group(p, g, y, h, w, self._glow.get(self._id(self._rows[i]), 0.0),
                                  mark == self._id(self._rows[i]))
        for key, (top, bottom, e) in self._blocks.items():   # each open group's items, clipped to its block
            p.save()
            p.setClipRect(QRectF(0, top, w, bottom - top), Qt.IntersectClip)   # (in the scrolled coordinates)
            p.setOpacity(min(1.0, e * 1.15))
            items = [(i, r) for i, r in enumerate(self._rows) if r[1]["key"] == key and r[0] != "group"]
            last_mid = max((r[3] + r[4] / 2 for _, r in items if r[0] == "item"), default=top)
            p.setPen(QPen(LINE, 1))
            p.drawLine(QPointF(x_line, top - 4), QPointF(x_line, last_mid))
            for i, (kind, g, it, y, h) in items:
                if kind == "head":
                    p.setFont(self.font_small)
                    p.setPen(QColor(255, 255, 255, 105))
                    p.drawText(QRectF(x_line + BRANCH + 8, y + 4, w, h - 4), Qt.AlignLeft | Qt.AlignVCenter, it["title"])
                else:
                    rid = self._id(self._rows[i])
                    self._paint_item(p, g, it, y, h, w, x_line, self._glow.get(rid, 0.0), mark == rid)
            p.restore()
        p.resetTransform()
        p.setClipping(False)
        if self._thumb > 0.0 and self.content_h > self.height():   # the faint scroll slider
            view = self.height() - 12
            length = max(24.0, view * self.height() / self.content_h)
            top = 6 + (view - length) * self.scroll / (self.content_h - self.height())
            thumb = QColor(255, 255, 255)
            thumb.setAlphaF(THUMB_ALPHA * min(self._thumb, 1.0))
            p.setPen(Qt.NoPen)
            p.setBrush(thumb)
            p.drawRoundedRect(QRectF(w - 6, top, 3, length), 1.5, 1.5)
        p.end()

    def _paint_group(self, p, g, y, h, w, glow, marked):
        r = QRectF(PAD, y + 2, w - 2 * PAD, h - 4)
        self._paint_glow(p, r, glow, marked)
        p.drawPixmap(QPointF(PAD + 6, y + (h - ICON) / 2), self._icon(g["icon"], INK))
        p.setFont(self.font_group)
        p.setPen(INK)
        p.drawText(QRectF(PAD + 30, y, w, h), Qt.AlignLeft | Qt.AlignVCenter, g["title"])
        title_w = p.fontMetrics().horizontalAdvance(g["title"])
        e = _ease(self._amount[g["key"]])
        if e < 1.0:   # what it's set to (fading as it opens)
            p.setFont(self.font_item)
            value = QColor(VALUE)
            value.setAlpha(int(VALUE.alpha() * (1.0 - e)))
            p.setPen(value)
            left = PAD + 30 + title_w + 12
            room = QRectF(left, y, w - left - 34, h)
            text = p.fontMetrics().elidedText(self.values.get(g["key"], ""), Qt.ElideRight, int(room.width()))
            p.drawText(room, Qt.AlignRight | Qt.AlignVCenter, text)
        cx, cy = w - PAD - 12, y + h / 2   # the chevron: turns from down (closed) to up (open)
        p.setPen(QPen(self._mix(QColor(255, 255, 255, 130), INK, glow), 1.4, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin))
        d = 1.0 - 2.0 * e
        p.drawPolyline([QPointF(cx - 4, cy - 2 * d), QPointF(cx, cy + 2 * d), QPointF(cx + 4, cy - 2 * d)])

    def _paint_item(self, p, g, it, y, h, w, x_line, glow, marked):
        key = (g["key"], it["key"])
        lit = self._lit(g, it)
        enabled = key not in self.disabled
        if not enabled:
            glow = 0.0
        mid = y + h / 2
        p.setPen(QPen(LIT if lit else self._mix(LINE, LIT, glow * 0.6), 1))
        p.drawLine(QPointF(x_line, mid), QPointF(x_line + BRANCH - 2, mid))
        left = x_line + BRANCH
        r = QRectF(left, y + 2, w - left - PAD - 4, h - 4)
        if lit:
            p.setPen(Qt.NoPen)
            p.setBrush(QColor(255, 255, 255, int(PILL_ALPHA + 18 * glow)))
            p.drawRoundedRect(r, 7, 7)
            self._paint_glow(p, r, glow, marked, fill_alpha=0)
        else:
            self._paint_glow(p, r, glow, marked)
        ink = INK if lit else self._mix(SOFT, INK, glow)
        if not enabled:
            ink = QColor(255, 255, 255, 80)
        p.drawPixmap(QPointF(left + 8, mid - ICON / 2), self._icon(it["icon"], ink))
        p.setFont(self.font_item)
        p.setPen(ink)
        p.drawText(QRectF(left + 32, y, r.width() - 32, h), Qt.AlignLeft | Qt.AlignVCenter, it["title"])
        tag = self.tags.get(key)
        if it["kind"] == "toggle":
            on = self.toggles.get(key, False)
            tag = "On" if on else "Off"
            p.setPen(ON if on and enabled else QColor(255, 255, 255, 110))
        else:
            p.setPen(QColor(255, 255, 255, 120))
        if tag:
            p.setFont(self.font_small)
            p.drawText(QRectF(left, y, r.width() - 10, h), Qt.AlignRight | Qt.AlignVCenter, tag)
