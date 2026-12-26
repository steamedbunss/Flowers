"""Flower Sim's "What's happening" card, under the flower's name (top right).

    What's happening
    Roots at risk
    The soil is wetter than this plant likes ...

It shows a message of the story (geometry/story.py, which decides what is said and when) with a line down its
left side in the message's color. In a narrow window it is one line, the title, which opens when clicked. The
menu (ui/menu.py) places it; the window (ui/window.py _step_sim) gives it the message. The page's is
web/garden/story_card.js.
"""
from qtpy.QtCore import QPointF, QRectF, Qt, Signal
from qtpy.QtGui import QColor, QPainter, QPen
from qtpy.QtWidgets import QLabel, QWidget

from geometry.story import CARD_TITLE
from ui.sim_panel import GOLD, GREEN, PINK

WIDTH = 340            # its widest
PAD, PAD_Y, GAP = 14, 11, 5
LINE_H = 40            # narrow: the one line
COLORS = {"stage": GREEN, "better": GREEN, "trouble": PINK, "action": GOLD}   # the line's (else a quiet white)


def _text(parent, css, wrap=True):
    label = QLabel(parent)
    label.setStyleSheet("background: transparent; " + css)
    label.setAttribute(Qt.WA_TransparentForMouseEvents)
    label.setWordWrap(wrap)
    label.setTextFormat(Qt.PlainText)
    return label


class StoryCard(QWidget):
    resized = Signal()   # it needs another height: the menu lays out again

    def __init__(self, parent):
        super().__init__(parent)
        self.message = None
        self.narrow = False
        self.opened = False      # narrow: the text shows too
        self.small = _text(self, "color: rgba(255,255,255,0.55); font-size: 11px;", False)
        self.small.setText(CARD_TITLE)
        self.title = _text(self, "color: white; font-size: 15px; font-weight: 600;", False)
        self.text = _text(self, "color: rgba(255,255,255,0.86); font-size: 13px;")
        self.note = _text(self, "color: rgba(255,255,255,0.62); font-size: 13px;")
        self.setFocusPolicy(Qt.NoFocus)
        self.hide()

    def set_message(self, message):
        """Show this message (None: no run yet)."""
        if message is self.message:
            return
        self.message = message
        if message is not None:
            self.title.setText(message["title"])
            self.text.setText(message["text"])
            self.note.setText(message["note"])
            self.setAccessibleName(f"{CARD_TITLE}: {message['title']}. {message['text']} {message['note']}".strip())
        self.update()
        self.resized.emit()

    def place(self, right, top, room, narrow):
        """Put it with its right edge and top here, in at most this much width."""
        self.narrow = narrow
        self.setAttribute(Qt.WA_TransparentForMouseEvents, not narrow)   # wide: the view behind takes the mouse
        self.setCursor(Qt.PointingHandCursor if narrow else Qt.ArrowCursor)
        self.setFocusPolicy(Qt.TabFocus if narrow else Qt.NoFocus)
        width = room if narrow else min(WIDTH, room)
        inner = width - 2 * PAD
        whole = not narrow or self.opened
        self.small.setVisible(not narrow)
        self.text.setVisible(whole)
        self.note.setVisible(whole and bool(self.note.text()))
        title_h = self.title.sizeHint().height()
        if narrow:
            self.title.setGeometry(PAD, (LINE_H - title_h) // 2, inner - 20, title_h)
            y = LINE_H if whole else LINE_H - PAD_Y
        else:
            small_h = self.small.sizeHint().height()
            self.small.setGeometry(PAD, PAD_Y, inner, small_h)
            self.title.setGeometry(PAD, PAD_Y + small_h + 2, inner, title_h)
            y = PAD_Y + small_h + 2 + title_h + GAP
        if whole:
            for label in (self.text, self.note):
                if label.text():
                    h = label.heightForWidth(inner)
                    label.setGeometry(PAD, y, inner, h)
                    y += h + GAP
            y -= GAP
        self.setGeometry(right - width, top, width, y + PAD_Y)

    def toggle(self):
        if self.narrow:
            self.opened = not self.opened
            self.update()
            self.resized.emit()

    def mousePressEvent(self, event):
        self.toggle()
        event.accept()

    def keyPressEvent(self, event):
        if event.key() in (Qt.Key_Return, Qt.Key_Enter, Qt.Key_Space):
            self.toggle()
        else:
            super().keyPressEvent(event)

    def paintEvent(self, event):
        p = QPainter(self)
        w, h = self.width(), self.height()
        p.fillRect(self.rect(), QColor(12, 13, 17, 224 if self.narrow else 184))
        p.setPen(QPen(QColor(PINK) if self.hasFocus() else QColor(255, 255, 255, 51), 1))
        p.drawRect(QRectF(0.5, 0.5, w - 1, h - 1))
        color = COLORS.get(self.message["kind"]) if self.message else None
        p.fillRect(QRectF(0, 0, 3, h), QColor(color) if color else QColor(255, 255, 255, 115))
        if self.narrow:   # the arrow: it opens
            p.setRenderHint(QPainter.Antialiasing)
            p.setPen(QPen(QColor(255, 255, 255, 180), 1.5))
            x, y, d = w - PAD - 5, LINE_H / 2, -3 if self.opened else 3
            p.drawPolyline([QPointF(x - 5, y - d), QPointF(x, y + d), QPointF(x + 5, y - d)])
        p.end()
