"""The menu floating over the 3D view, ported from the web page's HTML/CSS.

    FLOWER GARDEN        [Random] [Refresh] [Growth: On] [1×] [Labels: Off] [Mode: Follow cursor]
                                                              (status)  Lily
                                     A star-shaped bloom with long, curling petals.
                                                         Grows best in woodland soil
                                     ( Type to search flowers...                  )
                                     | Lily                                       |
                                     | Lisianthus                                 |

                  Growth  ──●───┬────┬──────┬──────────  3.2 / 7.8 s   (ui/growth_bar.py, bottom middle)

  Soil: moist · 18 °C · Happy          (ui/conditions_panel.py, bottom left; above the growth
  Water        ───[████]──●──   50 %    slider, on the left, when they don't fit side by side)
  Temperature  ──[█████]●────   18 °C

Positions follow the page's CSS (absolute offsets from the top-right corner,
with a compact layout for windows 600 px wide or less). When the buttons
don't fit beside the title they wrap onto more rows, and the rest moves down. Every widget is a
child of the window, placed over the 3D view; labels let clicks through to
the flowers like the page's `pointer-events: none`.
"""
from qtpy.QtCore import QEvent, QObject, QSize, Qt, QTimer, Signal
from qtpy.QtGui import QColor, QFont, QPalette
from qtpy.QtWidgets import (QAbstractItemView, QGraphicsDropShadowEffect, QLabel, QLineEdit, QListWidget,
                            QListWidgetItem, QPushButton, QWidget)

import catalog
from ui.conditions_panel import WIDTH as PANEL_W, ConditionsPanel
from ui.growth_bar import GrowthBar
from ui.loader import Loader

PINK = "#f3b4c3"
NARROW = 600  # px: the page's @media (max-width: 600px)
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


class WeatherList(QObject):
    """The Weather button's list: every kind of weather (geometry/weather.py KINDS), the one now
    ticked. A click on one chooses it; Up/Down and Enter too; Escape, or a click elsewhere, closes it."""

    chosen = Signal(str)   # the kind

    def __init__(self, parent, kinds, titles, name="Weather", width=150):
        super().__init__(parent)
        self.kinds, self.titles = list(kinds), titles
        self.list = QListWidget(parent)
        self.list.setStyleSheet(LIST_CSS)
        self.list.setFocusPolicy(Qt.StrongFocus)
        self.list.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        self.list.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        self.list.setMouseTracking(True)
        self.list.setAccessibleName(name)
        _shadow(self.list, 35, 12, 140)
        for kind in self.kinds:
            item = QListWidgetItem(titles[kind])
            item.setSizeHint(QSize(0, ROW_HEIGHT - 4))
            self.list.addItem(item)
        self.list.setFixedSize(width, sum(self.list.sizeHintForRow(i) for i in range(self.list.count())) + 12)
        self.list.itemClicked.connect(lambda item: self._choose(self.list.row(item)))
        self.list.installEventFilter(self)
        self.list.hide()
        self.current = self.kinds[0]

    def set_current(self, kind):
        self.current = kind
        for i, k in enumerate(self.kinds):
            self.list.item(i).setText(("\u2713  " if k == kind else "     ") + self.titles[k])

    def open_below(self, button):
        g = button.geometry()
        self.list.move(g.right() - self.list.width() + 1, g.bottom() + 8)
        self.list.setCurrentRow(self.kinds.index(self.current))
        self.list.show()
        self.list.raise_()
        self.list.setFocus(Qt.PopupFocusReason)

    def close(self):
        self.list.hide()

    @property
    def is_open(self):
        return self.list.isVisible()

    def _choose(self, row):
        if 0 <= row < len(self.kinds):
            self.close()
            self.chosen.emit(self.kinds[row])

    def eventFilter(self, obj, event):
        kind = event.type()
        if kind == QEvent.KeyPress:
            if event.key() in (Qt.Key_Return, Qt.Key_Enter, Qt.Key_Space):
                self._choose(self.list.currentRow())
                return True
            if event.key() == Qt.Key_Escape:
                self.close()
                return True
        elif kind == QEvent.FocusOut:   # a click elsewhere (after any click on an item has landed)
            QTimer.singleShot(150, self.close)
        return False


class LightList(QObject):
    """The Light button's list (geometry/lighting.py): the brightness (one of Soft, Normal, Bright,
    ticked) and the lights, each ticked on or off on its own. It stays open while you tick: a click
    on a row (or Space / Enter on it) changes it; Escape, or a click elsewhere, closes it."""

    changed = Signal(object, object)   # the brightness level, the lights ticked on (a tuple)

    def __init__(self, parent):
        super().__init__(parent)
        from geometry import lighting
        self.lighting = lighting
        self.rows = ([("head", "Brightness")] + [("level", k) for k in lighting.LEVELS]
                     + [("head", "Lights")] + [("light", k) for k in lighting.LIGHTS])
        self.level, self.on = lighting.DEFAULT_LEVEL, set(lighting.DEFAULT_ON)
        self.list = QListWidget(parent)
        self.list.setStyleSheet(LIST_CSS)
        self.list.setFocusPolicy(Qt.StrongFocus)
        self.list.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        self.list.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        self.list.setMouseTracking(True)
        self.list.setAccessibleName("Light")
        _shadow(self.list, 35, 12, 140)
        for what, key in self.rows:
            item = QListWidgetItem(key if what == "head" else "")
            item.setSizeHint(QSize(0, ROW_HEIGHT - (10 if what == "head" else 4)))
            if what == "head":   # a small gray heading, not a choice
                item.setFlags(Qt.NoItemFlags)
                font = item.font()
                font.setPointSizeF(max(6.0, font.pointSizeF() - 1.5))
                item.setFont(font)
            self.list.addItem(item)
        self.list.setFixedSize(176, sum(self.list.sizeHintForRow(i) for i in range(self.list.count())) + 12)
        self.list.itemClicked.connect(lambda item: self._toggle(self.list.row(item)))
        self.list.installEventFilter(self)
        self.list.hide()
        self._show()

    def set_state(self, level, on):
        self.level, self.on = level, set(on)
        self._show()

    def _show(self):
        for i, (what, key) in enumerate(self.rows):
            item = self.list.item(i)
            if what == "level":
                item.setText(("\u2713  " if key == self.level else "     ") + self.lighting.LEVEL_TITLES[key])
            elif what == "light":
                item.setText(("\u2611  " if key in self.on else "\u2610  ") + self.lighting.TITLES[key])
                item.setData(Qt.AccessibleTextRole, self.lighting.TITLES[key] + (", on" if key in self.on else ", off"))

    def open_below(self, button):
        g = button.geometry()
        self.list.move(g.right() - self.list.width() + 1, g.bottom() + 8)
        self.list.setCurrentRow(1 + self.lighting.LEVELS.index(self.level))
        self.list.show()
        self.list.raise_()
        self.list.setFocus(Qt.PopupFocusReason)

    def close(self):
        self.list.hide()

    @property
    def is_open(self):
        return self.list.isVisible()

    def _toggle(self, row):
        if not 0 <= row < len(self.rows):
            return
        what, key = self.rows[row]
        if what == "level":
            self.level = key
        elif what == "light":
            self.on ^= {key}
        else:
            return
        self._show()
        self.changed.emit(self.level, tuple(k for k in self.lighting.LIGHTS if k in self.on))

    def eventFilter(self, obj, event):
        kind = event.type()
        if kind == QEvent.KeyPress:
            if event.key() in (Qt.Key_Return, Qt.Key_Enter, Qt.Key_Space):
                self._toggle(self.list.currentRow())
                return True
            if event.key() in (Qt.Key_Escape, Qt.Key_I):
                self.close()
                return True
        elif kind == QEvent.FocusOut:   # a click elsewhere (after any click on an item has landed)
            QTimer.singleShot(150, lambda: None if self.list.hasFocus() else self.close())
        return False


class Menu(QObject):
    """All the menu widgets, placed over `parent` (the window's central widget)."""

    random_clicked = Signal()
    refresh_clicked = Signal()
    mode_clicked = Signal()
    labels_clicked = Signal()
    growth_clicked = Signal()
    speed_clicked = Signal()
    weather_chosen = Signal(str)   # a kind of weather, from the Weather list
    soil_chosen = Signal(str)      # a kind of soil, or "best", from the Soil list
    time_chosen = Signal(str)      # dawn, day, dusk or night, from the Time list (geometry/lighting.py TIMES)
    sim_clicked = Signal()          # the Flower Sim / Flower Garden button (ui/window.py toggle_play)
    lights_changed = Signal(object, object)   # the Light list: brightness level, lights on (geometry/lighting.py)

    def __init__(self, parent):
        super().__init__(parent)
        self.parent = parent
        self.title = _passive_label(parent, "color: white; font-size: 12px; font-weight: bold;")
        font = self.title.font()
        font.setLetterSpacing(QFont.PercentageSpacing, 122)
        self.title.setFont(font)
        self.title.setText("FLOWER GARDEN")
        _shadow(self.title, 10, 2)

        self.sim_button = self._button("Flower Sim", "Flower Sim: keep a plant alive and growing with a few actions")
        self.sim_button.clicked.connect(self.sim_clicked)
        self.random_button = self._button("Random", "Choose a random flower")
        self.refresh_button = self._button("Refresh", "Generate another version of this flower")

        self.growth_button = self._button("Growth: On", "Show each new flower growing")
        self.speed_button = self._button("1×", "Grow twice as fast")
        self.labels_button = self._button("Labels: Off", "Show the names of the flower's parts")
        self.weather_button = self._button("Weather: Clear", "Choose the weather in the box")
        self.soil_button = self._button("Soil: Best", "Choose the soil the flowers grow in")
        self.time_button = self._button("Time: Day", "Choose the time of day (T: the next one)")
        self.light_button = self._button("Light: Normal", "Choose the lights in the box (I)")
        self.mode_button = self._button("Mode: Follow cursor", "Move the cursor to tilt the flower")
        self.random_button.clicked.connect(self.random_clicked)
        self.refresh_button.clicked.connect(self.refresh_clicked)
        self.growth_button.clicked.connect(self.growth_clicked)
        self.speed_button.clicked.connect(self.speed_clicked)
        self.labels_button.clicked.connect(self.labels_clicked)
        self.weather_button.clicked.connect(self._toggle_weather_list)
        self.soil_button.clicked.connect(self._toggle_soil_list)
        self.time_button.clicked.connect(self._toggle_time_list)
        self.light_button.clicked.connect(self.toggle_light_list)
        self.mode_button.clicked.connect(self.mode_clicked)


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
        self.growth_bar = GrowthBar(parent)
        self.conditions = ConditionsPanel(parent)
        from geometry.weather import KINDS, TITLES
        self.weather_list = WeatherList(parent, KINDS, TITLES)
        self.weather_list.chosen.connect(self.weather_chosen)
        self.soil_list = WeatherList(parent, SOIL_CHOICES, SOIL_TITLES, name="Soil", width=200)
        self.soil_list.chosen.connect(self.soil_chosen)
        self.soil_list.set_current("best")
        from geometry.lighting import TIMES, TIME_TITLES
        self.time_titles = TIME_TITLES
        self.time_list = WeatherList(parent, TIMES, TIME_TITLES, name="Time of day", width=130)
        self.time_list.chosen.connect(self.time_chosen)
        self.time_list.set_current("day")
        self.light_list = LightList(parent)
        self.light_list.changed.connect(self.lights_changed)
        from ui.sim_panel import HelpCard, SimPanel
        self.sim_panel = SimPanel(parent)   # Flower Sim (ui/sim_panel.py), shown in place of the Conditions panel
        self.sim_panel.hide()
        self.help_card = HelpCard(parent)   # How to play Flower Sim, in the middle
        self.sim_panel.help_clicked.connect(self.open_help)
        self.sim_panel.resized.connect(self.layout)
        self.play = "garden"
        self.buttons = [self.sim_button, self.random_button, self.refresh_button, self.growth_button, self.speed_button,
                        self.labels_button, self.weather_button, self.soil_button, self.time_button, self.light_button,
                        self.mode_button]
        self.widgets = [self.title, *self.buttons, self.status, self.name, self.description, self.soil, self.search.edit,
                        self.growth_bar, self.conditions, self.search.list, self.weather_list.list, self.soil_list.list,
                        self.time_list.list, self.light_list.list, self.sim_panel, *self.sim_panel.extras,
                        self.help_card]
        # Report pointer moves over the controls too (Qt only does for widgets
        # that ask), so Follow cursor keeps tracking over the menu like the page.
        for widget in (*self.buttons, self.search.edit, self.search.list, self.search.list.viewport(),
                       self.weather_list.list.viewport(), self.soil_list.list.viewport(), self.time_list.list.viewport(),
                       self.light_list.list.viewport()):
            widget.setMouseTracking(True)
        self._button_texts = {}  # unwrapped button labels
        self._narrow = None

    def _button(self, text, tip):
        button = QPushButton(text, self.parent)
        button.setToolTip(tip)
        button.setAccessibleName(tip)
        button.setCursor(Qt.PointingHandCursor)
        button.setFocusPolicy(Qt.TabFocus)  # keyboard focus ring only, like :focus-visible
        return button

    # -- content -------------------------------------------------------------------

    def set_flower(self, flower, soil=None):
        """Its name, description and soil line (soil: the Soil list's kind it is in now, if not its best)."""
        self.name.setText(flower.title)
        self.description.setText(flower.description)
        self.soil.setText(soil_line(flower.type, soil))
        self.layout()

    def set_soil(self, choice):
        """The Soil button: "best" (each flower in its own) or the kind every flower is in."""
        title = "Best" if choice == "best" else SOIL_TITLES[choice]
        label = "Soil: " + title
        self._button_texts[self.soil_button] = label
        self.soil_button.setText(label)
        self.soil_button.setToolTip("Choose the soil the flowers grow in")
        self.soil_button.setAccessibleName(f"Soil. Currently {SOIL_TITLES[choice].lower()}")
        self.soil_list.set_current(choice)
        self.layout()

    def _toggle_soil_list(self):
        if self.soil_list.is_open:
            self.soil_list.close()
        else:
            self.close_lists()
            self.soil_list.open_below(self.soil_button)

    def set_time(self, time):
        """The Time button: the time of day now (geometry/lighting.py TIMES)."""
        title = self.time_titles[time]
        label = "Time: " + title
        self._button_texts[self.time_button] = label
        self.time_button.setText(label)
        self.time_button.setAccessibleName(f"Time of day. Currently {title.lower()}")
        self.time_list.set_current(time)
        self.layout()

    def _toggle_time_list(self):
        if self.time_list.is_open:
            self.time_list.close()
        else:
            self.close_lists()
            self.time_list.open_below(self.time_button)

    def close_lists(self):
        for picker in (self.weather_list, self.soil_list, self.time_list, self.light_list):
            picker.close()

    def set_mode(self, label, description):
        self._button_texts[self.mode_button] = label
        self.mode_button.setText(label)
        self.mode_button.setToolTip(description)
        self.mode_button.setAccessibleName("Change interaction mode. Current mode: " + label.replace("Mode: ", ""))
        self.layout()

    def set_labels(self, on):
        label = "Labels: On" if on else "Labels: Off"
        self._button_texts[self.labels_button] = label
        self.labels_button.setText(label)
        self.labels_button.setToolTip("Hide the names of the flower's parts" if on
                                      else "Show the names of the flower's parts")
        self.labels_button.setAccessibleName("Part labels. Currently " + ("on" if on else "off"))
        self.layout()

    def set_weather(self, kind, title):
        """The Weather button: the weather now; a click opens the list of them all (WeatherList)."""
        label = "Weather: " + title
        self._button_texts[self.weather_button] = label
        self.weather_button.setText(label)
        self.weather_button.setToolTip("Choose the weather in the box (W: the next one)")
        self.weather_button.setAccessibleName(f"Weather. Currently {title.lower()}")
        self.weather_list.set_current(kind)
        self.layout()

    def set_play(self, play):
        """The Garden ("garden") or Flower Sim ("sim"): the title, the button that switches, and what shows.
        Flower Sim hides what would set the plant or its weather (the sim does): Random, Refresh, Growth,
        the growth speed, Weather, the search, the growth slider and the Conditions panel."""
        self.play = play
        sim = play == "sim"
        self.title.setText("FLOWER SIM" if sim else "FLOWER GARDEN")
        label = "Flower Garden" if sim else "Flower Sim"
        self._button_texts[self.sim_button] = label
        self.sim_button.setText(label)
        self.sim_button.setToolTip("Back to the Flower Garden" if sim
                                   else "Flower Sim: keep a plant alive and growing with a few actions")
        self.sim_button.setAccessibleName(self.sim_button.toolTip())
        for widget in (self.random_button, self.refresh_button, self.growth_button, self.speed_button,
                       self.weather_button, self.soil_button, self.search.edit, self.growth_bar, self.conditions):
            widget.setVisible(not sim)
        if sim:
            self.search.close()
            self.weather_list.close()
            self.soil_list.close()
        self.sim_panel.setVisible(sim)
        if not sim:
            self.help_card.hide()
        self.layout()

    def open_help(self):
        """The How to play card (ui/sim_panel.py HelpCard)."""
        self.layout()
        self.help_card.open_card()

    def set_lights(self, level, on):
        """The Light button and its list: the lights now (geometry/lighting.py)."""
        from geometry.lighting import summary
        self.light_list.set_state(level, on)
        self.set_light(summary(on, level))

    def toggle_light_list(self):
        if self.light_list.is_open:
            self.light_list.close()
        else:
            self.close_lists()
            self.light_list.open_below(self.light_button)

    def set_light(self, title):
        """The Light button's text: the lights now (geometry/lighting.py summary)."""
        label = "Light: " + title
        self._button_texts[self.light_button] = label
        self.light_button.setText(label)
        self.light_button.setAccessibleName(f"Light. Currently {title.lower()}")

    def _toggle_weather_list(self):
        if self.weather_list.is_open:
            self.weather_list.close()
        else:
            self.close_lists()
            self.weather_list.open_below(self.weather_button)

    def set_growth(self, on):
        label = "Growth: On" if on else "Growth: Off"
        self._button_texts[self.growth_button] = label
        self.growth_button.setText(label)
        self.growth_button.setToolTip("Show new flowers whole, blown in by the wind" if on
                                      else "Show each new flower growing")
        self.growth_button.setAccessibleName("Growth. Currently " + ("on" if on else "off"))
        self.layout()

    def set_speed(self, speed, growth_on=True):
        """The speed button (1× / 2×): how fast plants grow; greyed out while Growth is off
        (nothing grows but the roots, which keep the speed chosen)."""
        label = f"{speed:g}×"
        self._button_texts[self.speed_button] = label
        self.speed_button.setText(label)
        self.speed_button.setEnabled(growth_on)
        self.speed_button.setCursor(Qt.PointingHandCursor if growth_on else Qt.ArrowCursor)
        self.speed_button.setToolTip(("Grow at the normal speed" if speed > 1 else "Grow twice as fast") if growth_on
                                     else "Growth speed (turn Growth on to change it)")
        self.speed_button.setAccessibleName(f"Growth speed. Currently {speed:g} times")
        self.layout()

    def avoid_rects(self, pad=4):
        """Where the menu is (logical px, x0, y0, x1, y1): the part labels keep clear of it."""
        rects = []
        for widget in (*self.buttons, self.status, self.name, self.description, self.soil, self.search.edit,
                       self.conditions, self.weather_list.list, self.soil_list.list, self.time_list.list, self.light_list.list,
                       self.sim_panel, *self.sim_panel.extras,
                       self.help_card):
            if widget.isVisible():
                g = widget.geometry()
                rects.append((g.x() - pad, g.y() - pad, g.x() + g.width() + pad, g.y() + g.height() + pad))
        return rects

    def set_locked(self, locked):
        """While a new scene is being made: search, Random and Refresh are disabled."""
        if locked and any(w.hasFocus() for w in (self.search.edit, self.random_button, self.refresh_button)):
            self.parent.setFocus()  # not on to the next control, where Space would press it
        for button in (self.random_button, self.refresh_button):
            button.setEnabled(not locked)
            button.setCursor(Qt.WaitCursor if locked else Qt.PointingHandCursor)
        self.search.set_enabled(not locked)

    def raise_all(self):
        for widget in self.widgets:
            widget.raise_()
        if self.search.list.isVisible():
            self.search.list.raise_()

    # -- layout (the page's CSS) -----------------------------------------------------

    def _layout_header(self, w, margin, top, gap, narrow):
        """Title left, buttons right; the buttons wrap onto more rows when
        they don't fit beside the title (the page's flex-wrap, justify-content
        flex-end): each row takes the next buttons that fit, right-aligned, at
        their natural width (a button wider than a whole row gets the row and
        its text wraps). In a narrow window the title takes two lines. The
        title and the first row are centered on each other. Returns how much
        taller than one row the header is (the menu below moves down by that)."""
        pad_x, pad_y = (8, 7) if narrow else (12, 8)
        buttons = [b for b in self.buttons if not b.isHidden()]
        texts = [self._button_texts.get(b, b.text()) for b in buttons]
        for b, text in zip(buttons, texts):
            self._button_texts[b] = text
            b.ensurePolished()
        fm_title = self.title.fontMetrics()
        title_text = self.title.text() or "FLOWER GARDEN"
        bfm = [b.fontMetrics() for b in buttons]
        t_w = (max(fm_title.horizontalAdvance(word) for word in title_text.split()) if narrow
               else fm_title.horizontalAdvance(title_text)) + 4
        self.title.setWordWrap(narrow)
        title_h = self.title.heightForWidth(t_w) if narrow else self.title.sizeHint().height()
        actions_w = max(w - 2 * margin - t_w - gap, 1)

        widths, heights = [], []
        for b, fm, text in zip(buttons, bfm, texts):
            bw = min(fm.horizontalAdvance(text) + 2 * pad_x + 4, actions_w)
            lines = _wrap(fm, text, bw - 2 * pad_x - 4)
            b.setText("\n".join(lines))
            widths.append(bw)
            heights.append(len(lines) * fm.lineSpacing() + 2 * pad_y + 2)

        rows, row, used = [], [], 0
        for i, bw in enumerate(widths):
            if row and used + gap + bw > actions_w:
                rows.append(row)
                row, used = [], 0
            used = bw if not row else used + gap + bw
            row.append(i)
        rows.append(row)

        row_hs = [max(heights[i] for i in r) for r in rows]
        row_hs[0] = max(row_hs[0], title_h)
        y = top
        for r, rh in zip(rows, row_hs):
            x = w - margin
            for i in reversed(r):
                x -= widths[i]
                buttons[i].setGeometry(int(x), y + (rh - heights[i]) // 2, int(widths[i]), heights[i])
                x -= gap
            y += rh + gap
        self.title.setGeometry(margin, top + (row_hs[0] - title_h) // 2, int(t_w), title_h)
        return sum(row_hs[1:]) + gap * (len(rows) - 1)
    def layout(self):
        w, h = self.parent.width(), self.parent.height()
        narrow = w <= NARROW
        if narrow != self._narrow:
            self._narrow = narrow
            for button in self.buttons:
                button.setStyleSheet(_button_css(narrow))
        margin = 16 if narrow else 28
        top = 16 if narrow else 22
        gap = 5 if narrow else 8

        extra = self._layout_header(w, margin, top, gap, narrow)  # more rows of buttons push the rest down

        # Flower name and description: right-aligned block.
        info_w = (w - 32) if narrow else min(360, w - 56)
        info_x = w - margin - info_w
        info_top = (66 if narrow else 76) + extra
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

        # Search field and suggestion list.
        chooser_top = (158 if narrow else 178) + SOIL_LINE + extra
        edit_h = self.search.edit.sizeHint().height()
        self.search.edit.setGeometry(info_x, chooser_top, info_w, edit_h)
        self.search.list.setGeometry(info_x, chooser_top + edit_h + 8, info_w, self.search.list.height())

        # The growth slider: bottom middle.
        bar_w = min(640, w - 2 * margin)
        bar_y = h - self.growth_bar.height() - (14 if narrow else 20)
        self.growth_bar.setGeometry((w - bar_w) // 2, bar_y, bar_w, self.growth_bar.height())
        # The conditions: bottom left, or above the growth slider when they don't fit side by side.
        panel = self.conditions
        panel.setFixedWidth(min(PANEL_W, w - 2 * margin))
        beside = margin + panel.width() + 12 <= (w - bar_w) // 2
        panel.move(margin, h - panel.height() - (14 if narrow else 20) if beside else bar_y - panel.height() - 8)
        # Flower Sim (ui/sim_panel.py): the dock along the bottom (no growth slider then), its mode bar top left
        self.sim_panel.place(w, h, margin, info_top, info_x - margin - 16, narrow)
        card = self.help_card
        card.setFixedWidth(min(400, w - 2 * margin))
        card.adjustSize()
        card.move((w - card.width()) // 2, max((h - card.height()) // 2, 0))
        if self.weather_list.is_open:   # it stays under its button
            g = self.weather_button.geometry()
            self.weather_list.list.move(g.right() - self.weather_list.list.width() + 1, g.bottom() + 8)
        for picker, button in ((self.soil_list, self.soil_button), (self.time_list, self.time_button)):
            if picker.is_open:   # it stays under its button
                g = button.geometry()
                picker.list.move(g.right() - picker.list.width() + 1, g.bottom() + 8)
        if self.light_list.is_open:
            g = self.light_button.geometry()
            self.light_list.list.move(g.right() - self.light_list.list.width() + 1, g.bottom() + 8)

        self.raise_all()
