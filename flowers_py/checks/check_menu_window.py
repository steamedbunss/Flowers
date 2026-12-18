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
    summary = menu.tree.summary()
    check("the sidebar's groups say what they are set to",
          summary == {"plant": "Growth on · 1×", "weather": "Clear", "time": "Day", "soil": "Best",
                      "light": "Normal · 4 on", "view": "Follow cursor"} and menu.sim_button.text() == "Flower Sim",
          " | ".join(f"{k}: {v}" for k, v in summary.items()))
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
        menu.tree.click("plant", "random")
        wait_idle(win)
        seen.add(win.flower_type)
        repeats += win.flower_type == previous
    check("Random never repeats the current flower", repeats == 0 and len(seen) == 4, f"{len(seen)} different")
    kind, points = win.flower_type, win.view.data["points"]
    menu.tree.click("plant", "refresh")
    wait_idle(win)
    check("Refresh keeps the flower and makes a new bouquet",
          win.flower_type == kind and menu.name.text() == catalog.get(kind).title and
          (len(points) != len(win.view.data["points"]) or not np.array_equal(points, win.view.data["points"])))

    # The View group's mode.
    menu.tree.click("view", "drag")
    check("View: Drag 360 switches the mode", win.controller.mode == DRAG and menu.current("view") == "drag"
          and menu.tree.values["view"] == "Drag 360" and win.plotter.cursor().shape() == Qt.OpenHandCursor)
    menu.tree.click("view", "drag")
    check("choosing it again keeps it", win.controller.mode == DRAG)
    menu.tree.click("view", "follow")
    check("View: Follow cursor switches back", win.controller.mode == FOLLOW and menu.current("view") == "follow")

    # Labels let clicks through to the flowers; the field and buttons don't.
    check("clicks on the flower name reach the 3D view", win.canvas.childAt(menu.name.geometry().center()) is win.plotter)
    check("clicks on the search field reach the field", win.canvas.childAt(search.edit.geometry().center()) is search.edit)

    # Follow cursor tracks the pointer over the menu too. (Simulated events only:
    # QTest.mouseMove would move the real mouse pointer.)
    controls = [menu.sim_button, menu.tree, search.edit, search.list.viewport()]
    check("menu controls report pointer moves", all(w.hasMouseTracking() for w in controls))
    local = QPoint(10, 10)
    QApplication.sendEvent(search.edit, QMouseEvent(QEvent.MouseMove, QPointF(local), QPointF(search.edit.mapToGlobal(local)),
                                                    Qt.NoButton, Qt.NoButton, Qt.NoModifier))
    expected_x = win.plotter.mapFromGlobal(search.edit.mapToGlobal(local)).x() / win.plotter.width() * 2 - 1
    check("pointer over the menu steers Follow cursor", abs(win.controller.target_x - expected_x) < 0.01,
          f"target {win.controller.target_x:.3f}, expected {expected_x:.3f}")

    # The sidebar at many sizes: its parts stack without overlapping and stay in the window, the tree
    # ends above the Conditions panel (it scrolls if it must), the flower's name stays clear of it;
    # narrow, it folds behind the Menu button and opens over the view.
    from ui.menu import NARROW
    report, good = [], True
    for width, height in ((1300, 900), (1100, 700), (900, 560), (800, 480), (700, 900), (560, 800), (375, 700)):
        win.resize(width, height)
        QTest.qWait(150)
        menu.layout()
        narrow = win.canvas.width() <= NARROW
        if narrow and not menu.drawer_open:
            folded = not menu.tree.isVisible() and menu.menu_button.isVisible()
            menu.toggle_drawer()
        else:
            folded = True
        parts = [w.geometry() for w in (menu.sim_button, search.edit, menu.tree, menu.conditions) if w.isVisible()]
        cw, ch = win.canvas.width(), win.canvas.height()
        overlap = any(a.intersects(b) for i, a in enumerate(parts) for b in parts[i + 1:])
        inside = all(r.x() >= 0 and r.y() >= 0 and r.right() < cw and r.bottom() < ch for r in parts)
        clear = narrow or not menu.name.geometry().intersects(menu.tree.geometry())
        ok = folded and not overlap and inside and clear and menu.tree.isVisible()
        good &= ok
        scrolls = menu.tree.content_h > menu.tree.height()
        report.append(f"{width}x{height}{' narrow' if narrow else ''}{' scrolls' if scrolls else ''}{'' if ok else ' BAD'}")
        if narrow:
            menu.toggle_drawer()
    check("the sidebar fits at every size (narrow: behind the Menu button)", good, ", ".join(report))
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
