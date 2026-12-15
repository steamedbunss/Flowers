"""How the view fits the box: zoom and vertical shift.

Used by the app (render/viewer.py) and the browser page (web_entry.frame), so
both fit the same way. Plain NumPy, nothing else.

The view (camera on +z at distance D, scene turned by R = Rx(pitch) Ry(yaw)):
    screen = (q.x f / aspect, (q.y + shift) f) / w,   q = R p,  w = D - q.z
D is 6 without the box and 12 with it (geometry/frames.py VIEWS). At the
bouquet's depth (q.z = 0) a scene unit is f / D of the half-screen.

stage_fit(stage, distance, rest) turns each stage point (geometry/frames.py
stage: the box's corners and where the flowers reach) by every tilt up to
FIT_YAW / FIT_PITCH around the resting turn `rest` (yaw, pitch), and finds
    shift   centers the highest and lowest point on screen
    half_h  the most any point reaches above or below the middle
    half_w  the most any point reaches left or right
in scene units at the bouquet's depth (times D / w, plus a small margin).
None of that depends on the window, so the page asks for it once per style.
Then for a window of this aspect (width / height):
    f = min(D / half_h, D aspect / half_w)
"""
import math

import numpy as np

CAMERA_DISTANCE = 6.0   # without the box (the original page's)

# The tilt the fit allows for: half of the most Follow cursor turns the scene
# (render/camera.py: yaw 0.38, pitch 0.2 with the pointer in a corner and the
# idle drift at its peak), so the flowers stay large; at those extremes a
# corner of the box may touch the window's edge. And the free space kept
# around the stage.
FIT_YAW, FIT_PITCH = 0.19, 0.1
FIT_MARGIN = 0.03


def turn(yaw, pitch):
    """R = Rx(pitch) Ry(yaw), 3x3 (render/viewer.py rotation_matrix)."""
    cy, sy, cx, sx = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)
    return np.array([[cy, 0.0, sy], [sx * sy, cx, -sx * cy], [-cx * sy, sx, cx * cy]])


def project(points, yaw, pitch, aspect, f, shift, distance=CAMERA_DISTANCE):
    """Screen positions (N x 2, -1..1 is the window) of these scene points."""
    q = np.asarray(points, dtype=float).reshape(-1, 3) @ turn(yaw, pitch).T
    w = distance - q[:, 2]
    return np.stack([q[:, 0] * f / aspect / w, (q[:, 1] + shift) * f / w], axis=1)


def stage_fit(stage, distance=CAMERA_DISTANCE, rest=(0.0, 0.0)):
    """(shift, half_h, half_w) for these stage points (N x 3); see the module docstring."""
    points = np.asarray(stage, dtype=float).reshape(-1, 3)
    yaw0, pitch0 = rest
    turned = np.vstack([points @ turn(yaw0 + yaw, pitch0 + pitch).T
                        for yaw in (-FIT_YAW, 0.0, FIT_YAW) for pitch in (-FIT_PITCH, 0.0, FIT_PITCH)])
    scale = distance / (distance - turned[:, 2])
    shift = -(np.max(turned[:, 1] * scale) + np.min(turned[:, 1] * scale)) / 2
    half_h = np.max(np.abs((turned[:, 1] + shift) * scale)) * (1 + FIT_MARGIN)
    half_w = np.max(np.abs(turned[:, 0] * scale)) * (1 + FIT_MARGIN)
    return float(shift), float(half_h), float(half_w)


def fit_zoom(aspect, fit, distance=CAMERA_DISTANCE):
    """Zoom f for a window of this aspect (width / height), given stage_fit()."""
    _, half_h, half_w = fit
    return min(distance / half_h, distance * aspect / half_w)


def fit_above(aspect, fit, distance=CAMERA_DISTANCE, reserve=0.0):
    """(f, shift) that fit the stage into the window above its bottom `reserve` (a fraction of the height;
    Flower Sim's dock): the stage's half-height fills 1 - reserve, and the shift lifts its middle by
    reserve of the half-screen (at the bouquet's depth). reserve 0 is fit_zoom() and the stage's own shift."""
    shift, half_h, half_w = fit
    f = min((1.0 - reserve) * distance / half_h, distance * aspect / half_w)
    return f, shift + reserve * distance / f
