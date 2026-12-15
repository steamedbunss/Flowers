"""Capture one of our own Qt windows exactly as Windows composes it.

Uses PrintWindow with PW_RENDERFULLCONTENT on the window's own handle, so
the result contains only this window (including the OpenGL 3D view and any
widgets over it), even if other windows are on top of it. It never reads
the screen.
"""
import ctypes
from ctypes import wintypes

from PIL import Image

PW_RENDERFULLCONTENT = 0x2
_user32 = ctypes.windll.user32
_gdi32 = ctypes.windll.gdi32


class _BITMAPINFOHEADER(ctypes.Structure):
    _fields_ = [("biSize", wintypes.DWORD), ("biWidth", wintypes.LONG), ("biHeight", wintypes.LONG),
                ("biPlanes", wintypes.WORD), ("biBitCount", wintypes.WORD), ("biCompression", wintypes.DWORD),
                ("biSizeImage", wintypes.DWORD), ("biXPelsPerMeter", wintypes.LONG),
                ("biYPelsPerMeter", wintypes.LONG), ("biClrUsed", wintypes.DWORD), ("biClrImportant", wintypes.DWORD)]


def capture_window(widget):
    """PIL image of a top-level Qt widget's client area."""
    hwnd = int(widget.winId())
    rect = wintypes.RECT()
    _user32.GetClientRect(hwnd, ctypes.byref(rect))
    width, height = rect.right - rect.left, rect.bottom - rect.top
    window_dc = _user32.GetDC(hwnd)
    memory_dc = _gdi32.CreateCompatibleDC(window_dc)
    bitmap = _gdi32.CreateCompatibleBitmap(window_dc, width, height)
    _gdi32.SelectObject(memory_dc, bitmap)
    # Flag 1 = client area only; 2 = render full content (DirectX/OpenGL).
    _user32.PrintWindow(hwnd, memory_dc, PW_RENDERFULLCONTENT | 0x1)
    header = _BITMAPINFOHEADER(ctypes.sizeof(_BITMAPINFOHEADER), width, -height, 1, 32, 0, 0, 0, 0, 0, 0)
    buffer = ctypes.create_string_buffer(width * height * 4)
    _gdi32.GetDIBits(memory_dc, bitmap, 0, height, buffer, ctypes.byref(header), 0)
    _gdi32.DeleteObject(bitmap)
    _gdi32.DeleteDC(memory_dc)
    _user32.ReleaseDC(hwnd, window_dc)
    return Image.frombuffer("RGBA", (width, height), buffer, "raw", "BGRA", 0, 1).convert("RGB")
