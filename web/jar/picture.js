// How the Jar's picture is made, in three.js (T): the room and the plants are drawn with all their light, bright and dark as it is, and go through a
// lens, which keeps the whole jar sharp and lets the room behind it go soft, and a film. The near side of the jar's glass, with its fog and its drops, is drawn on its own and laid over it before the film. Where the
// graphics card is too slow for that, it gets fewer points to draw; where it can't do it, the picture is drawn at once, without a lens.
const JAR_LENS = 0.010, JAR_ON_GLASS = 6;   // how wide the lens is open (in the room's lengths); the layer of what is drawn last
const JAR_LENS_OWN = `
uniform sampler2D uPicture, uDepth; uniform vec2 uSize; uniform float uNear, uFar, uFocus, uBack, uWide; varying vec2 vUv;   // sharp from uFocus to uBack
float farAt(vec2 p){ float z = textureLod(uDepth, p, 0.).r; return uNear * uFar / (uFar - z * (uFar - uNear)); }
float blur(float d){ return clamp(uWide * max(max(uFocus - d, d - uBack), 0.) / d - .6, 0., 14.); }   // pixels`;
const JAR_BLUR_F = `${JAR_LENS_OWN}
void main(){   // (at half size) what lies out of focus, spread over as many pixels as it is out of focus
  float d = farAt(vUv), own = blur(d); vec3 sum = min(textureLod(uPicture, vUv, 1.).rgb, vec3(12.)); float all = 1.;
  if (own > .15) for (int i = 0; i < 32; i++) {
    float r = own * 1.05 * sqrt((float(i) + .6) / 32.), a = float(i) * 2.39996; vec2 p = vUv + r * vec2(cos(a), sin(a)) / uSize; float e = farAt(p), k = blur(e); if (e > d) k = min(k, own * 1.2);
    float w = smoothstep(r - 1.2, r + 1.2, k); sum += min(textureLod(uPicture, p, 1. + min(.8, own * .08)).rgb, vec3(12.)) * w; all += w;
  }
  gl_FragColor = vec4(sum / all, 1.);
}`;
const JAR_LENS_F = `${JAR_LENS_OWN}
uniform sampler2D uSoft, uFront; uniform float uExposure;   // uFront: the near glass, and how much of what is behind it is lost there
vec3 film(vec3 c){   // (ACES, as three.js's)
  const mat3 a = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
  c = a * (c * uExposure / .6); c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(b * c, 0., 1.);
}
void main(){
  float own = blur(farAt(vUv)); vec3 c = textureLod(uPicture, vUv, 0.).rgb; if (own > .3) c = mix(c, textureLod(uSoft, vUv, 0.).rgb, smoothstep(.3, 1.8, own));
  vec4 g = textureLod(uFront, vUv, 0.); c = c * (1. - min(g.a, 1.)) + g.rgb;
  gl_FragColor = vec4(film(c), 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
}`;
const JAR_DEEP_F = `${JAR_LENS_OWN}
void main(){ gl_FragDepth = textureLod(uDepth, vUv, 0.).r; gl_FragColor = vec4(0.); }`;   // (how far away everything is, for what is drawn on its own)
// How far away it is sharp: from the jar's near side to its far side, however near the viewer is. No single picture of a real lens can do that so close up;
// photographers lay several together. The Photo's lens is a real one: it is closed as far as it takes for the jar to look sharp all through, and set between.
const jarAhead = camera => { const e = camera.matrixWorld.elements, p = camera.position; return Math.max(0.3, e[8] * p.x + e[9] * (p.y - 0.36) + e[10] * p.z); };   // how far away the jar's middle is, straight ahead
const jarSharp = camera => { const far = jarAhead(camera); return { from: Math.max(0.02, far - 0.60), to: far + 0.60, wide: JAR_LENS / Math.max(0.35, far - 0.30) }; };
function jarStopped(camera) {
  const far = jarAhead(camera), a = Math.max(0.12, far - 0.45), b = far + 0.45, at = 2 * a * b / (a + b);
  return { at, open: Math.min(JAR_LENS, 0.0012 * at * 4 * Math.tan(camera.fov * Math.PI / 360) * (b + a) / (b - a)) };   // (0.0012: of the picture's height, how blurred the jar's near and far sides may be)
}

// Whether the pictures come in time, 60 a second. One that is late can be the card's fault or the page's: it is the card's if there is still a lot left to draw by then.
const JAR_FIRST = 0.8;   // how sharp it is at most until the light of a new jar is done
const JAR_AGAIN = 4000, JAR_SOON = 1500;   // milliseconds: how long it waits before it tries more points again, and when what held it up is over
const JAR_LATE = 21;   // milliseconds from one picture to the next: that was too long
function makeJarPace(gl) {
  let last = 0, asked = false;
  const it = {
    count: 0, lates: 0, slips: 0,   // how many pictures, how many of them late, and how many times that was the card's fault
    next(now) {   // now: when this picture is due
      const ms = now - last; last = now; it.count++; if (ms <= JAR_LATE || ms > 500) return; it.lates++; if (asked) return;
      asked = true; jarCardDone(gl).then(left => { asked = false; if (left > 12) it.slips++; });   // (web/jar/photo.js)
    },
  };
  return it;
}

function makeJarPicture(T, renderer, room, glow, pace) {   // glow: the stored light (web/jar/light.js)
  const { scene, camera, vessel, view } = room, gl = renderer.getContext(), able = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')), size = new T.Vector2();
  const U = { uPicture: { value: null }, uDepth: { value: null }, uSoft: { value: null }, uFront: { value: null }, uSize: { value: new T.Vector2() }, uNear: { value: camera.near }, uFar: { value: camera.far }, uFocus: { value: 1 }, uBack: { value: 2 }, uWide: { value: 0 }, uExposure: { value: renderer.toneMappingExposure } };
  const look = (fragmentShader, o) => new T.ShaderMaterial({ uniforms: U, vertexShader: JAR_FLAT_V, fragmentShader, toneMapped: false, ...o }), lens = look(JAR_LENS_F, { depthTest: false, depthWrite: false }), deep = look(JAR_DEEP_F, { depthFunc: T.AlwaysDepth, colorWrite: false }), soften = look(JAR_BLUR_F, { depthTest: false, depthWrite: false });
  const soft = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }), sheet = new T.Mesh(new T.PlaneGeometry(2, 2), lens), stage = new T.Scene(), eye = new T.Camera(); sheet.frustumCulled = false; stage.add(sheet);
  vessel.whole.traverse(o => { if (o.material && o.material.transparent && o.name !== 'jar dew' && (o.name !== 'jar tint' || !able) && (o.material.side !== T.BackSide || !able)) o.layers.set(JAR_ON_GLASS); }); scene.traverse(o => { if (o.isLight) o.layers.enable(JAR_ON_GLASS); });
  let target = null, front = null, last = null; const film = view.material.uniforms.uFilm;
  // As sharp as there is time for: with too many late pictures it draws fewer points. Later, or seen from elsewhere, it tries more again; if that is too much,
  // it waits longer the next time (but not when it was the light that took the time, and that is done). And a little less sharp while the light of a new jar is worked out: that is then done much sooner.
  let own = 1, judged = null, wait = JAR_AGAIN, changed = 0, tried = -1e9, far = 0, lit = 0;
  function judge(now) {
    if (it.apart) { judged = null; return; }
    const { count, lates, slips } = pace, away = camera.position.length(), fair = glow.done ? 2 : glow.passes > 48 ? 1 : 0; if (Math.abs(away / far - 1) > 0.15) { far = away; wait = JAR_AGAIN; } if (fair !== lit) { if (fair > lit) wait = JAR_SOON; lit = fair; }   // (fair: whether the light is well on its way, or done)
   
    if (!judged) judged = { count, lates, slips }; if (count - judged.count < 40) return;
    const late = (lates - judged.lates) / (count - judged.count), card = slips - judged.slips; judged = { count, lates, slips };
    if (late > 0.12 && card > 1 && (glow.done || glow.least)) { if (now - tried < 5000) wait = Math.min(wait * 3, 180000); own = Math.max(renderer.getPixelRatio() / it.scale > 1.4 ? 0.5 : 0.6, it.scale * 0.88); changed = now; }
    else if (own < 1 && late < 0.05 && now - changed > wait && (fair || glow.rate > 40)) { own = own > 0.85 ? 1 : own / 0.88; changed = tried = now; }
  }
  const it = {
    rich: able, apart: false,   // apart: the page is busy with something else, too: pictures that come late then don't tell anything
    get scale() { return glow.first ? Math.min(own, JAR_FIRST) : own; }, set scale(x) { own = x; },   // scale: how many of the screen's points it draws, each way
    // Gets the graphics card ready for all there is in the room, a little at a time (breath: waits for the next frame): else it would stop for a moment whenever something is seen for the first time.
    async ready(breath) {
      room.vessel.shade(renderer, scene, null); await breath();   // (the leaves' shade has to be there before anything can be drawn with it)
      const { sun } = room.lights, half = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), lit = sun.visible;
      for (const up of [false, true]) { sun.visible = up; renderer.setRenderTarget(able ? half : null); const done = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); sun.visible = lit; await done; await breath(); }   // (by night and by day)
      camera.layers.enable(JAR_HALL_LAYER); const all = [], looks = new Map(); scene.traverse(o => { all.push([o, o.visible, o.frustumCulled]); if ((o.isMesh || o.isPoints || o.isLine) && o.material.visible) looks.set(o.material, [...(looks.get(o.material) || []), o]); });
      const put = [...looks.values()]; while (put.length && !gl.isContextLost()) {
        const now = new Set(put.splice(0, 2).flat()); for (const [o] of all) { if (o.isMesh || o.isPoints || o.isLine) o.visible = now.has(o); else if (!o.isLight) o.visible = true; o.frustumCulled = false; }
        sun.visible = true; renderer.shadowMap.needsUpdate = true; it.render('ready', 0);
        for (const [o, shown, culled] of all) { o.visible = shown; o.frustumCulled = culled; } await breath();
      }
      half.dispose(); camera.layers.disable(JAR_HALL_LAYER); glow.gently();   // (none of these were timed, so it sent more and more)
    },
    // For pictures that nobody sees yet: they never come late, however much is asked of the card, so it is asked itself. Resolves once it has
    // drawn the last one, to whether that was in good time.
    async inTime() { const from = performance.now(); await jarCardDone(gl); const quick = performance.now() - from < 26; if (!quick) pace.slips++; return quick; },
    // The same for new things that come later (o: a group of them, tiny ones, where they can't be seen): resolves once they can be drawn without a stop.
    async learn(o, breath) {
      const { sun } = room.lights, half = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }); vessel.group.add(o);
      for (const up of [true, false]) { const lit = sun.visible; sun.visible = up; renderer.setRenderTarget(able ? half : null); const done = renderer.compileAsync(o, camera, scene); renderer.setRenderTarget(null); sun.visible = lit; await done; await breath(); }
      for (const m of o.children) m.visible = false; for (const m of o.children) { m.visible = true; m.layers.enable(vessel.shadeLayer); await breath(); await breath(); } vessel.group.remove(o); half.dispose();
    },
    again() { if (last) it.render(...last); },   // once more, as it was
    fresh() { own = 1; wait = JAR_AGAIN; judged = null; },   // another window: it may be quick enough there
    render(key, turn, now = null) {   // key: what the light around depends on; turn: how the jar stands; now: when it is due, or null: out of turn
      last = [key, turn]; if (now !== null) { pace.next(now); judge(now); } glow.update(key, turn); const kept = camera.layers.mask;
      if (!it.rich) { camera.layers.enable(JAR_ON_GLASS); renderer.render(scene, camera); camera.layers.mask = kept; return; }
      renderer.getDrawingBufferSize(size);
      if (!target || target.width !== size.x || target.height !== size.y) {
        if (target) { target.depthTexture.dispose(); target.dispose(); front.dispose(); } front = new T.WebGLRenderTarget(size.x, size.y, { type: T.HalfFloatType });   // (not smoothed: glass and fog have hardly any hard edges, and it took a quarter of the card's time)
        target = new T.WebGLRenderTarget(size.x, size.y, { samples: 4, type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthTexture: new T.DepthTexture(size.x, size.y, T.UnsignedIntType) }); soft.setSize(Math.max(1, size.x >> 1), Math.max(1, size.y >> 1));
      }
      if (film) film.value = renderer.toneMappingExposure; renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); if (film) film.value = 0;   // (the view outside is painted as it is to look: the film must leave it so)
      const sharp = jarSharp(camera); U.uPicture.value = target.texture; U.uDepth.value = target.depthTexture; U.uSize.value.copy(size); U.uFocus.value = sharp.from; U.uBack.value = sharp.to; U.uWide.value = sharp.wide * size.y / (2 * Math.tan(camera.fov * Math.PI / 360)) / 2;
      U.uSoft.value = null; sheet.material = soften; renderer.setRenderTarget(soft); renderer.render(stage, eye); renderer.setRenderTarget(null); U.uSoft.value = soft.texture;
      const auto = renderer.autoClear, clear = renderer.getClearAlpha(); renderer.setClearAlpha(0); renderer.setRenderTarget(front); renderer.clear(); renderer.autoClear = false; sheet.material = deep; renderer.render(stage, eye); camera.layers.set(JAR_ON_GLASS); renderer.render(scene, camera); camera.layers.mask = kept; renderer.autoClear = auto; renderer.setClearAlpha(clear);
      renderer.setRenderTarget(null); U.uFront.value = front.texture; sheet.material = lens; renderer.render(stage, eye); U.uFront.value = null;
    },
  };
  return it;
}
