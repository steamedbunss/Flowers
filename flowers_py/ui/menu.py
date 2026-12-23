"""The menu floating over the 3D view, ported from the web page's HTML/CSS (design B: a sidebar).

    FLOWER GARDEN                                              (status)  Lily
    [ Flower Sim             ]               A star-shaped bloom with long, curling petals.
    ( Type to search flowers… )                                 Grows best in woodland soil
    ┌ Plant     Growth on · 1× ┐
    │ Weather          Auto  ^ │    (ui/side_tree.py: several groups open, down to the
    │  ├ Auto (forecast)  Rain │     Conditions panel (the oldest closes to make room); items on a
    │  ├ Clear                 │     line, the chosen one lit; a closed group says its value)
    │  └ ...                   │
    │ Time    Auto 2× · Dusk   │
    │ Soil  Light  View ...    │
    └──────────────────────────┘
    14:20 · Rain ...        (ui/conditions_panel.py, under the sidebar)
    Soil: moist · 18 °C · Happy
    Water  ──[████]──●──  50 %        Life ──┬──●┬───┬── Age 4 of 9 (ui/growth_bar.py,
                                                             bottom middle of what is left)

The sidebar is a column on the left: the title, the Flower Sim button, the
search field, the tree and the Conditions panel. In a narrow window (NARROW
px or less) it folds away behind a Menu button and opens over the view.
Every widget is a child of the window, placed over the 3D view; labels let
clicks through to the flowers like the page's `pointer-events: none`.
"""
from qtpy.QtCore import QEvent, QObject, QSize, Qt, QTimer, Signal
from qtpy.QtGui import QColor, QFont, QPalette
from qtpy.QtWidgets import (QAbstractItemView, QGraphicsDropShadowEffect, QLabel, QLineEdit, QListWidget,
                            QListWidgetItem, QPushButton, QWidget)

import catalog
from ui.conditions_panel import WIDTH as PANEL_W, ConditionsPanel
from geometry.clock import DEFAULT_SPEED, auto_title
from geometry.lighting import TIME_TITLES, TIMES
from ui.growth_bar import GrowthBar
from ui.loader import Loader
from ui.side_tree import SideTree

PINK = "#f3b4c3"
NARROW = 760  # px: the sidebar folds behind the Menu button in windows this wide or less (the page's too)
COLUMN_W = 290  # px: the sidebar's width (and the Conditions panel's under it)
ROW_HEIGHT = 38  # suggestion row: 10 px padding around 14 px text
SOIL_LINE = 18   # "Grows best in loam" under the description; the search field moves down by it


def soil_line(flower_type, kind=None):
    """ "Grows best in chalky soil" (catalog.py SOILS); in another soil (the Soil list's), "... · now in clay"."""
    lower = lambda k: catalog.SOILS[k]["name"][0].lower() + catalog.SOILS[k]["name"][1:]  # noqa: E731
    best = catalog.soil_of(flower_type)
    return "Grows best in " + lower(best) + (f" · now in {lower(kind)}" if kind and kind != best else "")


# The Soil list (ui/window.py choose_soil): each flower in its best soil, or every flower in one soil.
SOIL_CHOICES = ("best", *catalog.SOILS)
SOIL_TITLES = {"best": "Best for each flower", **{k: v["name"] for k, v in catalog.SOILS.items()}}


def _button_css(narrow):
    pad, size = ("7px 8px", 11) if narrow else ("8px 12px", 12)
    return f"""
    QPushButton {{ padding: {pad}; border: 1px solid rgba(255,255,255,0.3); border-radius: 15px;
                   background: rgba(0,0,0,0.45); color: white; font-size: {size}px; }}
    QPushButton:hover {{ background: rgba(255,255,255,0.14); }}
    QPushButton:focus {{ border: 1px solid {PINK}; }}
    QPushButton:disabled {{ color: rgba(255,255,255,0.55); border-color: rgba(255,255,255,0.16);
                            background: rgba(0,0,0,0.25); }}
    """


SEARCH_CSS = f"""
QLineEdit {{ padding: 11px 15px; border: 1px solid rgba(255,255,255,0.36); border-radius: 21px;
             background: rgba(0,0,0,0.68); color: white; font-size: 14px; selection-background-color: rgba(243,180,195,0.45); }}
QLineEdit:focus {{ border: 1px solid {PINK}; }}
QLineEdit:disabled {{ color: rgba(255,255,255,0.55); border-color: rgba(255,255,255,0.2); background: rgba(0,0,0,0.37); }}
"""

LIST_CSS = """
QListWidget { padding: 5px; border: 1px solid rgba(255,255,255,0.2); border-radius: 12px;
              background: rgba(12,13,17,0.96); color: white; font-size: 14px; outline: 0; }
QListWidget::item { padding: 0 12px; border-radius: 7px; border: 0; margin: 0; }
QListWidget::item:hover, QListWidget::item:selected { background: rgba(255,255,255,0.12); color: white; }
QScrollBar:vertical { width: 8px; background: transparent; margin: 6px 2px; }
QScrollBar::handle:vertical { background: rgba(255,255,255,0.25); border-radius: 3px; min-height: 24px; }
QScrollBar::add-line, QScrollBar::sub-line, QScrollBar::add-page, QScrollBar::sub-page { height: 0; background: none; }
"""


def _shadow(widget, blur, dy, alpha=255):
    """The page's text-shadow / box-shadow (0 dy blur black)."""
    effect = QGraphicsDropShadowEffect(widget)
    effect.setBlurRadius(blur)
    effect.setOffset(0, dy)
    effect.setColor(QColor(0, 0, 0, alpha))
    widget.setGraphicsEffect(effect)


def _wrap(metrics, text, width):
    """Greedy word wrap of `text` into lines no wider than `width` pixels."""
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if line and metrics.horizontalAdvance(trial) > width:
            lines.append(line)
            line = word
        else:
            line = trial
    return lines + [line] if line else lines


def _passive_label(parent, css):
    """A label that lets mouse clicks through to the 3D view."""
    label = QLabel(parent)
    label.setStyleSheet("background: transparent; " + css)
    label.setAttribute(Qt.WA_TransparentForMouseEvents)
    label.setAttribute(Qt.WA_TranslucentBackground)
    return label


class SearchBox(QObject):
    """Search field with a suggestion list, behaving like the page's combobox.

    - suggestions are the flowers whose name starts with the typed text
    - Up/Down move through them (wrapping), Enter picks the highlighted one
      (or the first), Escape closes the list, clicking picks one
    - the list opens on typing or focus, and closes 120 ms after focus leaves
    """

    chosen = Signal(object)  # catalog.Flower

    def __init__(self, parent):
        super().__init__(parent)
        self.edit = QLineEdit(parent)
        self.edit.setPlaceholderText("Type to search flowers...")
        self.edit.setStyleSheet(SEARCH_CSS)
        self.edit.setClearButtonEnabled(True)
        self.edit.setAccessibleName("Search flowers")
        palette = self.edit.palette()
        palette.setColor(QPalette.PlaceholderText, QColor(255, 255, 255, 148))
        self.edit.setPalette(palette)

        self.list = QListWidget(parent)
        self.list.setStyleSheet(LIST_CSS)
        self.list.setFocusPolicy(Qt.NoFocus)  # focus stays in the search field
        self.list.setSelectionMode(QAbstractItemView.SingleSelection)
        self.list.setVerticalScrollMode(QAbstractItemView.ScrollPerPixel)
        self.list.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        self.list.setMouseTracking(True)
        self.list.setAccessibleName("Matching flowers")
        _shadow(self.list, 35, 12, 140)
        self.list.hide()

        self.matches = []
        self.active = -1
        self.edit.textEdited.connect(self.update_suggestions)
        self.list.itemClicked.connect(self._clicked)
        self.edit.installEventFilter(self)

    # -- suggestions ---------------------------------------------------------------

    def update_suggestions(self):
        query = self.edit.text().strip().lower()
        self.close()
        if not query:
            return
        self.matches = [f for f in catalog.FLOWERS if f.title.lower().startswith(query)]
        if not self.matches:
            item = QListWidgetItem("No matching flowers")
            item.setFlags(Qt.NoItemFlags)
            item.setForeground(QColor(255, 255, 255, 153))
            font = item.font()
            font.setPixelSize(13)
            item.setFont(font)
            item.setSizeHint(QSize(0, 36))  # 10 px padding around 13 px text
            self.list.addItem(item)
        for flower in self.matches:
            item = QListWidgetItem(flower.title)
            item.setSizeHint(QSize(0, ROW_HEIGHT))
            self.list.addItem(item)
        self._fit_height()
        self.list.show()
        self.list.raise_()

    def _fit_height(self):
        rows = sum(self.list.sizeHintForRow(i) for i in range(self.list.count()))
        self.list.setFixedHeight(min(220, rows + 12))

    def set_active(self, index):
        if not self.matches:
            return
        self.active = index % len(self.matches)
        self.list.setCurrentRow(self.active)
        self.list.scrollToItem(self.list.item(self.active))

    def close(self):
        self.matches, self.active = [], -1
        self.list.clear()
        self.list.hide()

    def _clicked(self, item):
        row = self.list.row(item)
        if 0 <= row < len(self.matches):
            self.choose(self.matches[row])

    def choose(self, flower):
        self.edit.clear()
        self.close()
        self.chosen.emit(flower)

    # -- keys and focus ------------------------------------------------------------

    def eventFilter(self, obj, event):
        kind = event.type()
        if kind == QEvent.FocusIn:
            self.update_suggestions()
        elif kind == QEvent.FocusOut:
            QTimer.singleShot(120, self.close)
        elif kind == QEvent.KeyPress:
            key = event.key()
            if key == Qt.Key_Down:
                self.set_active(self.active + 1)
                return True
            if key == Qt.Key_Up:
                self.set_active(len(self.matches) - 1 if self.active < 0 else self.active - 1)
                return True
            if key in (Qt.Key_Return, Qt.Key_Enter) and self.matches:
                self.choose(self.matches[max(0, self.active)])
                return True
            if key == Qt.Key_Escape:
                self.close()
                return True
        return False

    def set_enabled(self, enabled):
        self.edit.setEnabled(enabled)
        if not enabled:
            self.close()


class Menu(QObject):
    """All the menu widgets, placed over `parent` (the window's central widget)."""

    random_clicked = Signal()
    refresh_clicked = Signal()
    mode_clicked = Signal()
    labels_clicked = Signal()
    growth_clicked = Signal()
    speed_clicked = Signal()
    weather_chosen = Signal(str)   # a kind of weather, or "auto", from the Weather group
    soil_chosen = Signal(str)      # a kind of soil, or "best", from the Soil group
    time_chosen = Signal(str)      # dawn, day, dusk or night
    time_auto_clicked = Signal()   # Time: Auto on or off
    clock_speed_chosen = Signal(str)   # how fast the clock runs (geometry/clock.py SPEEDS)
    sim_clicked = Signal()          # the Flower Sim / Flower Garden button (ui/window.py toggle_play)
    lights_changed = Signal(object, object)   # the Light group: brightness level, lights on (geometry/lighting.py)

    def __init__(self, parent):
        super().__init__(parent)
        self.parent = parent
        self.title = _passive_label(parent, "color: white; font-size: 12px; font-weight: bold;")
        font = self.title.font()
        font.setLetterSpacing(QFont.PercentageSpacing, 122)
        self.title.setFont(font)
        self.title.setText("FLOWER GARDEN")
        _shadow(self.title, 10, 2)

        self.sim_button = self._button("Flower Sim", "Flower Sim: keep a plant alive and growing with a few actions (S)")
        self.sim_button.clicked.connect(self.sim_clicked)
        self.menu_button = self._button("Menu", "Show the settings")
        self.menu_button.clicked.connect(self.toggle_drawer)
        self.drawer_open = False     # narrow windows: the sidebar is shown over the view

        # Loader left of the name: "Fading 0.7s" / "Done in 1.9s".
        self.status = Loader(parent, on_resize=self.layout)  # draws its own text shadow

        self.name = _passive_label(parent, "color: white;")
        self.name.setAlignment(Qt.AlignRight | Qt.AlignVCenter)
        _shadow(self.name, 12, 2)
        self.description = _passive_label(parent, "color: rgba(255,255,255,0.72); font-size: 14px;")
        self.description.setAlignment(Qt.AlignRight | Qt.AlignTop)
        self.description.setWordWrap(True)
        _shadow(self.description, 12, 2)
        self.soil = _passive_label(parent, f"color: {PINK}; font-size: 12px;")   # "Grows best in loam"
        self.soil.setAlignment(Qt.AlignRight | Qt.AlignTop)
        _shadow(self.soil, 12, 2)

        self.search = SearchBox(parent)
        self.tree = SideTree(parent)
        self.tree.clicked.connect(self._tree_clicked)
        self.tree.resized.connect(self.layout)
        self.growth_bar = GrowthBar(parent)
        self.conditions = ConditionsPanel(parent)
        self.light_level, self.lights_on = "normal", ()
        self.growth_on, self.speed = True, 1.0
        from ui.sim_panel import HelpCard, SimPanel
        self.sim_panel = SimPanel(parent)   # Flower Sim (ui/sim_panel.py), shown in place of the Conditions panel
        self.sim_panel.hide()
        self.help_card = HelpCard(parent)   # How to play Flower Sim, in the middle
        self.sim_panel.help_clicked.connect(self.open_help)
        self.sim_panel.resized.connect(self.layout)
        from ui.story_card import StoryCard
        self.story = StoryCard(parent)      # Flower Sim's "What's happening" card, under the flower's name
        self.story.resized.connect(self.layout)
        self.play = "garden"
        self.buttons = [self.sim_button, self.menu_button]
        self.widgets = [self.title, *self.buttons, self.status, self.name, self.description, self.soil, self.search.edit,
                        self.tree, self.growth_bar, self.conditions, self.search.list, self.sim_panel,
                        *self.sim_panel.extras, self.story, self.help_card]
        # Report pointer moves over the controls too (Qt only does for widgets
        # that ask), so Follow cursor keeps tracking over the menu like the page.
        for widget in (*self.buttons, self.search.edit, self.search.list, self.search.list.viewport()):
            widget.setMouseTracking(True)
        self._narrow = None
        self._laying_out = False
        self.set_soil("best")
        self.set_growth(True)
        self.set_speed(1.0)
        self.set_labels(False)
        self.set_mode("Mode: Follow cursor", "")
        self.set_time("day")

    def _button(self, text, tip):
        button = QPushButton(text, self.parent)
        button.setToolTip(tip)
        button.setAccessibleName(tip)
        button.setCursor(Qt.PointingHandCursor)
        button.setFocusPolicy(Qt.TabFocus)  # keyboard focus ring only, like :focus-visible
        return button

    # -- the tree (ui/side_tree.py) -----------------------------------------------------

    def _tree_clicked(self, group, item):
        if group == "plant":
            {"random": self.random_clicked, "refresh": self.refresh_clicked, "growth": self.growth_clicked,
             "speed": self.speed_clicked}[item].emit()
        elif group == "weather":
            self.weather_chosen.emit(item)
        elif group == "time":
            from geometry.clock import SPEEDS
            if item == "auto":
                self.time_auto_clicked.emit()
            else:
                (self.clock_speed_chosen if item in SPEEDS else self.time_chosen).emit(item)
        elif group == "soil":
            self.soil_chosen.emit(item)
        elif group == "light":
            from geometry.lighting import LEVELS, LIGHTS
            level, on = self.light_level, set(self.lights_on)
            if item in LEVELS:
                level = item
            else:
                on ^= {item}
            self.lights_changed.emit(level, tuple(k for k in LIGHTS if k in on))
        elif group == "view":
            if item == "labels":
                self.labels_clicked.emit()
            elif item != self.tree.chosen.get("view"):
                self.mode_clicked.emit()

    def current(self, group):
        """The group's chosen item (Weather: "auto" while it is Auto; Time: None then)."""
        return self.tree.chosen.get(group)

    def _plant_value(self):
        self.tree.set_value("plant", f"Growth {'on' if self.growth_on else 'off'} \u00b7 {self.speed:g}\u00d7")

    # -- content -------------------------------------------------------------------

    def set_flower(self, flower, soil=None):
        """Its name, description and soil line (soil: the Soil list's kind it is in now, if not its best)."""
        self.name.setText(flower.title)
        self.description.setText(flower.description)
        self.soil.setText(soil_line(flower.type, soil))
        self.layout()

    def set_soil(self, choice):
        """The Soil group: "best" (each flower in its own) or the kind every flower is in."""
        self.tree.set_chosen("soil", choice)
        self.tree.set_value("soil", "Best" if choice == "best" else SOIL_TITLES[choice])

    def set_time(self, time, auto=False, speed=DEFAULT_SPEED):
        """The Time group: the time of day now (geometry/lighting.py TIMES), whether the clock runs it (Auto),
        and the clock's speed (geometry/clock.py SPEEDS)."""
        self.tree.set_toggle("time", "auto", auto)
        self.tree.set_chosen("time-speed", speed)
        self.tree.set_chosen("time", None if auto else time)
        for key in TIMES:
            self.tree.set_tag("time", key, "now" if auto and key == time else "")
        self.tree.set_value("time", (auto_title(speed) + " \u00b7 " if auto else "") + TIME_TITLES[time])

    def set_clock(self, text):
        """The clock's readout on the Conditions panel ("" hides it); the panel grows a line for it."""
        if self.conditions.set_clock(text):
            self.layout()

    def close_lists(self):
        self.search.close()

    def set_mode(self, label, description):
        mode = "drag" if "360" in label else "follow"
        self.tree.set_chosen("view", mode)
        self.tree.set_value("view", "Drag 360" if mode == "drag" else "Follow cursor")

    def set_labels(self, on):
        self.tree.set_toggle("view", "labels", on)

    def set_weather(self, kind, title):
        """The Weather group: the weather now ("auto": the forecast's, title "Auto · Rain")."""
        self.tree.set_chosen("weather", kind)
        self.tree.set_value("weather", title)
        self.tree.set_tag("weather", "auto", title.split(" \u00b7 ")[-1] if kind == "auto" else "")

    def set_play(self, play):
        """The Garden ("garden") or Flower Sim ("sim"): the title, the button that switches, and what shows.
        Flower Sim hides what would set the plant or its weather (the sim does): the Plant, Weather and
        Soil groups, the search, the growth slider and the Conditions panel."""
        self.play = play
        sim = play == "sim"
        self.title.setText("FLOWER SIM" if sim else "FLOWER GARDEN")
        label = "Flower Garden" if sim else "Flower Sim"
        self.sim_button.setText(label)
        self.sim_button.setToolTip("Back to the Flower Garden (S)" if sim
                                   else "Flower Sim: keep a plant alive and growing with a few actions (S)")
        self.sim_button.setAccessibleName(self.sim_button.toolTip())
        self.tree.set_hidden_groups({"plant", "weather", "soil"} if sim else set())
        for widget in (self.search.edit, self.growth_bar, self.conditions):
            widget.setVisible(not sim)
        if sim:
            self.search.close()
        self.sim_panel.setVisible(sim)
        if not sim:
            self.help_card.hide()
        self.layout()

    def open_help(self):
        """The How to play card (ui/sim_panel.py HelpCard)."""
        self.layout()
        self.help_card.open_card()

    def set_lights(self, level, on):
        """The Light group: the brightness and the lights now (geometry/lighting.py)."""
        from geometry.lighting import LIGHTS, LEVEL_TITLES
        self.light_level, self.lights_on = level, tuple(on)
        self.tree.set_chosen("light", level)
        for k in LIGHTS:
            self.tree.set_toggle("light", k, k in on)
        self.tree.set_value("light", f"{LEVEL_TITLES[level]} \u00b7 {len(on)} on" if on else "Off")

    def toggle_light_list(self):
        """I: open (or close) the Light group."""
        if self.tree.is_open("light") and (not self._narrow or self.drawer_open):
            self.tree.close_group("light")
        else:
            self.open_group("light")

    def open_group(self, key):
        """Open this group of the sidebar (narrow: the drawer too)."""
        if self._narrow and not self.drawer_open:
            self.toggle_drawer()
        self.tree.open_group(key)

    def set_growth(self, on):
        self.growth_on = on
        self.tree.set_toggle("plant", "growth", on)
        self._plant_value()

    def set_speed(self, speed, growth_on=True):
        """The growth speed (1× / 2×): how fast plants grow; greyed out while Growth is off
        (nothing grows but the roots, which keep the speed chosen)."""
        self.speed = speed
        self.tree.set_tag("plant", "speed", f"{speed:g}\u00d7")
        self.tree.set_enabled_item("plant", "speed", growth_on)
        self._plant_value()

    def avoid_rects(self, pad=4):
        """Where the menu is (logical px, x0, y0, x1, y1): the part labels keep clear of it.
        (What is along the bottom is their floor instead: labels_floor.)"""
        rects = []
        for widget in (*self.buttons, self.status, self.name, self.description, self.soil, self.search.edit,
                       self.tree, self.conditions, self.search.list, self.story, self.help_card):
            if widget.isVisible():
                g = widget.geometry()
                rects.append((g.x() - pad, g.y() - pad, g.x() + g.width() + pad, g.y() + g.height() + pad))
        return rects

    def labels_floor(self):
        """The part labels stay above this (logical px): the life bar; Flower Sim: the dock and the hint over it."""
        if self.play == "sim":
            tops = [w.y() for w in (self.sim_panel, self.sim_panel.hint) if w.isVisible()]
            return min(tops) - 4 if tops else None
        return self.growth_bar.y() - 4 if self.growth_bar.isVisible() else None

    def set_locked(self, locked):
        """While a new scene is being made: search, Random and Refresh are disabled."""
        if locked and self.search.edit.hasFocus():
            self.parent.setFocus()  # not on to the next control, where Space would press it
        for item in ("random", "refresh"):
            self.tree.set_enabled_item("plant", item, not locked)
        self.search.set_enabled(not locked)

    def raise_all(self):
        for widget in self.widgets:
            widget.raise_()
        if self.search.list.isVisible():
            self.search.list.raise_()

    def toggle_drawer(self):
        """Narrow windows: show or hide the sidebar over the view (the Menu button)."""
        self.drawer_open = not self.drawer_open
        self.menu_button.setText("Close" if self.drawer_open else "Menu")
        self.menu_button.setToolTip("Hide the settings" if self.drawer_open else "Show the settings")
        self.layout()

    # -- layout (the page's CSS) -----------------------------------------------------

    def layout(self):
        if self._laying_out:   # the tree closing groups to fit asks again: once is enough
            return
        self._laying_out = True
        try:
            self._layout()
        finally:
            self._laying_out = False

    def _layout(self):
        w, h = self.parent.width(), self.parent.height()
        narrow = w <= NARROW
        if narrow != self._narrow:
            self._narrow = narrow
            for button in self.buttons:
                button.setStyleSheet(_button_css(False))
            if not narrow:
                self.drawer_open = False
                self.menu_button.setText("Menu")
        margin = 16 if narrow else 28
        top = 16 if narrow else 22
        sim = self.play == "sim"
        col_w = min(COLUMN_W, w - 2 * margin)
        shown = not narrow or self.drawer_open

        # The sidebar: title, Flower Sim, search, the tree (narrow: the Menu button first, the rest when open).
        self.menu_button.setVisible(narrow)
        title_x = margin
        if narrow:
            mb = self.menu_button.sizeHint()
            self.menu_button.setGeometry(margin, top - 6, mb.width() + 8, mb.height())
            title_x = margin + mb.width() + 18
        title_h = self.title.sizeHint().height()
        self.title.setGeometry(title_x, top, self.title.sizeHint().width() + 4, title_h)
        y = top + title_h + 14
        for widget in (self.sim_button,):
            widget.setVisible(shown)
        bh = self.sim_button.sizeHint().height()
        self.sim_button.setGeometry(margin, y, col_w, bh)
        y += bh + 10
        edit_h = self.search.edit.sizeHint().height()
        self.search.edit.setVisible(shown and not sim)
        if not sim:
            self.search.edit.setGeometry(margin, y, col_w, edit_h)
            self.search.list.setGeometry(margin, y + edit_h + 8, col_w, self.search.list.height())
            y += edit_h + 12

        # The growth slider: bottom middle of what the sidebar leaves (all the width when narrow).
        left = margin if narrow else margin + col_w + 24
        bar_w = min(640, w - left - margin)
        bar_y = h - self.growth_bar.height() - (14 if narrow else 20)
        self.growth_bar.setGeometry(left + (w - margin - left - bar_w) // 2, bar_y, bar_w, self.growth_bar.height())
        # The conditions: under the sidebar (narrow: above the growth slider, all the width).
        panel = self.conditions
        if narrow:
            panel.setFixedWidth(min(COLUMN_W + 40, w - 2 * margin))
            panel.move(margin, bar_y - panel.height() - 8)
        else:
            panel.setFixedWidth(col_w)
            panel.move(margin, h - panel.height() - 20)
        # Flower Sim (ui/sim_panel.py): the dock along the bottom (no growth slider then)
        info_w = (w - 32) if narrow else min(360, w - margin - left - 16)
        info_x = w - margin - info_w
        info_top = (top + 44) if narrow else top
        self.sim_panel.place(w, h, margin, info_top, info_x - margin - 16, narrow)

        # The tree, down to the Conditions panel (Flower Sim: to its dock).
        if sim:
            bottom = (self.sim_panel.y() if self.sim_panel.isVisible() else h) - 12
        else:
            bottom = (panel.y() if not narrow else bar_y - 8 - panel.height()) - 12
        room = max(bottom - y, 80)
        self.tree.set_room(room)   # as many groups open as fit (the oldest open close)
        self.tree.setVisible(shown)
        self.tree.solid = narrow
        self.tree.setGeometry(margin, y, col_w, int(min(room, self.tree.frame_h)))

        # Flower name and description: right-aligned block, top right.
        font = self.name.font()
        font.setPixelSize(int(max(24, min(34, w * 0.03))))
        font.setWeight(QFont.DemiBold)  # the page's 550 renders as Segoe UI Semibold
        font.setLetterSpacing(QFont.PercentageSpacing, 104)
        self.name.setFont(font)
        name_h = self.name.sizeHint().height()
        status_w = 0 if self.status.isHidden() else self.status.width()
        self.name.setGeometry(info_x, info_top, info_w, name_h)
        if status_w:
            text_w = self.name.fontMetrics().horizontalAdvance(self.name.text())
            self.status.move(info_x + info_w - text_w - 12 - status_w, info_top + (name_h - self.status.height()) // 2)
        desc_h = self.description.heightForWidth(info_w)
        self.description.setGeometry(info_x, info_top + name_h + 5, info_w, max(desc_h, 18))
        self.soil.setGeometry(info_x, info_top + name_h + 5 + max(desc_h, 18) + 3, info_w, SOIL_LINE)
        narrow_open = narrow and self.drawer_open   # the open drawer covers the info block
        for widget in (self.name, self.description, self.soil):
            widget.setVisible(not narrow_open)
        story_y = info_top + name_h + 5 + max(desc_h, 18) + 3 + SOIL_LINE + (9 if narrow else 14)
        self.story.place(info_x + info_w, story_y, info_w, narrow)
        self.story.setVisible(sim and self.story.message is not None and not narrow_open)

        card = self.help_card
        card.setFixedWidth(min(400, w - 2 * margin))
        card.adjustSize()
        card.move((w - card.width()) // 2, max((h - card.height()) // 2, 0))
        self.raise_all()
