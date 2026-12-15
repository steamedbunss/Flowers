"""Jobs run by the bouquet worker process.

The flower code is imported inside the jobs, not at the top: if a geometry
file has a mistake, the job fails with that error (shown in the window)
instead of the worker process dying while it starts. The app window itself
never imports the flower code.
"""


def warm_up():
    """First job: starts the process and loads the flower code if it can."""
    try:
        import geometry.scene  # noqa: F401
    except Exception:
        pass  # the build will report it
    return True


def build(flower_type, seed, soil=False):
    """The bouquet and its roots, with the stems cut at the ground; soil: also
    the picture of its soil (data["soil_texture"]; the window keeps those it has),
    or of this kind of soil (the Soil list's; data["soil_texture_kind"] says which)."""
    from geometry.frames import cut_to_opening, soil_block
    from geometry.scene import build_scene
    data = cut_to_opening(build_scene(flower_type, seed))
    if soil:
        kind = soil if isinstance(soil, str) else data["soil"]
        data["soil_texture"], data["soil_texture_kind"] = soil_block(kind)["texture"], kind
    return data


def build_frame(soil="loam"):
    """The box, its soil in this kind (catalog.py SOILS)."""
    from geometry.frames import build_frame as frame
    return frame(soil)


def soil_picture(kind):
    """A soil's picture (geometry/soil.py), built while the worker is idle: kept here too (soil_block's
    cache), so a bouquet in this soil later brings it at once."""
    from geometry.frames import soil_block
    return soil_block(kind)["texture"]
