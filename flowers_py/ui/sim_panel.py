"""The Flower Sim dock: a strip along the bottom in Flower Sim (the plant keeps the rest of the screen).

    [Rescue ▾] Seed 48213                                         (the mode bar: top left; ▾ opens the mode list)
    Bring the plant back to stable ...                            (the goal)

                    Hint: Cover now: the rain ...                 (floats above the dock)
    ┌──────────────────────────────────────────────────────────────────────────────────┐
    │ Stable      1:23 / 3:00 │ 💧 55 %  🌡️ 17 °C  🌱 48  Rain → Sunny 12 s  too wet │ [Pause] [1×]     │
    │ Health ███████░░░    62 │   (💧3) (☂️2) (🔥2) (🌱1) (🍂42s) (🎋✓)               │ [Reset] [Replay] │
    │ Roots  █████████░    81 │   +1 Water in 23 s                                    │ [Autoplay][Hints]│
    │ Growth ████░░  Leaves 41│                                                       │ [?] [New seed]   │
    └──────────────────────────────────────────────────────────────────────────────────┘

Hovering Water, Temperature or Food shows its bar with the green band (what suits
this flower). Each round button is an action: its charges, its time left while on,
a tick once staked; hovering names it and says what it does; the suggested one
glows gold. When a run ends the middle shows the result (Again, Replay, New seed).
In a narrow window the dock stacks into rows and the mode bar sits just above it.

SimPanel is the dock; it owns the mode bar, the mode list, the hint and the
reading pop-up, which float on the window (place() puts them all, and the menu
in ui/menu.py calls it). It shows a geometry/sim.py Sim (show_sim), and says
what the player asks for by its signals; the window (ui/window.py) runs the sim.
Every text is set only when it changes, so a frame with nothing new costs next
to nothing. HelpCard is the How to play card (shown the first time, and by ?).
The action buttons stay enabled even with no charges left (clicking does
nothing), so their tooltips always show.
"""
from qtpy.QtCore import QRectF, Qt, Signal
from qtpy.QtGui import QColor, QPainter
from qtpy.QtWidgets import QFrame, QGridLayout, QHBoxLayout, QLabel, QPushButton, QVBoxLayout, QWidget

from geometry import sim as S
from geometry.conditions import TEMP_MAX, TEMP_MIN, WORDS

WIDTH = 1180        # the dock's widest (it is centred in wider windows)
COMPACT_BELOW = 900  # a dock narrower than this stacks into rows
PINK = "#f3b4c3"
GREEN = "#9fd89f"
GOLD = "#ffe08a"
EMOJI = "'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji'"
STATE_COLORS = {"thriving": GREEN, "stable": GREEN, "recovering": "#a9d8e8", "stressed": PINK,
                "dormant": "#b7c3d6", "wilting": "#f0b37a", "dead": "#c98a8a"}
CSS = f"""
QFrame#simPanel, QFrame#simBar, QFrame#simList, QFrame#simPop {{ background: rgba(0,0,0,0.6);
    border: 1px solid rgba(255,255,255,0.18); border-radius: 14px; }}
QFrame#simPop, QFrame#simList {{ background: rgba(0,0,0,0.82); border-radius: 10px; }}
QFrame#simCard {{ background: rgba(14,14,18,0.97); border: 1px solid rgba(255,255,255,0.22); border-radius: 10px; }}
QLabel {{ color: #f5f5f5; font-size: 13px; background: transparent; }}
QLabel#dim {{ color: rgba(255,255,255,0.62); }}
QLabel#small {{ color: rgba(255,255,255,0.62); font-size: 12px; }}
QLabel#state {{ font-size: 19px; font-weight: 600; }}
QLabel#result {{ font-size: 21px; font-weight: 600; }}
QLabel#reading {{ padding: 3px 7px; border-radius: 8px; }}
QLabel#reading:hover {{ background: rgba(255,255,255,0.12); }}
QPushButton {{ padding: 6px 10px; border: 1px solid rgba(255,255,255,0.3); border-radius: 10px;
               background: rgba(255,255,255,0.04); color: white; font-size: 13px; }}
QPushButton:hover {{ background: rgba(255,255,255,0.14); }}
QPushButton:focus {{ border: 1px solid {PINK}; }}
QPushButton:checked {{ background: rgba(243,180,195,0.28); border-color: {PINK}; }}
QPushButton#round {{ padding: 0; border-radius: 29px; }}
QPushButton#choice {{ text-align: left; padding: 7px 10px; border: none; border-radius: 8px; background: transparent; }}
QPushButton#choice:hover {{ background: rgba(255,255,255,0.1); }}
QPushButton#choice:checked {{ background: rgba(243,180,195,0.2); }}
QPushButton[empty="true"] {{ color: rgba(255,255,255,0.45); border-color: rgba(255,255,255,0.14); }}
QPushButton[on="true"] {{ border-color: {GREEN}; background: rgba(159,216,159,0.16); }}
QPushButton[hint="true"] {{ border: 2px solid {GOLD}; background: rgba(255,224,138,0.24); }}
QLabel#hint {{ color: #fff3c4; background: rgba(30,26,14,0.86); border: 1px solid rgba(255,224,138,0.5);
               border-radius: 10px; padding: 7px 11px; }}
"""


def _clock(seconds):
    seconds = max(0, int(seconds))
    return f"{seconds // 60}:{seconds % 60:02d}"


def _label(text="", name=None):
    label = QLabel(text)
    if name:
        label.setObjectName(name)
    return label


class Bar(QWidget):
    """A thin bar: how full (0..1), its color, and a green band (what suits the flower) if given."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setFixedHeight(14)
        self.setMinimumWidth(80)
        self._shown = None

    def set(self, value, color, band=None, knob=False):
        shown = (round(value * 200), color, band and (round(band[0] * 200), round(band[1] * 200)), knob)
        if shown != self._shown:
            self._shown = shown
            self.value, self.color, self.band, self.knob = value, color, band, knob
            self.update()

    def paintEvent(self, event):
        if self._shown is None:
            return
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w, h = self.width(), self.height()
        track = QRectF(1, h / 2 - 3.5, w - 2, 7)
        p.setPen(Qt.NoPen)
        p.setBrush(QColor(255, 255, 255, 40))
        p.drawRoundedRect(track, 3.5, 3.5)
        x = 1 + (w - 2) * min(max(self.value, 0.0), 1.0)
        if self.band:
            a, b = (1 + (w - 2) * min(max(v, 0.0), 1.0) for v in self.band)
            p.setBrush(QColor(120, 205, 130, 150))
            p.drawRoundedRect(QRectF(a, h / 2 - 3.5, max(b - a, 2), 7), 3.5, 3.5)
        if self.knob:
            p.setBrush(QColor(self.color))
            p.drawEllipse(QRectF(x - 6, h / 2 - 6, 12, 12))
        else:
            p.setBrush(QColor(self.color))
            p.drawRoundedRect(QRectF(1, h / 2 - 3.5, max(x - 1, 0), 7), 3.5, 3.5)
        p.end()


class RoundButton(QPushButton):
    """An action: its icon over what's left (charges, time on, a tick). Hovering or focusing it shows
    its card (SimPanel.card: what it does and its state now) in place of a tooltip."""

    def __init__(self, panel, name, icon):
        super().__init__()
        self.setObjectName("round")
        self.setFixedSize(58, 58)
        self.setCursor(Qt.PointingHandCursor)
        self.panel, self.name = panel, name
        box = QVBoxLayout(self)
        box.setContentsMargins(0, 6, 0, 5)
        box.setSpacing(0)
        self.icon = QLabel(icon)
        self.icon.setStyleSheet(f"font-family: {EMOJI}; font-size: 19px;")
        self.count = QLabel()
        self.count.setStyleSheet("font-size: 12px;")
        for label in (self.icon, self.count):
            label.setAlignment(Qt.AlignCenter)
            label.setAttribute(Qt.WA_TransparentForMouseEvents)
            box.addWidget(label)

    def enterEvent(self, event):
        self.panel.show_card(self)
        super().enterEvent(event)

    def leaveEvent(self, event):
        if not self.hasFocus():
            self.panel.hide_card(self)
        super().leaveEvent(event)

    def focusInEvent(self, event):
        self.panel.show_card(self)
        super().focusInEvent(event)

    def focusOutEvent(self, event):
        self.panel.hide_card(self)
        super().focusOutEvent(event)

    def set_count(self, text, dim):
        if self.count.text() != text:
            self.count.setText(text)
        css = f"font-size: 12px; color: {'rgba(255,255,255,0.45)' if dim else '#ffffff'};"
        if self.count.styleSheet() != css:
            self.count.setStyleSheet(css)


class Reading(QLabel):
    """Water, Temperature or Food: a small number; hovering shows its bar (SimPanel.pop)."""

    def __init__(self, panel, key):
        super().__init__()
        self.setObjectName("reading")
        self.panel, self.key = panel, key
        self.data = None    # (title, value 0..1, band) for the pop-up

    def enterEvent(self, event):
        self.panel.show_pop(self)
        super().enterEvent(event)

    def leaveEvent(self, event):
        self.panel.hide_pop(self)
        super().leaveEvent(event)


def _action_state(sim, name):
    """An action's state now, for its card: (words, colour)."""
    left, full = sim.charges[name], sim.max_charges[name]
    refill = f" · +1 in {sim.refill_in[name]:.0f} s" if not sim.unlimited and left < full else ""
    on = sim.active.get(name, 0.0)
    if sim.replaying:
        return "Replaying your run: actions are off", "rgba(255,255,255,0.62)"
    if name == "stake" and sim.staked:
        return "Staked for the rest of the run", GREEN
    if sim.result is not None:
        return "The run is over", "rgba(255,255,255,0.62)"
    if on > 0.0:
        return f"On: {on:.0f} s left" + (" · unlimited" if sim.unlimited else f" · {left} left"), GREEN
    if sim.unlimited:
        return "Unlimited in Sandbox", "#f5f5f5"
    if left > 0:
        return f"{left} left{refill}", "#f5f5f5"
    return f"None left{refill}", PINK


class SimPanel(QFrame):
    mode_chosen = Signal(str)
    new_seed = Signal()
    action = Signal(str)
    pause_clicked = Signal()
    speed_clicked = Signal()
    reset_clicked = Signal()
    replay_clicked = Signal()
    hints_clicked = Signal()
    autoplay_clicked = Signal()
    help_clicked = Signal()
    resized = Signal()        # its height changed (the menu places it again)
    reserve_changed = Signal(float)   # how much of the window's height the dock takes (the view fits above it)

    def __init__(self, parent):
        super().__init__(parent)
        self.setObjectName("simPanel")
        self.setStyleSheet(CSS)
        self.setAccessibleName("Flower Sim")
        self._texts = {}
        self.compact = None

        # -- the dock's top row: the mode (its list opens upward), the seed, the goal
        self.mode_bar = QWidget()
        bar = QHBoxLayout(self.mode_bar)
        bar.setContentsMargins(0, 0, 0, 6)
        bar.setSpacing(10)
        self.mode_button = self._button("Rescue ▾", "Choose the mode", self.toggle_modes)
        self.seed = _label(name="dim")
        self.seed.setTextInteractionFlags(Qt.TextSelectableByMouse)
        self.goal = _label(name="small")
        self.goal.setWordWrap(True)
        bar.addWidget(self.mode_button)
        bar.addWidget(self.seed)
        bar.addWidget(self.goal, 1)
        self.mode_line = QFrame()   # a hairline under the top row
        self.mode_line.setFixedHeight(1)
        self.mode_line.setStyleSheet("background: rgba(255,255,255,0.12); border: none;")

        # -- floating on the window: the mode list, the hint, the reading pop-up, the action card

        self.mode_list = QFrame(parent)
        self.mode_list.setObjectName("simList")
        self.mode_list.setStyleSheet(CSS)
        self.mode_list.setAccessibleName("Mode")
        box = QVBoxLayout(self.mode_list)
        box.setContentsMargins(6, 6, 6, 6)
        box.setSpacing(2)
        self.mode_buttons = {}
        for mode in S.MODE_ORDER:
            b = self._button(f"{S.MODES[mode]['title']}\n{S.MODE_BLURBS[mode]}", S.goal_text(mode),
                             lambda _=False, m=mode: self._choose(m))
            b.setObjectName("choice")
            b.setCheckable(True)
            b.setAccessibleName(S.MODES[mode]["title"])
            self.mode_buttons[mode] = b
            box.addWidget(b)
        self.mode_list.setFixedWidth(260)
        self.mode_list.adjustSize()
        self.mode_list.hide()

        self.hint = QLabel(parent)
        self.hint.setObjectName("hint")
        self.hint.setStyleSheet(CSS)
        self.hint.setWordWrap(True)
        self.hint.setAlignment(Qt.AlignCenter)
        self.hint.hide()

        self.pop = QFrame(parent)
        self.pop.setObjectName("simPop")
        self.pop.setStyleSheet(CSS)
        self.pop.setAttribute(Qt.WA_TransparentForMouseEvents)
        box = QVBoxLayout(self.pop)
        box.setContentsMargins(10, 8, 10, 10)
        box.setSpacing(7)
        self.pop_title = _label(name="small")
        self.pop_bar = Bar()
        box.addWidget(self.pop_title)
        box.addWidget(self.pop_bar)
        self.pop.setFixedWidth(200)
        self.pop.hide()
        self._pop_for = None
        self.card = QFrame(parent)   # an action's card: its name, what it does, its state now, suggested
        self.card.setObjectName("simCard")
        self.card.setStyleSheet(CSS)
        self.card.setAttribute(Qt.WA_TransparentForMouseEvents)
        box = QVBoxLayout(self.card)
        box.setContentsMargins(12, 9, 12, 10)
        box.setSpacing(4)
        self.card_title = _label()
        self.card_title.setStyleSheet("font-size: 14px; font-weight: 600;")
        self.card_body = _label()
        self.card_body.setWordWrap(True)
        self.card_state = _label()
        self.card_state.setWordWrap(True)
        self.card_hint = _label("Suggested now")
        self.card_hint.setStyleSheet(f"color: {GOLD}; font-weight: 600;")
        for label in (self.card_title, self.card_body, self.card_state, self.card_hint):
            box.addWidget(label)
        self.card.setFixedWidth(270)
        self.card.hide()
        self._card_for = None
        self._card_key = None
        self._card_state = {}   # each action's state line, colour and whether it's suggested (show_sim)
        self.extras = (self.mode_list, self.hint, self.pop, self.card)

        # -- the dock: left (state and bars), middle (readings, actions) or the result, right (controls)
        self.left = QWidget()
        box = QVBoxLayout(self.left)
        box.setContentsMargins(0, 0, 0, 0)
        box.setSpacing(4)
        row = QHBoxLayout()
        self.state = _label(name="state")
        self.timer = _label()
        self.timer.setAlignment(Qt.AlignRight | Qt.AlignVCenter)
        row.addWidget(self.state, 1)
        row.addWidget(self.timer)
        box.addLayout(row)
        grid = QGridLayout()
        grid.setHorizontalSpacing(8)
        grid.setVerticalSpacing(3)
        self.bars, self.values, self.bar_rows = {}, {}, {}
        for i, (key, title, tip) in enumerate((
                ("health", "Health", "The plant's health, 0 to 100. Stress lowers it; at ease it heals."),
                ("roots", "Roots", "Root health. Soggy soil rots the roots, very dry soil withers them. "
                                   "Poor roots heal slowly and let stress do more harm."),
                ("growth", "Growth", "Seed to full bloom. A weak or stressed plant grows slowly; "
                                     "a dormant or dead one not at all."))):
            label = _label(title, "small")
            label.setToolTip(tip)
            bar_ = Bar()
            bar_.setToolTip(tip)
            value = _label()
            value.setMinimumWidth(84)
            value.setAlignment(Qt.AlignRight | Qt.AlignVCenter)
            grid.addWidget(label, i, 0)
            grid.addWidget(bar_, i, 1)
            grid.addWidget(value, i, 2)
            self.bars[key], self.values[key], self.bar_rows[key] = bar_, value, (label, bar_, value)
        grid.setColumnStretch(1, 1)
        box.addLayout(grid)
        box.addStretch(1)
        box.insertStretch(0, 1)

        self.mid = QWidget()
        box = QVBoxLayout(self.mid)
        box.setContentsMargins(0, 0, 0, 0)
        box.setSpacing(6)
        row = QHBoxLayout()
        row.setSpacing(4)
        row.addStretch(1)
        self.readings = {}
        for key, tip in (("water", "The soil's moisture. Hover: what suits this flower."),
                         ("temp", "The temperature. Hover: what suits this flower."),
                         ("food", "The soil's nutrients. Hover: what suits this flower. Rain washes them out; "
                                  "the plant eats them as it grows.")):
            r = Reading(self, key)
            r.setAccessibleName(tip)
            self.readings[key] = r
            row.addWidget(r)
        self.weather = _label()
        self.symptoms = _label()
        row.addSpacing(6)
        row.addWidget(self.weather)
        row.addSpacing(6)
        row.addWidget(self.symptoms)
        row.addStretch(1)
        box.addLayout(row)
        row = QHBoxLayout()
        row.setSpacing(8)
        row.addStretch(1)
        self.action_buttons = {}
        for name in S.RESOURCES:
            b = RoundButton(self, name, S.RESOURCE_ICONS[name])
            b.setAccessibleName(S.RESOURCE_TITLES[name])
            b.setAccessibleDescription(S.TOOLTIPS[name])
            b.clicked.connect(lambda _=False, n=name: self.action.emit(n))
            self.action_buttons[name] = b
            row.addWidget(b)
        row.addStretch(1)
        box.addLayout(row)
        self.effects = _label(name="small")
        self.effects.setAlignment(Qt.AlignCenter)
        self.effects.setWordWrap(True)
        box.addWidget(self.effects)

        self.over = QWidget()
        box = QVBoxLayout(self.over)
        box.setContentsMargins(0, 0, 0, 0)
        box.setSpacing(5)
        self.result = _label(name="result")
        self.detail = _label(name="dim")
        self.next_run = _label(name="small")
        for label in (self.result, self.detail, self.next_run):
            label.setAlignment(Qt.AlignCenter)
            label.setWordWrap(True)
        row = QHBoxLayout()
        row.setSpacing(6)
        row.addStretch(1)
        self.again_button = self._button("Again", "Start this scenario again from the beginning", self.reset_clicked.emit)
        self.replay_again = self._button("Replay", "Watch this run again, with your actions", self.replay_clicked.emit)
        self.new_again = self._button("New seed", "Another scenario: a random mode, flower, start and forecast",
                                      self.new_seed.emit)
        self.new_again.setProperty("hint", True)
        for b in (self.again_button, self.replay_again, self.new_again):
            row.addWidget(b)
        row.addStretch(1)
        box.addWidget(self.result)
        box.addWidget(self.detail)
        box.addLayout(row)
        box.addWidget(self.next_run)
        self.over.hide()

        self.right = QWidget()
        self.controls = QGridLayout(self.right)
        self.controls.setContentsMargins(0, 0, 0, 0)
        self.controls.setSpacing(5)
        self.pause_button = self._button("Pause", "Pause or resume the simulation (Space)", self.pause_clicked.emit)
        self.speed_button = self._button("1×", "Simulation speed: 1×, 2× or 4×", self.speed_clicked.emit)
        self.reset_button = self._button("Reset", "Start this scenario again from the beginning", self.reset_clicked.emit)
        self.replay_button = self._button("Replay", "Watch this run again, with your actions", self.replay_clicked.emit)
        self.autoplay_button = self._button("Autoplay", "Autoplay: a careful player makes the moves, and starts a new "
                                            "run when one ends. Your own clicks still count (A)", self.autoplay_clicked.emit)
        self.autoplay_button.setCheckable(True)
        self.hints_button = self._button("Hints", "Hints: advice on which action to use and when, for new players. "
                                         "A win with hints on says so.", self.hints_clicked.emit)
        self.hints_button.setCheckable(True)
        self.help_button = self._button("?", "How to play", self.help_clicked.emit)
        self.help_button.setAccessibleName("How to play")
        self.new_button = self._button("New seed", "Another scenario: a random mode (Rescue, Growth or Survival; "
                                       "Sandbox stays Sandbox), flower, start and forecast", self.new_seed.emit)
        self.control_buttons = (self.pause_button, self.speed_button, self.reset_button, self.replay_button,
                                self.autoplay_button, self.hints_button, self.help_button, self.new_button)

        self.grid = QGridLayout(self)
        self.grid.setContentsMargins(14, 10, 14, 10)
        self.grid.setHorizontalSpacing(18)
        self.grid.setVerticalSpacing(8)
        self.set_compact(False)

    def _button(self, text, tip, slot):
        b = QPushButton(text)
        b.setCursor(Qt.PointingHandCursor)
        b.setToolTip(tip)
        b.setAccessibleName(text)
        b.clicked.connect(slot)
        return b

    # -- layout ------------------------------------------------------------------------
    def set_compact(self, compact):
        """Wide: left | middle | right in one row. Compact (narrow windows): rows, Health only, controls in two rows."""
        if compact == self.compact:
            return
        self.compact = compact
        for w in (self.mode_bar, self.mode_line, self.left, self.mid, self.over, self.right):
            self.grid.removeWidget(w)
        for b in self.control_buttons:
            self.controls.removeWidget(b)
        span = 1 if compact else 3
        self.grid.addWidget(self.mode_bar, 0, 0, 1, span)
        self.grid.addWidget(self.mode_line, 1, 0, 1, span)
        if compact:
            self.grid.addWidget(self.left, 2, 0)
            self.grid.addWidget(self.mid, 3, 0)
            self.grid.addWidget(self.over, 3, 0)
            self.grid.addWidget(self.right, 4, 0)
            self.grid.setColumnStretch(0, 1)
            self.grid.setColumnStretch(1, 0)
            for i, b in enumerate(self.control_buttons):
                self.controls.addWidget(b, i // 4, i % 4)
        else:
            self.grid.addWidget(self.left, 2, 0)
            self.grid.addWidget(self.mid, 2, 1)
            self.grid.addWidget(self.over, 2, 1)
            self.grid.addWidget(self.right, 2, 2)
            self.grid.setColumnStretch(0, 0)
            self.grid.setColumnStretch(1, 1)
            for i, b in enumerate(self.control_buttons):
                self.controls.addWidget(b, i // 2, i % 2)
        for w, wide in ((self.left, 250), (self.right, 190)):
            w.setMinimumWidth(0 if compact else wide)
            w.setMaximumWidth(16777215 if compact else wide)
        for key in ("roots", "growth"):
            for w in self.bar_rows[key]:
                w.setVisible(not compact)

    def place(self, w, h, margin, top, room, narrow):
        """Put the dock along the bottom (the mode, seed and goal are its top row) and the hint above it.
        top and room (where the menu's flower info is) are no longer used."""
        bottom = 14 if narrow else 20
        width = min(WIDTH, w - 2 * margin)
        self.set_compact(width < COMPACT_BELOW)
        self.setFixedWidth(width)
        height = self.heightForWidth(width) if self.hasHeightForWidth() else self.sizeHint().height()
        height = max(height, self.minimumSizeHint().height())
        self.setFixedHeight(height)
        y = max(h - height - bottom, 0)
        self.move((w - width) // 2, y)
        above = y - 10
        # the view fits above the dock: render/fit.py fit_above
        reserve = round(min((h - y + 8) / max(h, 1), 0.45), 3) if self.isVisibleTo(self.parentWidget()) else 0.0
        if reserve != getattr(self, 'reserve', None):
            self.reserve = reserve
            self.reserve_changed.emit(reserve)
        self._move_list()
        hint_w = min(600, w - 2 * margin)
        text_w = self.hint.fontMetrics().horizontalAdvance(self.hint.text()) + 30
        hint_w = min(hint_w, max(text_w, 160))
        self.hint.setFixedWidth(hint_w)
        self.hint.setFixedHeight(max(self.hint.heightForWidth(hint_w), 0))   # (-1 without a text)
        self.hint.move((w - hint_w) // 2, max(above - self.hint.height(), 0))
        if self._pop_for is not None:
            self._move_pop(self._pop_for)
        if self._card_for is not None:
            self._move_card(self._card_for)

    def setVisible(self, visible):
        super().setVisible(visible)
        if not visible:
            self._card_for = None
            for w in (self.mode_list, self.hint, self.pop, self.card):
                w.hide()

    def raise_(self):
        super().raise_()
        for w in self.extras:
            w.raise_()

    # -- the mode list and the reading pop-up -------------------------------------------
    def toggle_modes(self):
        self.mode_list.setVisible(not self.mode_list.isVisible())
        self._move_list()
        if self.mode_list.isVisible():
            self.mode_list.raise_()
            current = next((b for b in self.mode_buttons.values() if b.isChecked()), None)
            (current or self.mode_button).setFocus()

    def _move_list(self):
        """The mode list opens upward from the mode button (above the dock)."""
        parent = self.parentWidget()
        at = self.mode_button.mapTo(parent, self.mode_button.rect().topLeft())
        self.mode_list.move(min(at.x(), parent.width() - self.mode_list.width() - 4),
                            max(self.y() - 6 - self.mode_list.height(), 0))

    def _choose(self, mode):
        self.mode_list.hide()
        self.mode_chosen.emit(mode)

    def keyPressEvent(self, event):
        if event.key() == Qt.Key_Escape and self.mode_list.isVisible():
            self.mode_list.hide()
        else:
            super().keyPressEvent(event)

    def show_pop(self, reading):
        self._pop_for = reading
        self._fill_pop()
        self._move_pop(reading)
        self.pop.show()
        self.pop.raise_()

    def hide_pop(self, reading):
        if self._pop_for is reading:
            self._pop_for = None
            self.pop.hide()

    def _fill_pop(self):
        if self._pop_for is None or self._pop_for.data is None:
            return
        title, value, band = self._pop_for.data
        if self.pop_title.text() != title:
            self.pop_title.setText(title)
        self.pop_bar.set(value, "#ffffff", band, knob=True)

    def show_card(self, button):
        self._card_for = button
        self._card_key = None
        self._fill_card()
        self.card.show()
        self._move_card(button)
        self.card.raise_()

    def hide_card(self, button):
        if self._card_for is button:
            self._card_for = None
            self.card.hide()

    def _fill_card(self):
        """The card's words: the name, what it does (geometry/sim.py TOOLTIPS without the name), its state now."""
        if self._card_for is None:
            return
        name = self._card_for.name
        state, color, suggested = self._card_state.get(name, ("", "#f5f5f5", False))
        key = (name, state, color, suggested)
        if key == self._card_key:
            return
        self._card_key = key
        body = S.TOOLTIPS[name].split(": ", 1)[-1]
        self.card_title.setText(f"<span style=\"font-family:{EMOJI}\">{S.RESOURCE_ICONS[name]}</span>&nbsp; "
                                + S.RESOURCE_TITLES[name])
        self.card_body.setText(body[0].upper() + body[1:])
        self.card_state.setText(state)
        self.card_state.setStyleSheet(f"color: {color}; font-weight: 600;")
        self.card_state.setVisible(bool(state))
        self.card_hint.setVisible(suggested)
        self.card.adjustSize()
        self._move_card(self._card_for)

    def _move_card(self, button):
        """Above the button, kept inside the window."""
        parent = self.parentWidget()
        self.card.setFixedHeight(self.card.layout().totalHeightForWidth(self.card.width()))
        at = button.mapTo(parent, button.rect().center())
        x = min(max(at.x() - self.card.width() // 2, 4), parent.width() - self.card.width() - 4)
        y = button.mapTo(parent, button.rect().topLeft()).y() - self.card.height() - 10
        self.card.move(x, max(y, 4))

    def _move_pop(self, reading):
        self.pop.adjustSize()
        at = reading.mapTo(self.parentWidget(), reading.rect().center())
        x = min(max(at.x() - self.pop.width() // 2, 4), self.parentWidget().width() - self.pop.width() - 4)
        self.pop.move(x, reading.mapTo(self.parentWidget(), reading.rect().topLeft()).y() - self.pop.height() - 8)

    # -- showing a run -----------------------------------------------------------------
    def _set(self, widget, text, css=None):
        """Set a label's text (and color) only if it changed."""
        key = (text, css)
        if self._texts.get(id(widget)) != key:
            self._texts[id(widget)] = key
            widget.setText(text)
            if css is not None:
                widget.setStyleSheet(css)

    @staticmethod
    def _prop(button, name, value):
        if button.property(name) != value:
            button.setProperty(name, value)
            button.style().unpolish(button)
            button.style().polish(button)

    def show_sim(self, sim, stage, paused, speed, hints=False, autoplay=False, next_in=None):
        """Show this run (geometry/sim.py Sim): stage, the growth stage's name; paused; speed (1, 2, 4);
        hints, the Hints switch (the hint shows while the run is on, not in a replay)."""
        sc = sim.scenario
        for mode, b in self.mode_buttons.items():
            if b.isChecked() != (mode == sim.mode):
                b.setChecked(mode == sim.mode)
        self._set(self.mode_button, S.MODES[sim.mode]["title"] + "  ▾")
        self._set(self.seed, f"Seed {sc['seed']}")
        self._set(self.goal, S.goal_text(sim.mode))
        state = sim.state()
        self._set(self.state, S.STATE_TITLES[state], f"color: {STATE_COLORS[state]};")
        self._set(self.timer, _clock(sim.time) + (f" / {_clock(sim.limit)}" if sim.limit else ""))

        needs, c = sim.needs, sim.cond
        level = lambda v: GREEN if v >= 60 else "#f0d27a" if v >= 30 else "#f0907a"
        self.bars["health"].set(sim.health / 100.0, level(sim.health))
        self._set(self.values["health"], f"{sim.health:.0f}")
        self.bars["roots"].set(sim.roots / 100.0, level(sim.roots))
        self._set(self.values["roots"], f"{sim.roots:.0f}")
        self.bars["growth"].set(sim.growth, "#e8d9a8")
        self._set(self.values["growth"], f"{stage} {sim.growth * 100:.0f} %")

        span = TEMP_MAX - TEMP_MIN
        for key, icon, value, band, text, title in (
                ("water", "💧", c.water / 100.0, (needs.water[0] / 100.0, needs.water[1] / 100.0), f"{c.water:.0f} %",
                 f"Water · likes {needs.water[0]:.0f}–{needs.water[1]:.0f} %"),
                ("temp", "🌡️", (c.temp - TEMP_MIN) / span,
                 ((needs.temp[0] - TEMP_MIN) / span, (needs.temp[1] - TEMP_MIN) / span), f"{c.temp:.0f} °C",
                 f"Temperature · likes {needs.temp[0]:.0f}–{needs.temp[1]:.0f} °C"),
                ("food", "🌱", c.nutrients / 100.0, (needs.feed[0] / 100.0, needs.feed[1] / 100.0), f"{c.nutrients:.0f}",
                 f"Food · likes {needs.feed[0]:.0f}–{needs.feed[1]:.0f}")):
            r = self.readings[key]
            r.data = (title, value, band)
            inside = band[0] - 1e-6 <= value <= band[1] + 1e-6
            self._set(r, f"<span style=\"font-family:{EMOJI}\">{icon}</span> "
                         f"<span style=\"color:{'#f5f5f5' if inside else PINK}\">{text}</span>")
        self._fill_pop()

        from geometry.weather import TITLES
        nxt = sim.next_change()
        self._set(self.weather, TITLES[sim.weather_kind]
                  + (f"<span style=\"color:rgba(255,255,255,0.62)\"> → {TITLES[nxt[0]]} {nxt[1]:.0f} s</span>" if nxt else ""))
        shown = sim.symptoms()
        if sim.dormant:
            self._set(self.symptoms, "dormant", "color: #b7c3d6;")
        elif shown:
            self._set(self.symptoms, ", ".join(WORDS[k] for k in shown), f"color: {PINK};")
        else:
            self._set(self.symptoms, "no symptoms", f"color: {GREEN};")

        if self.hints_button.isChecked() != hints:
            self.hints_button.setChecked(hints)
        advice = S.hint(sim) if (hints or autoplay) and sim.result is None and not sim.replaying else None
        if self.autoplay_button.isChecked() != autoplay:
            self.autoplay_button.setChecked(autoplay)
        if autoplay and advice is not None:   # what it just did and why (for a few seconds), else what it waits for
            said = sim.said if sim.said and sim.time - sim.said[2] < 6.0 else None
            advice = (said[0] if sim.time - said[2] < 1.5 else None, said[1]) if said else (None, advice[1])
        if advice:
            self._set(self.hint, ("Autoplay: " if autoplay else "Hint: ") + advice[1])
        self.hint.setVisible(advice is not None and self.isVisible())
        for name, b in self.action_buttons.items():
            self._prop(b, "hint", bool(advice) and advice[0] == name)
            on = sim.active.get(name, 0.0)
            if name == "stake" and sim.staked:
                count = "✓"
            elif on > 0.0:
                count = f"{on:.0f}s"
            else:
                count = "∞" if sim.unlimited else str(sim.charges[name])
            empty = not sim.can(name) or sim.replaying
            b.set_count(count, empty and not (on > 0.0 or (name == "stake" and sim.staked)))
            self._prop(b, "empty", empty)
            self._prop(b, "on", on > 0.0 or (name == "stake" and sim.staked))
            self._card_state[name] = _action_state(sim, name) + (bool(advice) and advice[0] == name,)
        self._fill_card()
        notes = []
        if not sim.unlimited:
            notes += [f"+1 {S.RESOURCE_TITLES[k]} in {sim.refill_in[k]:.0f} s" for k in S.RESOURCES
                      if sim.charges[k] < sim.max_charges[k] and not (k == "stake" and sim.staked)]
        if sim.replaying:
            notes.insert(0, "Replaying your run")
        self._set(self.effects, " · ".join(notes))
        self.effects.setVisible(bool(notes))

        self._set(self.pause_button, "Resume" if paused else "Pause")
        self._set(self.speed_button, f"{speed}×")
        over = sim.result is not None
        if over:
            won = sim.result == "won"
            head = ("Won by autoplay" if sim.autoplayed else "Won with hints" if sim.hinted else "Won") if won else "Lost"
            bloom = f" Bloom quality {sim.bloom:.0f}." if sim.bloom is not None and "bloom" not in sim.reason else ""
            self._set(self.result, head, f"color: {GREEN if won else PINK};")
            self._set(self.detail, sim.reason + bloom)
            self._set(self.next_run, f"Next run in {next_in:.0f} s" if next_in is not None else "")
            self.next_run.setVisible(next_in is not None)
        if self.over.isVisibleTo(self) != over:
            self.over.setVisible(over)
            self.mid.setVisible(not over)
        size = (over, self.effects.isVisibleTo(self), self.next_run.isVisibleTo(self),
                self.hint.isVisibleTo(self.parentWidget()), self._texts.get(id(self.hint)) if advice else None)
        if size != getattr(self, "_size_key", None):
            self._size_key = size
            self.resized.emit()


class HelpCard(QFrame):
    """How to play Flower Sim (geometry/sim.py HELP_LINES): shown the first time you open Flower Sim,
    and again by the dock's ? button. Got it (or Esc) closes it."""
    closed = Signal()

    def __init__(self, parent):
        super().__init__(parent)
        self.setObjectName("simPanel")
        self.setStyleSheet(CSS + "QFrame#simPanel { background: rgba(0,0,0,0.78); }")
        self.setFixedWidth(400)
        self.setAccessibleName(S.HELP_TITLE)
        root = QVBoxLayout(self)
        root.setContentsMargins(18, 14, 18, 14)
        root.setSpacing(8)
        title = QLabel(S.HELP_TITLE)
        title.setObjectName("state")
        root.addWidget(title)
        for line in S.HELP_LINES:
            label = QLabel("•  " + line)
            label.setWordWrap(True)
            root.addWidget(label)
        row = QHBoxLayout()
        row.addStretch(1)
        self.ok_button = QPushButton("Got it")
        self.ok_button.setCursor(Qt.PointingHandCursor)
        self.ok_button.clicked.connect(self.close_card)
        row.addWidget(self.ok_button)
        root.addLayout(row)
        self.adjustSize()
        self.hide()

    def open_card(self):
        self.show()
        self.raise_()
        self.ok_button.setFocus()

    def close_card(self):
        if self.isVisible():
            self.hide()
            self.closed.emit()

    def keyPressEvent(self, event):
        if event.key() in (Qt.Key_Escape, Qt.Key_Return, Qt.Key_Enter):
            self.close_card()
        else:
            super().keyPressEvent(event)
