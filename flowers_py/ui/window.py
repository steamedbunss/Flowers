"""The app window: the animated 3D view with the menu floating over it.

Keys:  Space  pause / resume the motion (not while typing in the search field)
       M      switch mode: Follow cursor / Drag 360 (same as the Mode button)
       L      part labels on / off (same as the Labels button)
       G      growth on / off (same as the Growth button)
       2      growth speed 1× / 2× (same as the 1×/2× button; only while Growth is on)
       W      next weather: Clear, Sunny, Rain, Storm, Snow, Fog, Windy (as in the Weather list)
       T      next time of day: Dawn, Day, Dusk, Night (as in the Time list)
       S      Flower Sim on / off (same as the Flower Sim button); in Flower Sim, Space pauses the run
       I      open / close the Light list: brightness and the lights, ticked on or off (geometry/lighting.py)
       Left / Right, Home / End   move the growth slider (when it has keyboard focus: Tab to it)
       Esc    close a label's card

Part labels (off at first; render/labels.py, render/label_view.py): the names
of the bouquet's parts in a soft glow, with lines to them, drawn in the 3D
view. Hovering a name (or opening its card) lights up every piece of that
part in the bouquet and dims the rest. Clicking a name opens a card about
that part. They fade out while bouquets change and come back once the new one
has settled; the roots' label once its roots have grown.

The bouquet stands in a see-through wireframe box (geometry/frames.py) with
soil below the ground; the box turns with it in both modes and stays put
while the wind changes bouquets. It brings its camera distance and resting
turn, and the view fits it (render/viewer.py fit_view).

Growing (Growth: On, the default): each new plant grows in place from the soil
up (geometry/growth.py, about 8 s): roots, then the stems rising, leaves
unrolling and the heads coming as small closed buds that swell and open,
lowest first (render/motion.py GLSL_OPEN). The growth clock runs with the
animation, so Space pauses it. The 2× button grows it twice as fast (about 4 s),
from that moment on. Growth: Off: the new bouquet blows in whole and only its
roots grow (geometry/roots.py, about 5 s, at the speed chosen).

The life cycle (geometry/lifecycle.py): once a plant has grown up, the Garden's
clock (below) ages it: bloom, fading (its petals fall), seed set, withering and
rest, then round again. A few days long, from 8 to 9; stress makes it bloom
poorer and wither sooner, never dead. It stands still while the clock does.

The life bar (ui/growth_bar.py, bottom middle) shows where it is, with the
stages. Dragging it shows the plant at any moment, backward too: it stands
still there while it is held, then lives on (unless paused). It works on the
plant growing in place during a change and on the one on screen; greyed out
while Growth is off (the plant stays in bloom) and while the old bouquet is
blowing away.

The weather (geometry/weather.py, render/weather.py): the Weather button goes
through Clear, Sunny, Rain, Snow and Windy. Each fades into the next over
2 s: rain falls and splashes and wets the soil (it darkens, then dries), snow
drifts down and settles on the soil's top (and melts away after), wind carries
leaf bits across and leans the plant, sun brings warm light and motes. It
runs with the animation (Space pauses it) and through bouquet changes.

The conditions (geometry/conditions.py, ui/conditions_panel.py, bottom left):
the soil's water and the temperature, two sliders with the flower's
comfortable range shaded green and a status line ("Soil: moist · 18 °C ·
Happy"). The weather moves them (rain wets, sun and wind dry, each pulls the
temperature its way, the soil drains at its own speed); dragging sets them.
Outside its ranges the plant is stressed, building up over about 12 s and
recovering over 15 s once things are right again.

The soil is the kind the flower grows best in (catalog.py SOILS,
geometry/soil.py): when the new bouquet has been built, the old soil fades
into the new one (render/viewer.py BoxLayer.set_soil). The worker builds each
kind's picture once, the first time it's needed; the window keeps them.

The clock (geometry/clock.py): Time: Auto, a switch in the Time list, runs day
and night round at the speed chosen there: a day in 4 minutes (2 at 2x, 1 at 4x); Weather: Auto follows the
clock's forecast, so the weather changes on its own and the conditions with
it. The Conditions panel shows the clock ("14:20 · Rain, then Clear
in 2 h"). Choosing a time or a weather by hand turns that Auto off. It runs
with the animation (Space pauses it), in the Garden only.

Changing bouquets: the request locks Random, Refresh and the search field and
starts the "Fading" loader; at once the old bouquet starts blowing away to the
right like sand in the wind (render/wind.py) while a worker process builds the
new one. Growing, the new plant starts growing once the old one has gone and
the loader shows "Done in ..." then; otherwise the new one blows in from the
left as soon as it's built (and the old one has been leaving for 1.2 s), and
the loader shows "Done in ..." when it has settled. The menu unlocks then.
Timed by the wall clock, so it finishes even while paused. If the build
fails, the old bouquet blows back in.
"""
import math
import random
import sys
import time
from collections import OrderedDict

from pyvistaqt import QtInteractor
from qtpy.QtCore import QEvent, Qt, QTimer
from qtpy.QtWidgets import QApplication, QLineEdit, QMainWindow, QWidget

import catalog
from geometry import lighting
from geometry.clock import DEFAULT_SPEED, SPEEDS as CLOCK_SPEEDS, GameClock, look_at, name_at, saved_time
from geometry.lifecycle import Life, kind_of
from geometry.conditions import Conditions, Needs, cracks, puddles, wet_look, SHOWS, STRESSES
from geometry.symptoms import needs_note
from geometry.weather import KINDS, TITLES
from render.camera import ViewController
from render.clock import AnimationClock, FrameRate
from render.label_view import LabelOverlay
from render.qt_input import MouseControls
from render.viewer import ARRIVING, GROW_SPEEDS, FlowerView
from render.wind import WindChange
from render.motion import NO_VITAL
from ui.builder import SceneBuilder
from ui.loader import DONE, ERROR, WORKING
from ui.menu import Menu
from ui.pacer import FramePacer
from version import __version__

HIGHLIGHT_FADE = 0.15  # seconds for a part to light up (and fade back) when its label is hovered
START_FLOWER = "lily"
RECENT = 3  # bouquets remembered (in memory, this run only), so going back to one needs no build
MAX_STEP = 0.05  # seconds: a stalled frame doesn't make the sand jump
# The change-over is a timeline, not physics: it keeps to the clock down to 4 frames a second, so a slow
# machine doesn't stretch its 2.8 s (web/garden/bouquet.js CHANGE_MAX_STEP).
CHANGE_MAX_STEP = 0.25


class FlowerWindow(QMainWindow):
    def __init__(self, width=800, height=1000, on_fps=None):
        super().__init__()
        self.setWindowTitle(f"Flower Garden {__version__}")
        self.resize(width, height)
        self.setStyleSheet("QMainWindow { background: black; }")

        self.canvas = QWidget(self)  # the 3D view fills it; the menu floats on top
        self.canvas.setFocusPolicy(Qt.ClickFocus)  # holds focus when nothing else should
        self.setCentralWidget(self.canvas)
        self.plotter = QtInteractor(self.canvas, auto_update=False)
        self.plotter.setFocusPolicy(Qt.NoFocus)  # keys go to the window, not to VTK
        self.view = FlowerView(self.plotter)
        self.view.set_lights(lighting.DEFAULT_ON, lighting.DEFAULT_LEVEL)   # a soft glow behind the box, the lamp on...

        self.clock = AnimationClock()
        self.rate = FrameRate()
        self.on_fps = on_fps
        self.frames = 0
        self.controller = ViewController()
        self.labels = LabelOverlay(self.plotter.render_window)
        self.labels_on = True   # the part labels: on at first (the View group, L)
        self.growth_on = True
        self._grow_t = None  # the animation time growth was last moved on at
        self._label_time = None
        self.highlight = (0, 0.0)   # the part lit up in the flower (its number) and how far (0..1)
        self.mouse = MouseControls(self.plotter, self.controller, hit=self._label_hit, click=self._label_click)

        self.menu = Menu(self.canvas)
        self.menu.search.chosen.connect(self.choose_flower)
        self.menu.random_clicked.connect(self.choose_random)
        self.menu.refresh_clicked.connect(lambda: self.request_scene(self.flower_type))
        self.menu.mode_clicked.connect(self.toggle_mode)
        self.menu.labels_clicked.connect(self.toggle_labels)
        self.menu.growth_clicked.connect(self.toggle_growth)
        self.menu.speed_clicked.connect(self.toggle_speed)
        self.menu.weather_chosen.connect(self.set_weather)
        self.menu.soil_chosen.connect(self.choose_soil)
        self.menu.time_chosen.connect(self.set_time)
        self.menu.time_auto_clicked.connect(self.toggle_time_auto)
        self.menu.clock_speed_chosen.connect(self.set_clock_speed)
        self.menu.set_labels(self.labels_on)
        # The Soil list: "best" (each flower in the soil it grows best in, catalog.py SOILS) or one kind for all;
        # the Wind slider: None (the weather's wind) or the wind held there (0..1) until the weather changes.
        self.soil_choice = "best"
        self.wind_held = None
        # The clock (geometry/clock.py): Time: Auto runs it, at clock_speed (CLOCK_SPEEDS);
        # Weather: Auto follows its forecast.
        self.game_clock = GameClock(random.getrandbits(32))
        self.time_auto = False
        self._garden_time = "auto"   # (while in Flower Sim: the Garden's Time)
        self.story = None            # Flower Sim's "What's happening" card (geometry/story.py Story)
        self.clock_speed = DEFAULT_SPEED
        self.weather_auto = False
        self.menu.lights_changed.connect(self.set_lights)
        # Flower Sim (geometry/sim.py, ui/sim_panel.py): a run of a scenario, in place of the Garden's own
        # growth, weather and conditions while it's on.
        self.play = "garden"
        self.sim = None            # the run on screen
        self.sim_waiting = None    # a scenario whose plant is being built
        self.sim_mode = "growth"
        self.sim_speed = 1
        self.sim_replay_log = None   # the run a replay shows
        # Hints (geometry/sim.py hint): on in Sandbox, off elsewhere, until the Hints switch changes a mode's;
        # kept across restarts with whether the How to play card was seen (shown once, then by its ? button).
        from qtpy.QtCore import QSettings
        self.settings = QSettings("Flowers", "Flower Garden")
        self.menu.sim_clicked.connect(self.toggle_play)
        panel = self.menu.sim_panel
        panel.mode_chosen.connect(lambda mode: self.start_sim(mode))
        panel.new_seed.connect(self.new_seed)
        panel.action.connect(self.sim_action)
        panel.pause_clicked.connect(self.toggle_pause)
        panel.speed_clicked.connect(self.next_sim_speed)
        panel.reset_clicked.connect(self.reset_sim)
        panel.replay_clicked.connect(self.replay_sim)
        panel.hints_clicked.connect(self.toggle_hints)
        panel.autoplay_clicked.connect(self.toggle_autoplay)
        panel.reserve_changed.connect(self.view.set_reserve)   # Flower Sim: the plant fits above the dock
        self.menu.help_card.closed.connect(lambda: self.settings.setValue("sim/help_seen", True))
        self.menu.set_lights(lighting.DEFAULT_LEVEL, lighting.DEFAULT_ON)
        self._saved_life = None
        self.scrubbing = False  # the life bar is held: the plant stands still where it is
        self.menu.growth_bar.scrub_started.connect(self._scrub_start)
        self.menu.growth_bar.scrubbed.connect(self._scrub)
        self.menu.growth_bar.scrub_ended.connect(self._scrub_end)
        self.flower_type = START_FLOWER  # the type on screen (the page's flowerType)
        self._show_flower(catalog.get(START_FLOWER))
        self.set_weather(self.view.weather.kind)
        self.conditions = Conditions(self._needs(START_FLOWER))   # water, temperature, the plant's stress
        self.menu.conditions.water_changed.connect(self.conditions.set_water)
        self.menu.conditions.temp_changed.connect(self.conditions.set_temp)
        self.menu.conditions.food_changed.connect(self.conditions.set_nutrients)
        self.menu.conditions.wind_changed.connect(self.set_wind)

        self.menu.status.external_clock = True  # the loader animates with the frames
        self.builder = SceneBuilder(self)  # its worker process starts at the first request
        self.builder.ready.connect(self._scene_ready)
        self.builder.failed.connect(self._scene_failed)
        self.builder.frame_ready.connect(self._frame_ready)
        self.builder.frame_failed.connect(self._frame_failed)
        self.builder.soil_ready.connect(self._soil_built)
        self.change = None  # {"clock": WindChange, "last", "type", "seed", "result"} while changing
        self.busy = False   # from a request until its bouquet is fully in
        self.seed = None    # seed of the bouquet on screen
        self.pending_seed = None
        self.show_errors = False  # live-reload mode: show build errors in the window
        self.soil_pictures = {}   # soil kind -> its picture (geometry/soil.py), built by the worker once each
        self._soil_coming = set()  # kinds the box being built will bring
        # The other soils' pictures are built while the worker is idle, one at a time, most used first, so a flower
        # in a new soil doesn't wait 0.3-1 s for its picture (measured 2026-12-14).
        self._soil_building = None
        self._soil_failed = set()
        # The last RECENT bouquets, by (flower, seed), without their soil pictures (kept in soil_pictures):
        # going back to one shows it without building it again (the same data, so it looks the same).
        self.recent = OrderedDict()
        self._soil_time = None

        # Follow cursor keeps tracking while the pointer is over the menu.
        QApplication.instance().installEventFilter(self)

        # Frames at the screen's pace (ui/pacer.py): every 16.7 ms on a 60 Hz screen, none wasted.
        screen = self.screen()
        self.timer = FramePacer(self, screen.refreshRate() if screen is not None else 60.0)
        self.timer.timeout.connect(self.next_frame)
        self.timer.start()

    # -- flowers -----------------------------------------------------------------

    def request_scene(self, flower_type, seed=None):
        """Build a new bouquet of this flower in the background (a new random version each time)."""
        seed = random.randrange(2 ** 32) if seed is None else seed
        self.pending_seed = seed
        self.busy = True
        self.menu.set_locked(True)
        self.menu.status.set_state(WORKING)
        self._start_wind()
        kind = self.soil_now(flower_type)
        remembered = self.recent.get((flower_type, seed))
        if remembered is not None:   # (after the change-over has started, like a build that came back)
            rid = self.builder.skip()
            QTimer.singleShot(0, lambda: self._scene_ready(rid, remembered))
            return
        self.builder.request(flower_type, seed, soil=kind if kind not in self.soil_pictures and kind not in self._soil_coming
                             else False)

    def _grows_in(self):
        """Whether a new plant grows in place or blows in whole: Growth is the Garden's choice; Flower Sim
        always grows its plants from the seed."""
        return self.growth_on or self.play == "sim"

    def _whole_in_garden(self):
        """Back in the Garden with Growth off: no plant grows there, on screen or on its way."""
        if self._grows_in():
            return
        current, incoming, change = self.view.current, self.view.incoming, self.change
        if current is not None and current.whole:
            current.whole = False
            current.set_grow(current.grow_clock)
        if change is None or change["result"] == ERROR or change["clock"].arrive is not None:
            return
        change["clock"].grow = False   # (it blows in after all)
        if incoming is not None:
            incoming.whole = False
            incoming.set_grow(incoming.grow_clock)
            incoming.set_uniform("uPhase", ARRIVING)
            incoming.set_uniform("uFade", 0.0)

    def _start_wind(self):
        """A new bouquet was asked for: the one on screen starts blowing away now."""
        now = time.perf_counter()
        change = self.change
        if change is not None and change["result"] is None and change["clock"].arrive is None:
            # Still blowing away (an earlier request was replaced): keep going,
            # and wait for the new bouquet instead of the earlier one.
            self.view.drop_incoming()
            change["clock"].is_ready = False
            change["clock"].grow = self._grows_in()   # (it may be Flower Sim's plant now)
            return
        if change is not None:  # something was blowing in: let it settle at once
            self.view.arrive_done()
        if self.view.current is None:  # the first bouquet: nothing to blow away
            self.change = {"clock": WindChange(leaving=False, grow=self._grows_in()), "last": now, "result": None}
        else:
            self.view.start_leaving()
            self.change = {"clock": WindChange(grow=self._grows_in()), "last": now, "result": None}

    def show_scene(self, data):
        """Show an already built bouquet at once (no worker, no change-over)."""
        self.change = None
        self.view.show_scene(data)
        self._show_soil(data)
        self.flower_type, self.seed = data["flower_type"], data["seed"]
        self._show_flower(catalog.get(self.flower_type))

    def _scene_ready(self, rid, data):
        if not self.builder.is_current(rid) or self.change is None:
            return
        # It waits beyond the left edge until its time comes (or, growing, unseen in place).
        self.view.arrive(data, grow=self.change["clock"].grow)
        # Send it to the graphics card now and wait until it is there, so the
        # upload's pause can't eat the start of its arrival.
        window = self.plotter.render_window
        window.Render()
        window.WaitForCompletion()
        self.change.update(type=data["flower_type"], seed=data["seed"], result=DONE, last=time.perf_counter())
        self.change["clock"].ready()
        self._show_soil(data)   # the soil changes to the new flower's while it comes in
        self._remember(data)

    def _remember(self, data):
        key = (data["flower_type"], data["seed"])
        self.recent[key] = data
        self.recent.move_to_end(key)
        while len(self.recent) > RECENT:
            self.recent.popitem(last=False)

    def _scene_failed(self, rid, message):
        if not self.builder.is_current(rid):
            return
        print("Flower scene generation failed:", message, file=sys.stderr, flush=True)
        self._show_flower(catalog.get(self.flower_type))  # back to what is on screen
        self.menu.search.edit.clear()
        if self.show_errors:  # live-reload mode: say what broke, where it's seen
            self.menu.description.setText("Error: " + message)
            self.menu.layout()
        self.menu.status.set_state(ERROR)
        self.view.drop_incoming()
        if self.view.current is None:  # nothing to bring back
            self.change = None
            self._finish(ERROR)
            return
        # The bouquet that was blowing away blows back in from the left.
        self.view.return_current()
        clock = WindChange(leaving=False)
        clock.ready()
        self.change = {"clock": clock, "last": time.perf_counter(), "result": ERROR}

    def reload_geometry(self):
        """The flower code changed: rebuild the same bouquet (same flower, same seed) with it."""
        self.builder.restart()  # a fresh worker loads the new code
        self.soil_pictures = {}  # (the soil code may have changed too)
        self.recent.clear()
        self._soil_building, self._soil_failed = None, set()
        self.show_box()  # first: it's quick, and the fit follows it
        self.request_scene(self.flower_type, self.seed if self.seed is not None else self.pending_seed)

    # -- the box -------------------------------------------------------------------

    def show_box(self):
        """Build the box (in the worker; quick), its soil the flower's, and show it when it's ready."""
        kind = self.soil_now(self.flower_type)
        self._soil_coming = {kind}
        self.builder.request_frame(kind)

    def _frame_ready(self, data):
        first = self.view.frame is None
        soil = data.get("soil")
        if soil is not None:
            self.soil_pictures[soil["kind"]] = soil["texture"]
        self._soil_coming = set()
        self.view.set_frame(data)
        # Follow cursor turns around the box's resting turn: the first time
        # it starts there, later (a rebuilt box) it eases over to it.
        self.controller.set_rest(*data["rest"], snap=first)

    def soil_now(self, flower_type):
        """The soil this flower grows in now: the Soil list's, or its best (always its best in Flower Sim)."""
        if self.soil_choice == "best" or self.play == "sim":
            return catalog.soil_of(flower_type)
        return self.soil_choice

    def _dress_soil(self, data):
        """Put this bouquet in the soil it grows in now: data["soil"], and that soil's labels in place of
        the others (geometry/scene.py builds them for every soil)."""
        kind = self.soil_now(data["flower_type"])
        if data.get("soil") != kind and kind in data.get("soil_labels", {}):
            data["labels"] = ([label for label in data["labels"] if not label["part"].startswith("soil-")]
                              + data["soil_labels"][kind])
            data["soil"] = kind
            if self.labels.data is data:
                self.labels.data = None   # (they're made again next frame)

    def _show_soil(self, data):
        """The soil a new bouquet grows in (catalog.py SOILS): it fades in (render/viewer.py BoxLayer.set_soil)."""
        if "soil_texture" in data:
            self.soil_pictures[data.pop("soil_texture_kind", data["soil"])] = data.pop("soil_texture")
        self._dress_soil(data)
        kind = data.get("soil")
        if self.view.frame is not None and kind in self.soil_pictures:
            self.view.frame.set_soil(kind, self.soil_pictures[kind])

    def choose_soil(self, choice):
        """The Soil list: every flower in this kind of soil, or ("best") each in its own."""
        self.soil_choice = choice if choice in catalog.SOILS else "best"
        self.menu.set_soil(self.soil_choice)
        self._show_flower(catalog.get(self.flower_type))
        self._resoil()

    def _resoil(self):
        """The plant on screen into the soil it grows in now (after the Soil list, or Flower Sim on or off)."""
        current = self.view.current
        if current is not None and self.change is None:
            self._show_soil(current.data)
            if current.data["soil"] not in self.soil_pictures:   # its picture first
                self._prebuild_soil()

    def _show_flower(self, flower):
        self.menu.set_flower(flower, self.soil_now(flower.type))

    def _prebuild_soil(self):
        """Build the next missing soil picture, if the worker is idle (no bouquet on its way)."""
        if self._soil_building is not None or self.busy:
            return
        wanted = self.soil_now(self.flower_type)   # (the Soil list's first)
        for kind in sorted(catalog.SOILS, key=lambda k: (k != wanted, -sum(catalog.soil_of(f.type) == k for f in catalog.FLOWERS))):
            if kind not in self.soil_pictures and kind not in self._soil_coming and kind not in self._soil_failed:
                self._soil_building = kind
                self.builder.request_soil(kind)
                return

    def _soil_built(self, kind, picture):
        self._soil_building = None
        if picture is None:
            self._soil_failed.add(kind)
        else:
            self.soil_pictures.setdefault(kind, picture)
            current = self.view.current
            if current is not None and self.change is None and current.data.get("soil") == kind:
                self._show_soil(current.data)   # the soil the Soil list chose, now it has its picture
        self._prebuild_soil()

    def _frame_failed(self, message):
        print("Box failed:", message, file=sys.stderr, flush=True)
        if self.show_errors:
            self.menu.description.setText("Error: " + message)
            self.menu.layout()

    def state(self):
        """What to bring back after a restart."""
        g = self.geometry()
        return {"flower": self.flower_type, "seed": self.seed, "mode": self.controller.mode, "labels": self.labels_on,
                "growth": self.growth_on, "speed": self.view.grow_speed, "weather": "auto" if self.weather_auto else self.view.weather.kind, "lights": list(self.view.lights_on), "brightness": self.view.light_level,
                "soil": self.soil_choice, "wind": self.wind_held, "time": self._garden_time if self.play == "sim" else "auto" if self.time_auto else self.view.time_of_day,
                "clock_speed": self.clock_speed,
                "clock": [self.game_clock.seed, round(self.game_clock.hours, 3)],
                "life": self._life_state(),
                "water": round(self.conditions.water, 1), "temp": round(self.conditions.temp, 1),
                "food": round(self.conditions.nutrients, 1),
                "geometry": [g.x(), g.y(), g.width(), g.height()], "maximized": self.isMaximized()}

    def restore(self, state):
        if state.get("geometry"):
            self.setGeometry(*state["geometry"])
        if state.get("maximized"):
            self.setWindowState(Qt.WindowMaximized)
        if state.get("mode") and state["mode"] != self.controller.mode:
            self.toggle_mode()
        if bool(state.get("labels", True)) != self.labels_on:
            self.toggle_labels()
        if bool(state.get("growth", True)) != self.growth_on:
            self.toggle_growth()
        speed = state.get("speed", GROW_SPEEDS[0])
        self.set_speed(speed if speed in GROW_SPEEDS else GROW_SPEEDS[0])
        if isinstance(state.get("lights"), list) and state.get("brightness") in lighting.LEVELS:
            lights, night = lighting.saved_lights(state["lights"])   # (Night was a light before the time of day)
            self.set_lights(state["brightness"], lights)
            if night and "time" not in state:
                self.set_time(night, at_once=True)
        life = state.get("life")   # the same plant lives on from where it was (_life_of)
        if isinstance(life, list) and len(life) == 3 and all(isinstance(v, (int, float)) for v in life):
            self._saved_life = (state.get("flower"), state.get("seed"), life)
        clock = state.get("clock")
        if isinstance(clock, list) and len(clock) == 2 and all(isinstance(v, (int, float)) for v in clock):
            self.game_clock = GameClock(int(clock[0]), float(clock[1]))
        time_now, speed = saved_time(state.get("time"), state.get("clock_speed"))
        self.set_clock_speed(speed)
        if time_now == "auto" or time_now in lighting.TIMES:
            self.set_time(time_now, at_once=True)
        if state.get("weather") in KINDS or state.get("weather") == "auto":
            self.set_weather(state["weather"], at_once=True)
        if state.get("soil") in catalog.SOILS:
            self.choose_soil(state["soil"])
        if isinstance(state.get("wind"), (int, float)):
            self.set_wind(100.0 * state["wind"])
        if isinstance(state.get("water"), (int, float)):
            self.conditions.set_water(state["water"])
            self._kept_water = state.get("flower")   # that plant comes back in the same soil
        if isinstance(state.get("temp"), (int, float)):
            self.conditions.set_temp(state["temp"])
        if isinstance(state.get("food"), (int, float)):
            self.conditions.set_nutrients(state["food"])

    def _finish(self, state):
        self.busy = False
        self.menu.set_locked(False)
        if self.menu.status.state != state:
            self.menu.status.set_state(state)
        if state == DONE:
            self._draggable_again()   # (Growth turned on while it blew in whole)
            self._resoil()            # (the Soil list changed while it came in)
            self._prebuild_soil()
            print(f"[app] showing {catalog.get(self.flower_type).title} (seed {self.seed})", flush=True)

    def _step_change(self, now):
        """Advance the change-over; called before drawing each frame."""
        change = self.change
        if change is None:
            return
        dt = min(max(now - change["last"], 0.0), CHANGE_MAX_STEP)
        change["last"] = now
        clock = change["clock"]
        leave, arrive, finished = clock.step(dt)
        if leave is not None:
            self.view.set_leave(leave)
        elif clock.is_ready and change["result"] == DONE and self.view.incoming is not None:
            self.view.leave_done()  # blown away: the new one takes its place
        if arrive is not None:
            if clock.grow:
                self.view.start_growing(self.view.incoming or self.view.current)  # the new plant grows in place
            else:
                self.view.set_arrive(arrive)
        if not finished:
            return
        self.view.arrive_done()
        self.view.start_growing()  # its roots grow now (a growing or returning bouquet keeps its own clock)
        self.change = None
        if change["result"] == DONE:
            self.flower_type, self.seed = change["type"], change["seed"]
        self._finish(change["result"])

    def choose_flower(self, flower):
        """A flower picked in the search list: show its name, build it if it's new."""
        self._show_flower(flower)
        if flower.type != self.flower_type:
            self.request_scene(flower.type)

    def choose_random(self):
        """Random: any flower except the current one."""
        self.choose_flower(random.choice([f for f in catalog.FLOWERS if f.type != self.flower_type]))

    # -- per frame -----------------------------------------------------------------

    def next_frame(self):
        t = self.clock.tick()
        now = time.perf_counter()
        self._step_change(now)
        if not self.scrubbing and self.sim is None:  # stands still while paused, and while the slider is held
            self.view.grow(0.0 if self._grow_t is None else max(t - self._grow_t, 0.0))
        dt = 0.0 if self._grow_t is None else min(max(t - self._grow_t, 0.0), MAX_STEP * 2)
        self.view.step_weather(dt, self.wind_held if self.play == "garden" else None)
        if self.play == "sim":
            self._step_sim(dt)
        else:
            hours = self._step_clock(dt)
            self._step_conditions(dt)
            self._step_life(hours)
        self._grow_t = t
        self._update_growth_bar()
        if self.view.frame is not None:  # a soil change fades by the wall clock (it finishes even while paused)
            self.view.frame.step_soil(0.0 if self._soil_time is None else min(max(now - self._soil_time, 0.0), 0.1))
        self._soil_time = now
        self.view.set_time(t)
        self.view.set_rotation(*self.controller.update(t))
        self._update_labels(t, now)
        self.plotter.render()
        self.menu.status.step()
        self.menu.tree.step()   # its groups opening and closing, glows, the scroll slider
        self.frames += 1
        fps = self.rate.frame()
        if fps is not None and self.on_fps:
            self.on_fps(fps, self.clock.paused)

    # -- the clock (geometry/clock.py) -------------------------------------------------

    def _step_clock(self, dt, at_once=False):
        """Time: Auto / Weather: Auto: the clock moves on (dt seconds of animation) and sets the time
        of day's look and the weather; the Conditions panel shows it. Returns the hours it moved on.
        The Garden's: it stands still in Flower Sim."""
        if self.play == "sim":
            return 0.0
        if not (self.time_auto or self.weather_auto):
            self.menu.set_clock("")
            return 0.0
        c = self.game_clock
        before = c.hours
        c.step(dt, CLOCK_SPEEDS[self.clock_speed])
        if self.time_auto:
            name = name_at(c.hour)
            if name != self.view.time_of_day or at_once:
                self.menu.set_time(name, True, self.clock_speed)
            self.view.set_clock_look(look_at(c.hour), name, at_once)
        if self.weather_auto:
            kind = c.weather
            changed = kind != self.view.weather.kind or at_once
            if changed:
                self.wind_held = None   # the new weather brings its own wind
                self.view.set_weather(kind, at_once)
            if changed or self.menu.current("weather") != "auto":
                self.menu.set_weather("auto", "Auto · " + TITLES[kind])
        self.menu.set_clock(c.text(self.weather_auto))
        return c.hours - before

    # -- the conditions (geometry/conditions.py, ui/conditions_panel.py) ------------

    @staticmethod
    def _needs(flower_type):
        return Needs(flower_type, *catalog.needs_of(flower_type))

    def _step_conditions(self, dt):
        """The weather moves the water and temperature on (a slider held stays
        where it is); the plant on screen takes them; the soil shows its water."""
        c = self.conditions
        if c.needs.flower_type != self.flower_type:   # a new plant: unstressed, in soil watered to suit it
            if getattr(self, "_kept_water", None) == self.flower_type:
                c.set_needs(self._needs(self.flower_type))   # (the restored one keeps its saved water)
            else:
                c.plant(self._needs(self.flower_type))
            self._kept_water = None
        panel = self.menu.conditions
        c.step(dt, self.view.weather.kind, self.view.weather.melted, self.soil_now(self.flower_type),
               shift=self.view.look["temp"])   # (the time of day: cooler at dawn, dusk and night)
        if panel.dragging == "water":
            c.set_water(panel.values["water"])
        elif panel.dragging == "temp":
            c.set_temp(panel.values["temp"])
        elif panel.dragging == "food":
            c.set_nutrients(panel.values["food"])
        self.view.set_soil_wet(wet_look(c.water), puddles(c.water), cracks(c.water))
        self.view.mulch, self.view.staked = 0.0, False   # (Flower Sim's only)
        self.view.set_stress(c.stress_vector(), c.stress_vector2())
        self.view.needs_note = needs_note(catalog.get(self.flower_type).title, c.needs)   # its symptom cards say so
        happy = all(c.stress[name] < SHOWS for name in STRESSES)
        panel.set_state(c.water, c.temp, c.needs.water, c.needs.temp[:2], c.status(), happy,
                        wind=100.0 * self.view.weather.gust, food=c.nutrients, food_range=c.needs.feed)

    # -- Flower Sim (geometry/sim.py, ui/sim_panel.py) -------------------------------

    def toggle_play(self):
        """Switch between the Flower Garden and Flower Sim."""
        self.set_play("garden" if self.play == "sim" else "sim")

    def set_play(self, play):
        if play == self.play:
            return
        self.play = play
        self.menu.set_play(play)
        self._resoil()   # Flower Sim grows each plant in its best soil
        self._show_flower(catalog.get(self.flower_type))
        for layer in self.view.layers:   # (its life is the Garden's: a new one there)
            self._end_life(layer)
        self.view.set_vital(NO_VITAL)
        if play == "sim":
            self._garden_weather = "auto" if self.weather_auto else self.view.weather.kind   # (the Garden gets it back)
            self._garden_time = "auto" if self.time_auto else self.view.time_of_day
            self.set_time(self.view.time_of_day)   # the clock is the Garden's: here it stays the time it is
            self.start_sim(self.sim_mode)
            if not self._setting("sim/help_seen", False):
                self.menu.open_help()
        else:   # back to the Garden: its own conditions, weather and growth again
            self.sim = self.sim_waiting = self.story = None
            self.menu.story.set_message(None)
            self.view.harmed = None
            self._whole_in_garden()
            self.set_time(self._garden_time)
            self.set_weather(getattr(self, "_garden_weather", "clear"), at_once=True)
            self.conditions.plant(self._needs(self.flower_type))
            if self.clock.paused:
                self.toggle_pause()

    def _setting(self, key, default):
        value = self.settings.value(key, default)
        return value in (True, "true", "1", 1) if isinstance(default, bool) else value

    def hints_on(self, mode=None):
        """Whether hints show in this mode (the current one if none)."""
        mode = mode or self.sim_mode
        return self._setting(f"sim/hints/{mode}", mode == "sandbox")

    def toggle_hints(self):
        self.settings.setValue(f"sim/hints/{self.sim_mode}", not self.hints_on())

    def autoplay_on(self):
        """Autoplay: the careful player makes the moves (geometry/sim.py Sim.auto), run after run."""
        return self._setting("sim/autoplay", False)

    def toggle_autoplay(self):
        self.settings.setValue("sim/autoplay", not self.autoplay_on())

    def start_sim(self, mode, seed=None):
        """A new run: the scenario for this mode and seed (a new random seed if none); its plant is built
        (or kept, if it's the one on screen) and the run starts once it's in."""
        from geometry.sim import make_scenario
        self.sim_mode = mode
        seed = random.randrange(1, 100000) if seed is None else seed
        scenario = make_scenario(mode, seed)
        self.sim, self.sim_waiting, self.sim_replay_log = None, scenario, None
        flower = catalog.get(scenario["flower"])
        self._show_flower(flower)
        if (scenario["flower"], scenario["flower_seed"]) != (self.flower_type, self.seed) or self.busy:
            self.request_scene(scenario["flower"], scenario["flower_seed"])

    def new_seed(self):
        """New seed (and Autoplay's next run): a random scenario in a random mode (geometry/sim.py next_mode)."""
        from geometry.sim import next_mode
        self.start_sim(next_mode(self.sim_mode))

    def _begin_sim(self, scenario, log=None):
        from geometry.sim import Sim, replay
        was = self.sim
        self.sim = replay(scenario, log) if log is not None else Sim(scenario)
        if log is not None and was is not None:
            self.sim.hinted, self.sim.autoplayed = was.hinted, was.autoplayed   # a replay says what the run said
        self.sim_waiting = None
        if self.view.current is not None:
            self.view.current.whole = True   # the sim grows it, whatever the Garden's Growth is
        self.view.set_weather(self.sim.weather_kind, at_once=True)   # (the Garden's Weather: Auto stays as it was)
        self.menu.set_weather(self.sim.weather_kind, TITLES[self.sim.weather_kind])
        if self.clock.paused:
            self.toggle_pause()

    def _step_sim(self, dt):
        """Run the sim on by this frame's animation time (0 while paused) times its speed, and show it."""
        if self.sim is None:
            if self.sim_waiting is not None and not self.busy and self.change is None:
                self._begin_sim(self.sim_waiting)
            else:
                self.menu.story.set_message(None)
            return
        sim = self.sim
        autoplay = self.autoplay_on()
        sim.auto = autoplay
        if dt > 0.0:
            sim.step(dt * self.sim_speed)
        next_in = None   # Autoplay: a run that's over makes way for the next after AUTO_NEXT s (paused: it waits)
        if autoplay and sim.result is not None and not sim.replaying:
            from geometry.sim import AUTO_NEXT
            if getattr(self, "_auto_for", None) is not sim:
                self._auto_for, self._auto_wait = sim, 0.0
            self._auto_wait += dt
            next_in = max(AUTO_NEXT - self._auto_wait, 0.0)
            if self._auto_wait >= AUTO_NEXT:
                self.new_seed()
                return
        layer = self.view.current
        stages = layer.data.get("growth") if layer is not None else None
        stage = sim.stage()
        if stages:
            self.view.show_sim(sim, stages)
            from geometry.sim import grow_clock, BLOOM
            clock = grow_clock(sim.growth, stages)
            named = [name for name, start in stages["stages"] if start <= clock + 1e-6]
            stage = named[-1] if named else "Seed"
            if stage == "Flower" and sim.growth < BLOOM:
                stage = "Bud"
        self.view.needs_note = needs_note(catalog.get(sim.scenario["flower"]).title, sim.needs)
        self.view.harmed = sim.harmed
        if self.story is None or self.story.sim is not sim:
            from geometry.story import Story
            self.story = Story(sim)
        self.menu.story.set_message(self.story.update(dt, self.sim_speed, stage))
        hints = self.hints_on()
        if hints and sim.result is None and not sim.replaying:
            sim.hinted = True
        self.menu.sim_panel.show_sim(sim, stage, self.clock.paused, self.sim_speed, hints, autoplay, next_in)

    def sim_action(self, name):
        if self.sim is not None and not self.sim.replaying:
            self.sim.act(name)

    def next_sim_speed(self):
        from geometry.sim import SPEEDS
        self.sim_speed = SPEEDS[(SPEEDS.index(self.sim_speed) + 1) % len(SPEEDS)] if self.sim_speed in SPEEDS else 1

    def reset_sim(self):
        """This scenario again from its start (its plant stays)."""
        scenario = (self.sim or {}).scenario if self.sim is not None else self.sim_waiting
        if scenario is not None:
            self.sim_replay_log = None
            self._begin_sim(scenario)

    def replay_sim(self):
        """Watch the run again: the same scenario with the same actions at the same moments."""
        if self.sim is None:
            return
        if not self.sim.replaying:
            self.sim_replay_log = list(self.sim.log)
        self._begin_sim(self.sim.scenario, self.sim_replay_log)

    # -- the life cycle (geometry/lifecycle.py) and its bar (ui/growth_bar.py) ---------

    def growing_layer(self):
        """The plant the life bar shows: during a change, the new one once
        it grows in place (None before: the old one is blowing away); else the
        one on screen."""
        if self.change is not None:
            incoming = self.view.incoming
            if incoming is not None and incoming.whole and incoming.grow_clock is not None:
                return incoming
            return None
        return self.view.current

    def _life_of(self, layer):
        """This plant's life (made the first time), or None if it has none now."""
        if (self.play != "garden" or not self.growth_on or layer is None or not layer.whole
                or layer.grow_clock is None or layer.data.get("growth") is None):
            return None
        if layer.life is None:
            layer.life = Life(kind_of(layer.data["flower_type"]), layer.data["growth"], layer.grow_clock)
            if self._saved_life is not None:
                flower, seed, (days, cycle, strain) = self._saved_life
                if (layer.data["flower_type"], layer.data["seed"]) == (flower, seed):
                    life = layer.life
                    life.days, life.cycle, life.strain, life.quick = float(days), int(cycle), float(strain), False
                self._saved_life = None
        return layer.life

    @staticmethod
    def _end_life(layer):
        """The plant as it is without one: fully grown, unless it is still growing up."""
        if layer.life is not None:
            if not layer.life.quick or layer.life.cycle:
                layer.set_grow(float(layer.data["growth"]["end"]))
            layer.life = None
            layer.set_grow(layer.grow_clock)

    def _life_state(self):
        layer = self.view.current
        life = layer.life if layer is not None else None
        return None if life is None or life.quick else [life.days, life.cycle, life.strain]

    def _show_life(self, layer):
        grow, roots, vital = layer.life.look()
        if layer.life.quick:
            grow = layer.grow_clock
        layer.set_grow(grow, roots if roots > grow else None)   # (the roots' own only when they differ)
        if layer is self.view.current:
            self.view.set_vital(vital)
            layer.set_vital(vital)

    def _step_life(self, hours):
        """On by this many hours of the Garden's clock: a plant still growing up goes by its growth clock."""
        layer = self.growing_layer()
        life = self._life_of(layer)
        if life is None:
            if layer is not None:
                self.view.set_vital(NO_VITAL)
            return
        if not self.scrubbing:
            if life.quick:
                life.follow(layer.grow_clock)
            life.step(hours, max(self.conditions.stress.values()) if layer is self.view.current else 0.0)
        self._show_life(layer)

    def _update_growth_bar(self):
        bar = self.menu.growth_bar
        layer = self.growing_layer()
        life = self._life_of(layer)
        bar.set_active(life is not None)
        if layer is None or self.play != "garden":
            return
        kind = kind_of(layer.data["flower_type"])
        bar.set_kind(kind)
        if life is None:   # (Growth off: it stays in bloom)
            life = Life(kind, layer.data.get("growth") or {"stages": [], "end": 1.0}, math.inf)
        bar.show_life(life, layer.data["flower_type"], still=not (self.time_auto or self.weather_auto))

    def _scrub_start(self):
        self.scrubbing = True

    def _scrub(self, days):
        """The life bar moved: the plant shows itself at that moment of its life."""
        layer = self.growing_layer()
        life = self._life_of(layer)
        if life is not None:
            life.scrub(days)
            self._show_life(layer)

    def _scrub_end(self):
        self.scrubbing = False
        life = self._life_of(self.growing_layer())
        if life is not None:
            life.release()

    # -- controls ------------------------------------------------------------------

    def toggle_pause(self):
        return self.clock.toggle_pause()

    def toggle_labels(self):
        self.labels_on = not self.labels_on
        if not self.labels_on:
            self.labels.close_card()
        self.menu.set_labels(self.labels_on)
        return self.labels_on

    def toggle_growth(self):
        """Growth on / off: for the next plant. Turned off, a plant still
        growing shows whole at once (its roots go on growing) and stays in
        bloom. Turned back on, the plant on screen lives on from its bloom and
        can be dragged on the life bar again (roots still growing finish)."""
        self.growth_on = not self.growth_on
        if not self.growth_on:
            for layer in self.view.layers:
                if layer.whole:
                    layer.whole = False
                    self._end_life(layer)
                    layer.set_grow(layer.grow_clock)
        else:
            self._draggable_again()
        self.menu.set_growth(self.growth_on)
        self.menu.set_speed(self.view.grow_speed, self.growth_on)
        return self.growth_on

    def _draggable_again(self):
        """Growth is on: the plant on screen, if it was shown whole, can be dragged on the life bar
        again, as it is: fully grown, in bloom (roots still growing finish)."""
        layer = self.view.current
        if not self.growth_on or self.change is not None or self.sim is not None or layer is None or layer.whole:
            return
        layer.whole = True
        layer.set_grow(max(layer.grow_clock or 0.0, float((layer.data.get("growth") or {}).get("end", 0.0))))

    def set_speed(self, speed):
        self.view.set_grow_speed(speed)
        self.menu.set_speed(speed, self.growth_on)

    def toggle_speed(self):
        """Growth speed 1x / 2x (only while Growth is on, like the button)."""
        if self.growth_on:
            speeds = list(GROW_SPEEDS)
            self.set_speed(speeds[(speeds.index(self.view.grow_speed) + 1) % len(speeds)])
        return self.view.grow_speed

    def set_weather(self, kind, at_once=False):
        """This weather (at_once: already there, no fade; on a restart). Its own wind comes back with it.
        "auto": the clock's forecast (geometry/clock.py) from now on."""
        self.wind_held = None
        self.weather_auto = kind == "auto"
        if self.weather_auto:
            self._step_clock(0.0, at_once)
            return
        self.view.set_weather(kind, at_once)
        self.menu.set_weather(kind, TITLES[kind])
        self._step_clock(0.0)

    def set_time(self, time, at_once=False):
        """Dawn, day, dusk or night (geometry/lighting.py): the light eases over, the sun crosses the box.
        "auto": the clock runs day and night round (geometry/clock.py), at the speed chosen (set_clock_speed)."""
        self.time_auto = time == "auto"
        if self.time_auto:
            self._step_clock(0.0, at_once)
        else:
            self.view.set_time_of_day(time, at_once)
            self._step_clock(0.0)
        self._show_time()

    def _show_time(self):
        self.menu.set_time(self.view.time_of_day, self.time_auto, self.clock_speed)

    def toggle_time_auto(self):
        """Time: Auto on or off (off: it stays the time it is)."""
        self.set_time(self.view.time_of_day if self.time_auto else "auto")

    def set_clock_speed(self, speed):
        """How fast the clock runs (CLOCK_SPEEDS), while Time or Weather is Auto; kept for when one is."""
        self.clock_speed = speed
        self._show_time()

    def next_time(self):
        """The next time of day, like the Time button's list (T)."""
        times = lighting.TIMES
        self.set_time(times[(times.index(self.view.time_of_day) + 1) % len(times)])
        return self.view.time_of_day

    def set_wind(self, percent):
        """The Wind slider: the wind held at this (0..100 %) until another weather is chosen."""
        self.wind_held = min(max(float(percent), 0.0), 100.0) / 100.0

    def set_lights(self, level, on):
        """The lights (geometry/lighting.py): those ticked on, at this brightness."""
        self.view.set_lights(on, level)
        self.menu.set_lights(level, self.view.lights_on)
        self.plotter.render()

    def next_weather(self):
        """The next kind of weather (geometry/weather.py KINDS), like the Weather button."""
        self.set_weather(self.view.weather.next_kind())
        return self.view.weather.kind

    def _scale(self):
        return float(self.plotter.devicePixelRatioF()) or 1.0

    def _label_hit(self, x, y):
        """What label part is under this point (logical px), or None."""
        if not self.labels_on:
            return None
        s = self._scale()
        return self.labels.hit(x * s, y * s)

    def _label_click(self, hit):
        if not self.labels_on:
            return False
        return self.labels.click(hit)

    def _update_labels(self, t, now):
        """Place and draw the part labels for this frame."""
        dt = 0.0 if self._label_time is None else min(max(now - self._label_time, 0.0), 0.1)
        self._label_time = now
        current = self.view.current
        if self.change is None and current is not None and self.labels.data is not current.data:
            stage = self.view.stage
            axis = (float(stage[:, 0].mean()), float(stage[:, 2].mean())) if stage is not None else (0.0, 0.0)
            self.labels.set_scene(current.data, axis)
        self.labels.set_scale(self._scale())
        show = self.labels_on and self.change is None and current is not None
        roots_shown = current is not None and current.roots_grown
        grown = current.grown if current is not None else 0.0
        s = self._scale()
        avoid = [tuple(v * s for v in rect) for rect in self.menu.avoid_rects()]
        hover = self.mouse.hover if self.labels_on else None
        floor = self.menu.labels_floor()
        floor = None if floor is None else floor * s
        self.labels.update(self.view, t, dt, show, roots_shown, avoid, hover, grown, floor)
        # (no label pointed at: the part the What's happening card tells of)
        self._step_highlight((self.labels.highlight_target(hover) if show else 0) or self._story_part(), dt)

    def _story_part(self):
        """The number of the part Flower Sim's card lights up now (0: none): the first of its parts this flower has."""
        if self.story is None or self.change is not None or self.view.current is None:
            return 0
        labels = self.view.current.data.get("labels") or []
        return next((label["id"] for part in self.story.lit() for label in labels if label["part"] == part), 0)

    def _step_highlight(self, target, dt):
        """Fade the lit-up part in and out (HIGHLIGHT_FADE seconds); another
        part takes over once the last one has faded."""
        part, amount = self.highlight
        if target and target != part and amount <= 0.0:
            part = target
        goal = 1.0 if target and target == part else 0.0
        step = dt / HIGHLIGHT_FADE
        amount = min(goal, amount + step) if goal > amount else max(goal, amount - step)
        if amount <= 0.0 and not target:
            part = 0
        if (part, amount) != self.highlight:
            self.highlight = (part, amount)
            self.view.set_highlight(part, amount)

    def toggle_mode(self):
        self.controller.toggle_mode()
        self.mouse.refresh_cursor()
        self.menu.set_mode(self.controller.label, self.controller.description)
        return self.controller.mode

    def keyPressEvent(self, event):
        typing = isinstance(QApplication.focusWidget(), QLineEdit)
        if event.key() == Qt.Key_Space and not event.isAutoRepeat() and not typing:
            self.toggle_pause()
        elif event.key() == Qt.Key_M and not event.isAutoRepeat() and not typing:
            self.toggle_mode()
        elif event.key() == Qt.Key_L and not event.isAutoRepeat() and not typing:
            self.toggle_labels()
        elif event.key() == Qt.Key_G and not event.isAutoRepeat() and not typing and self.play == "garden":
            self.toggle_growth()
        elif event.key() == Qt.Key_2 and not event.isAutoRepeat() and not typing and self.play == "garden":
            self.toggle_speed()
        elif event.key() == Qt.Key_W and not event.isAutoRepeat() and not typing and self.play == "garden":
            self.next_weather()
        elif event.key() == Qt.Key_T and not event.isAutoRepeat() and not typing:
            self.next_time()
        elif event.key() == Qt.Key_I and not event.isAutoRepeat() and not typing:
            self.menu.toggle_light_list()
        elif event.key() == Qt.Key_S and not event.isAutoRepeat() and not typing:
            self.toggle_play()
        elif event.key() == Qt.Key_A and not event.isAutoRepeat() and not typing and self.play == "sim":
            self.toggle_autoplay()
        elif event.key() == Qt.Key_Escape and self.labels.close_card():
            pass
        else:
            super().keyPressEvent(event)

    def eventFilter(self, obj, event):
        kind = event.type()
        # Pointer moves over the menu widgets still steer Follow cursor.
        if (kind == QEvent.MouseMove and obj is not self.plotter and isinstance(obj, QWidget)
                and obj.window() is self and not self.controller.dragging):
            p = self.plotter.mapFromGlobal(event.globalPosition().toPoint())
            self.controller.pointer_move(p.x(), p.y(), max(1, self.plotter.width()), max(1, self.plotter.height()))
        # Clicking the flowers takes focus out of the search field (like the page).
        elif kind == QEvent.MouseButtonPress and obj is self.plotter:
            self.canvas.setFocus()
        return False

    # -- window --------------------------------------------------------------------

    def resizeEvent(self, event):
        super().resizeEvent(event)
        self.plotter.setGeometry(self.canvas.rect())
        self.menu.layout()

    def showEvent(self, event):
        super().showEvent(event)
        self.plotter.setGeometry(self.canvas.rect())
        self.menu.layout()
        self.canvas.setFocus()  # nothing focused at start, like the page
        handle = self.windowHandle()
        if handle is not None and not getattr(self, "_follows_screen", False):   # moved to another screen: its pace
            self._follows_screen = True
            handle.screenChanged.connect(lambda screen: screen is not None and self.timer.set_refresh(screen.refreshRate()))
            if handle.screen() is not None:
                self.timer.set_refresh(handle.screen().refreshRate())

    def closeEvent(self, event):
        self.timer.stop()
        self.builder.shutdown()
        QApplication.instance().removeEventFilter(self)
        self.plotter.close()
        super().closeEvent(event)
