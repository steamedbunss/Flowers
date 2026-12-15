"""Feeds a Qt widget's mouse events to a ViewController.

Installed on the 3D view widget, the filter takes the mouse events itself, so
VTK's own camera controls (drag to orbit, wheel to zoom) never see them.
Positions are Qt's logical pixels, like the web page's CSS pixels.

The part labels drawn in the view (render/label_view.py) come first: `hit`
says what is under the pointer and `click` acts on it. While the pointer is
over a label or its card, Follow cursor holds still (so the label doesn't
slide away from the pointer), and a click there doesn't start a drag.
"""
from qtpy.QtCore import QEvent, QObject, Qt

from .camera import DRAG


class MouseControls(QObject):
    """Event filter: mouse moves, left button and wheel on `widget`."""

    def __init__(self, widget, controller, hit=None, click=None):
        super().__init__(widget)
        self.widget = widget
        self.controller = controller
        self.hit = hit        # (x, y) -> what label part is there, or None
        self.click = click    # (hit) -> True if the click was a label's
        self.hover = None
        widget.setMouseTracking(True)  # moves without a button held (Follow cursor)
        widget.installEventFilter(self)
        self.refresh_cursor()

    def refresh_cursor(self):
        """Pointing hand over a label; hand cursors in Drag 360 (open, or closed
        while dragging); arrow in Follow."""
        if self.hover is not None and not self.controller.dragging:
            self.widget.setCursor(Qt.PointingHandCursor if self.hover[0] != "card" else Qt.ArrowCursor)
        elif self.controller.mode != DRAG:
            self.widget.unsetCursor()
        elif self.controller.dragging:
            self.widget.setCursor(Qt.ClosedHandCursor)
        else:
            self.widget.setCursor(Qt.OpenHandCursor)

    def _set_hover(self, hover):
        if hover != self.hover:
            self.hover = hover
            self.refresh_cursor()

    def eventFilter(self, obj, event):
        kind = event.type()
        if kind == QEvent.MouseMove:
            p = event.position()
            dragging = self.controller.dragging
            self._set_hover(self.hit(p.x(), p.y()) if self.hit and not dragging else None)
            if self.hover is None:  # over a label: hold still
                self.controller.pointer_move(p.x(), p.y(), max(1, obj.width()), max(1, obj.height()))
            return True
        if kind in (QEvent.MouseButtonPress, QEvent.MouseButtonDblClick):
            if event.button() == Qt.LeftButton:
                p = event.position()
                hit = self.hit(p.x(), p.y()) if self.hit else None
                if self.click is not None and self.click(hit):
                    self._set_hover(self.hit(p.x(), p.y()))
                    return True
                self.controller.pointer_down(p.x(), p.y())
                self.refresh_cursor()
            return True
        if kind == QEvent.MouseButtonRelease:
            if event.button() == Qt.LeftButton:
                self.controller.pointer_up()
                self.refresh_cursor()
            return True
        if kind == QEvent.Leave:
            self._set_hover(None)
            return False
        if kind == QEvent.Wheel:
            return True  # no zoom, like the web page
        return False
