"""Drive the live app window's menu with simulated input and check the page's behavior.

    python checks/check_menu_window.py [--save DIR]
"""
import argparse
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from qtpy.QtCore import QEvent, QPoint, QPointF, Qt  # noqa: E402
from qtpy.QtGui import QMouseEvent  # noqa: E402
from qtpy.QtTest import QTest  # noqa: E402
from qtpy.QtWidgets import QApplication  # noqa: E402

import catalog  # noqa: E402
from render.camera import DRAG, FOLLOW  # noqa: E402
from ui.window import FlowerWindow  # noqa: E402

results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


def wait_idle(win, timeout=20.0):
    """Wait until the requested bouquet is built and faded in (the menu unlocks)."""
    waited = 0
    while win.busy and waited < timeout * 1000:
        QTest.qWait(20)
        waited += 20
    return not win.busy


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--save")
    args = parser.parse_args()

    app = QApplication.instance() or QApplication(sys.argv)
    win = FlowerWindow(910, 1132)
    win.request_scene("lily", 3)
    win.show()
    wait_idle(win)
    QTest.qWait(200)
    menu, search = win.menu, win.menu.search

    def titles():
        return [search.list.item(i).text() for i in range(search.list.count())]

    def type_of(title):
        return next(f.type for f in catalog.FLOWERS if f.title == title)

    # Start state.
    check("starts on Lily with its description",
          menu.name.text() == "Lily" and menu.description.text() == catalog.get("lily").description)
    texts = [menu._button_texts.get(b, b.text()) for b in menu.buttons]
    check("the buttons: Random, Refresh, Growth, 1×/2×, Labels, Weather, Light, Mode",
          texts == ["Flower Sim", "Random", "Refresh", "Growth: On", "1×", "Labels: Off", "Weather: Clear", "Soil: Best", "Time: Day", "Light: Normal", "Mode: Follow cursor"],
          " | ".join(texts))
    fw = QApplication.focusWidget()
    check("nothing focused at start (no focus ring)", fw is win.canvas,
          f"focus on {type(fw).__name__ if fw else None}; window active: {win.isActiveWindow()}")
    check("suggestions closed at start", not search.list.isVisible())

    # Typing shows prefix matches in catalog order.
    QTest.mouseClick(search.edit, Qt.LeftButton)
    QTest.keyClicks(search.edit, "d")
    expected = [f.title for f in catalog.FLOWERS if f.title.lower().startswith("d")]
    check("typing 'd' lists flowers starting with D", search.list.isVisible() and titles() == expected, ", ".join(titles()))
    check("list is at most 220 px tall and scrolls", search.list.height() <= 220, f"{search.list.height()} px for {len(expected)} rows")
    check("search field keeps focus while the list is open", QApplication.focusWidget() is search.edit)

    # Arrow keys move and wrap; Enter picks the highlighted flower.
    QTest.keyClick(search.edit, Qt.Key_Down)
    QTest.keyClick(search.edit, Qt.Key_Down)
    check("Down twice highlights the 2nd match", search.active == 1 and search.list.currentRow() == 1)
    QTest.keyClick(search.edit, Qt.Key_Up)
    QTest.keyClick(search.edit, Qt.Key_Up)
    check("Up wraps to the last match", search.active == len(expected) - 1)
    QTest.keyClick(search.edit, Qt.Key_Down)
    pick = expected[0]
    QTest.keyClick(search.edit, Qt.Key_Return)
    check("Enter picks it: the name changes at once", menu.name.text() == pick, f"now {menu.name.text()}")
    check("after picking: field cleared, list closed", search.edit.text() == "" and not search.list.isVisible())
    check("the bouquet changes once built and faded in", wait_idle(win) and win.flower_type == type_of(pick))

    # Enter with nothing highlighted picks the first match.
    QTest.mouseClick(search.edit, Qt.LeftButton)
    QTest.keyClicks(search.edit, "su")
    QTest.keyClick(search.edit, Qt.Key_Enter)
    check("Enter with no highlight picks the first match", menu.name.text() == "Sunflower")
    wait_idle(win)

    # No matches.
    QTest.mouseClick(search.edit, Qt.LeftButton)
    QTest.keyClicks(search.edit, "zzz")
    check("no matches shows 'No matching flowers'", titles() == ["No matching flowers"] and search.list.isVisible())
    before = win.flower_type
    QTest.keyClick(search.edit, Qt.Key_Return)
    check("Enter with no matches does nothing", win.flower_type == before and search.edit.text() == "zzz" and not win.busy)
    QTest.keyClick(search.edit, Qt.Key_Escape)
    check("Escape closes the list", not search.list.isVisible())

    # Space while typing goes into the field, not to pause.
    search.edit.clear()
    QTest.keyClicks(search.edit, "black ")
    check("Space in the search field types a space (no pause)", search.edit.text() == "black " and not win.clock.paused)

    # Clicking a suggestion picks it.
    search.edit.clear()
    QTest.keyClicks(search.edit, "black")
    rect = search.list.visualItemRect(search.list.item(0))
    QTest.mouseClick(search.list.viewport(), Qt.LeftButton, Qt.NoModifier, rect.center())
    check("clicking a suggestion picks it", menu.name.text() == "Black-eyed Susan")
    wait_idle(win)

    # Focus leaving the field closes the list after 120 ms.
    QTest.mouseClick(search.edit, Qt.LeftButton)
    QTest.keyClicks(search.edit, "c")
    QTest.mouseClick(win.plotter, Qt.LeftButton, Qt.NoModifier, QPoint(200, 700))
    check("clicking the flowers takes focus from the field", QApplication.focusWidget() is win.canvas)
    QTest.qWait(60)
    open_at_60 = search.list.isVisible()
    QTest.qWait(150)
    check("list closes ~120 ms after focus leaves", open_at_60 and not search.list.isVisible())

    # Space with nothing focused pauses and resumes.
    QTest.keyClick(win, Qt.Key_Space)
    paused = win.clock.paused
    QTest.keyClick(win, Qt.Key_Space)
    check("Space pauses and resumes", paused and not win.clock.paused)

    # Random: always a different flower. Refresh: same flower, new bouquet.
    seen, repeats = set(), 0
    for _ in range(4):
        previous = win.flower_type
        QTest.mouseClick(menu.random_button, Qt.LeftButton)
        wait_idle(win)
        seen.add(win.flower_type)
        repeats += win.flower_type == previous
    check("Random never repeats the current flower", repeats == 0 and len(seen) == 4, f"{len(seen)} different")
    kind, points = win.flower_type, win.view.data["points"]
    QTest.mouseClick(menu.refresh_button, Qt.LeftButton)
    wait_idle(win)
    check("Refresh keeps the flower and makes a new bouquet",
          win.flower_type == kind and menu.name.text() == catalog.get(kind).title and
          (len(points) != len(win.view.data["points"]) or not np.array_equal(points, win.view.data["points"])))
    check("buttons don't keep keyboard focus after a click", QApplication.focusWidget() is not menu.random_button)

    # Mode button.
    QTest.mouseClick(menu.mode_button, Qt.LeftButton)
    check("Mode button switches to Drag 360", win.controller.mode == DRAG and
          menu._button_texts[menu.mode_button] == "Mode: Drag 360" and "360" in menu.mode_button.toolTip()
          and win.plotter.cursor().shape() == Qt.OpenHandCursor)
    QTest.mouseClick(menu.mode_button, Qt.LeftButton)
    check("Mode button switches back to Follow cursor", win.controller.mode == FOLLOW and
          menu._button_texts[menu.mode_button] == "Mode: Follow cursor")

    # Labels let clicks through to the flowers; the field and buttons don't.
    check("clicks on the flower name reach the 3D view", win.canvas.childAt(menu.name.geometry().center()) is win.plotter)
    check("clicks on the search field reach the field", win.canvas.childAt(search.edit.geometry().center()) is search.edit)

    # Follow cursor tracks the pointer over the menu too. (Simulated events only:
    # QTest.mouseMove would move the real mouse pointer.)
    controls = [menu.random_button, menu.refresh_button, menu.mode_button, search.edit, search.list.viewport()]
    check("menu controls report pointer moves", all(w.hasMouseTracking() for w in controls))
    local = QPoint(10, 10)
    QApplication.sendEvent(search.edit, QMouseEvent(QEvent.MouseMove, QPointF(local), QPointF(search.edit.mapToGlobal(local)),
                                                    Qt.NoButton, Qt.NoButton, Qt.NoModifier))
    expected_x = win.plotter.mapFromGlobal(search.edit.mapToGlobal(local)).x() / win.plotter.width() * 2 - 1
    check("pointer over the menu steers Follow cursor", abs(win.controller.target_x - expected_x) < 0.01,
          f"target {win.controller.target_x:.3f}, expected {expected_x:.3f}")

    # The header at many widths: the buttons wrap onto more rows when they don't
    # fit beside the title; nothing overlaps or runs off the edge, the title is
    # centered on the first row, and the name and search sit below the header.
    report, good, rows_seen = [], True, []
    for width in (1300, 1100, 900, 700, 600, 560, 460, 430, 400, 375, 360, 320):
        win.resize(width, 900)
        QTest.qWait(150)
        menu.layout()
        boxes = [b.geometry() for b in menu.buttons]
        title = menu.title.geometry()
        cw = win.canvas.width()
        overlap = any(a.intersects(b) for i, a in enumerate(boxes) for b in boxes[i + 1:]) or \
            any(b.intersects(title) for b in boxes)
        past = max(b.x() + b.width() for b in boxes) - (cw - (16 if cw <= 600 else 28))
        rows = len({b.y() + b.height() // 2 for b in boxes})
        bottom = max(b.y() + b.height() for b in boxes + [title])
        first = min(b.y() + b.height() / 2 for b in boxes)
        centered = abs(title.y() + title.height() / 2 - first) <= 1
        name_gap = menu.name.geometry().y() - bottom
        search_gap = search.edit.geometry().y() - (menu.description.geometry().y() + menu.description.geometry().height())
        ok = not overlap and past <= 0 and centered and name_gap >= 4 and search_gap >= 4
        good &= ok
        rows_seen.append(rows)
        report.append(f"{width}: {rows} row{'s' if rows > 1 else ''}{'' if ok else ' BAD'}")
    check("the header wraps onto more rows when narrow; nothing overlaps; the name and search move down",
          good and rows_seen[0] == 1 and rows_seen[-1] > 2, ", ".join(report))
    win.resize(910, 1132)
    QTest.qWait(150)

    if args.save:
        from checks.window_capture import capture_window
        QTest.keyClicks(search.edit, "d")
        search.set_active(2)
        QTest.qWait(300)
        capture_window(win).save(os.path.join(args.save, "menu_final.png"))

    print("ALL PASS" if all(results) else f"{results.count(False)} FAILED", flush=True)
    win.close()
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
