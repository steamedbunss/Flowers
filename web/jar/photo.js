// The Jar's Photo: the path tracer three-gpu-pathtracer follows the light of the moment through the room, the glass and
// the leaves, many paths for every pixel, until the picture is clean. It is downloaded the first time a photo is taken. What it is
// taken of: web/jar/photo_scene.js.
const JAR_LIBS = { 'three': THREE_URL, 'three/examples/jsm/': 'https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/', 'three-mesh-bvh': 'https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.9.18/build/index.module.js',
                   'three-gpu-pathtracer': 'https://cdn.jsdelivr.net/npm/three-gpu-pathtracer@0.0.28/build/index.module.js' };   // (its last version for WebGL; the next ones need WebGPU, which many browsers don't have)
{ const map = document.createElement('script'); map.type = 'importmap'; map.textContent = JSON.stringify({ imports: JAR_LIBS }); document.head.append(map); }

// The light around: outside the window the view (its light, and how bright it is seen), behind the camera the room.
function jarSurroundings(T, renderer, room, wide) {
  const W = wide, H = wide / 2, V = room.view, w = 832, h = 448, target = new T.WebGLRenderTarget(w, h, { type: T.FloatType }), eye = new T.OrthographicCamera(-13, 13, 7, -7, 0.1, 10), was = renderer.getRenderTarget(), LAYER = 4;
  eye.position.set(0, 2, V.position.z + 5); eye.layers.set(LAYER); eye.updateMatrixWorld(); V.layers.enable(LAYER);
  renderer.setRenderTarget(target); renderer.clear(); renderer.render(room.scene, eye); const out = new Float32Array(4 * w * h); renderer.readRenderTargetPixels(target, 0, 0, w, h, out); renderer.setRenderTarget(was); V.layers.disable(LAYER); target.dispose();
  const hall = room.roams ? jarHallAround(T, renderer, room, W, H) : null, L = room.lights, from = room.camera.position, light = new Float32Array(4 * W * H), seen = new Float32Array(4 * W * H), c3 = (c, k) => [c.r * k, c.g * k, c.b * k];
  const up = c3(L.room.color, L.room.intensity / Math.PI), low = c3(L.room.groundColor, L.room.intensity / Math.PI), front = c3(L.front.color, L.front.intensity), F = JAR_BRIGHT, day = L.sky.intensity / 8.5;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = ((j + 0.5) / H - 0.5) * Math.PI, u = ((i + 0.5) / W - 0.5) * 2 * Math.PI, y = Math.sin(v), x = Math.cos(v) * Math.cos(u), z = Math.cos(v) * Math.sin(u), o = 4 * (j * W + i); let c, s;
    if (z < -0.02) {
      const t = (V.position.z - from.z) / z, px = from.x + x * t, py = from.y + y * t, a = Math.min(w - 1, Math.max(0, Math.floor((px + 13) / 26 * w))), b = Math.min(h - 1, Math.max(0, Math.floor((py + 5) / 14 * h))), q = 4 * (b * w + a);
      s = [out[q] * 1.5, out[q + 1] * 1.5, out[q + 2] * 1.5]; c = s.map(k => k * 7);
    } else {
      const k = x * F[0] + y * F[1] + z * F[2], soft = smooth01(0.90, 0.985, k), patch = smooth01(1.1, 0.6, Math.abs(x / z + 0.9) / 0.35) * smooth01(1.1, 0.6, Math.abs(y / z - 0.62) / 0.3) * (z > 0.15 ? 1 : 0);
      c = [0, 1, 2].map(n => (low[n] + (up[n] - low[n]) * (0.5 + 0.5 * y)) * 0.8 + front[n] * 2.2 * soft + up[n] * 1.5 * patch); s = c; c = c.map((x, n) => 1.5 * x + front[n] * 4 * soft);   // (the light of a whole room, which the walls throw back and forth)
    }
    if (hall) {   // (which of the walls that way is the nearest? The window's is in the scene itself)
      const out_ = Math.min(x ? (Math.sign(x) * JAR_HALL.x - from.x) / x : 99, y > 0 ? (JAR_HALL.y - from.y) / y : 99, z > 0 ? (JAR_HALL.z - from.z) / z : 99);
      if (z >= 0 || out_ < (JAR_WALL - from.z) / z) s = [hall[o], hall[o + 1], hall[o + 2]];
    }
    light.set([...c, 1], o); seen.set([...s, 1], o);
  }
  return [light, seen].map(d => { const t = new T.DataTexture(d, W, H, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.wrapS = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; });
}

// The rest of the room (web/jar/walls.js) as seen from the camera all round, for a photo with the free camera. It is only what lies behind: the light comes from
// the light picture, which has all walls in it already.
function jarHallAround(T, renderer, room, W, H) {
  const cube = new T.WebGLCubeRenderTarget(1024, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), eye = new T.CubeCamera(0.05, 60, cube), flat = new T.WebGLRenderTarget(W, H, { type: T.FloatType, depthBuffer: false }), lights = [], out = new Float32Array(4 * W * H);
  room.scene.traverse(o => { if (o.isLight && !o.layers.isEnabled(JAR_HALL_LAYER)) { lights.push(o); o.layers.enable(JAR_HALL_LAYER); } });
  eye.position.copy(room.camera.position); eye.layers.set(JAR_HALL_LAYER); eye.children.forEach(c => c.layers.set(JAR_HALL_LAYER)); const was = renderer.getRenderTarget(), film = renderer.toneMapping; renderer.toneMapping = T.NoToneMapping; eye.update(renderer, room.scene);
  const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { uCube: { value: cube.texture }, uSize: { value: new T.Vector2(W, H) } }, vertexShader: JAR_FLAT_V, depthTest: false, depthWrite: false, toneMapped: false,
    fragmentShader: 'uniform samplerCube uCube; uniform vec2 uSize; void main(){ vec2 a = (gl_FragCoord.xy / uSize - .5) * vec2(6.2831853, 3.1415927); gl_FragColor = vec4(textureLod(uCube, vec3(cos(a.y) * cos(a.x), sin(a.y), cos(a.y) * sin(a.x)), 0.).rgb, 1.); }' })); sheet.frustumCulled = false;
  renderer.setRenderTarget(flat); renderer.render(sheet, new T.Camera()); renderer.readRenderTargetPixels(flat, 0, 0, W, H, out); renderer.setRenderTarget(was); renderer.toneMapping = film;
  for (const o of lights) o.layers.disable(JAR_HALL_LAYER); for (const o of [cube, flat, sheet.geometry, sheet.material]) o.dispose(); return out;
}

// How much of the search for light goes to the window, to the bright side of the room and to the half of the room behind the camera (a little is left for
// everywhere): by how much light each gives in the middle of the room.
const JAR_BRIGHT = [-0.3272, 0.5243, 0.7864];
function jarAims({ data, width: w, height: h }, gap) {
  const got = [0, 0, 0], W = JAR_WINDOW;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = ((j + 0.5) / h - 0.5) * Math.PI, u = ((i + 0.5) / w - 0.5) * 2 * Math.PI, y = Math.sin(v), x = Math.cos(v) * Math.cos(u), z = Math.cos(v) * Math.sin(u), o = 4 * (j * w + i), lum = (0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) * Math.cos(v);
    if (z > 0) got[x * JAR_BRIGHT[0] + y * JAR_BRIGHT[1] + z * JAR_BRIGHT[2] > 0.9 ? 1 : 2] += lum;
    else { const t = (JAR_WALL - 0.3) / z, py = 0.4 + y * t; if (Math.abs(x * t) < W.w / 2 && py > W.y0 && py < W.y1) got[0] += lum * Math.max(gap, 0.1); }
  }
  const all = got[0] + got[1] + got[2]; return got.map(g => 0.08 + 0.7 * g / all);
}

// The scene with its lights and the lens, ready for the light to be followed. of: the page's own renderer, which paints what is outside the window
function jarPhotoShoot(T, lib, renderer, of, room, detail) {   // detail: {sky: the light picture's width, glass: how finely the glass is turned, bounces}
  const made = makeJarPhotoScene(T, room, detail), { scene } = made, L = room.lights, sky = jarSurroundings(T, of, room, detail.sky);
  [scene.environment, scene.background] = sky;
  if (L.sun.visible) { const s = new lib.PhysicalSpotLight(L.sun.color, L.sun.intensity * 0.7, 0, 0.17, 0, 0); s.radius = 0.42; s.position.copy(L.sun.position).sub(L.sun.target.position).normalize().multiplyScalar(60); s.target.position.set(0, 0.4, 0.3); scene.add(s, s.target); }
  if (L.lamp.intensity > 0.05) { const s = new lib.ShapedAreaLight(L.lamp.color, L.lamp.intensity * 16, 0.36, 0.36); s.isCircular = true; s.position.copy(L.lamp.position); s.lookAt(0, 0.4, 0); scene.add(s); }
  if (L.desk.intensity > 0.05) { const s = new lib.ShapedAreaLight(L.desk.color, L.desk.intensity / (Math.PI * JAR_DESK_R ** 2), 2 * JAR_DESK_R, 2 * JAR_DESK_R); s.isCircular = true; s.position.copy(L.desk.position); s.lookAt(...JAR_DESK_AIM); scene.add(s); }
  const camera = new lib.PhysicalCamera(); T.PerspectiveCamera.prototype.copy.call(camera, room.camera); { const { at, open } = jarStopped(room.camera); camera.bokehSize = 1000 * open; camera.focusDistance = at; }   // (web/jar/picture.js)
  const tracer = new lib.WebGLPathTracer(renderer);
  Object.assign(tracer, { bounces: detail.bounces, transmissiveBounces: 14, filterGlossyFactor: 0, renderDelay: 0, minSamples: 0, fadeDuration: 0, rasterizeScene: false, dynamicLowRes: false, renderToCanvas: false });
  tracer.textureSize.set(detail.texture, detail.texture);
  // (Its shader takes powers of numbers below 0, which some graphics cards don't allow: where light leaves the glass, all went black.)
  const M = tracer._pathTracer.material; M.fragmentShader = M.fragmentShader.replace('pow( ( 1.0 - eta ) / ( 1.0 + eta ), 2.0 )', 'pow( abs( ( 1.0 - eta ) / ( 1.0 + eta ) ), 2.0 )').replaceAll('pow( 1.0 - cosine, 5.0 )', 'pow( max( 1.0 - cosine, 0.0 ), 5.0 )')
    .replace('gl_FragColor.a *= opacity;', 'gl_FragColor.rgb *= min( 1.0, 5.0 / max( max( gl_FragColor.r, gl_FragColor.g ), max( gl_FragColor.b, 1e-4 ) ) ); gl_FragColor.a *= opacity;');   // (and no single path counts for too much: those that find the sun by chance would stay as specks)
  // A jar is hard for it: it finds the window's light through the glass only by chance, counts about half of it, and holds a leaf for dim glass. So it is taught
  // three things. A leaf throws light back and lets light through, spread to all sides and yellower, from the sun, too. The light of the window and the lamp is
  // asked for straight through the glass (which bends it only a little, being thin). And what finds it by chance on that way then doesn't count a second time.
  const LEAF = '( surf.transmission > 0.0 && surf.transmission < 0.99 )', below = d => [`dot( surf.faceNormal, ${d} ) < 0.0;`, `dot( surf.faceNormal, ${d} ) < 0.0 && ! ${LEAF}${d === 'envDirection' ? ' || surf.transmission > 0.99' : ''};`];
  // And what it sends to look for light goes where light comes from: to the window, not to the wall around it; to the bright side of the room behind the camera;
  // and to the rest of the room.
  const num = x => x.toFixed(4), W = JAR_WINDOW, front = num(JAR_WALL + 0.02), [win, side, half] = jarAims(sky[0].image, room.light.uGap.value), AIM = `
    vec3 aimAt( vec3 o, vec4 r ) {   // r.x says where to, r.yz which way there
      if ( r.x < ${num(win)} ) return normalize( vec3( ( r.y - 0.5 ) * ${num(W.w)}, mix( ${num(W.y0)}, ${num(W.y1)}, r.z ), ${num(JAR_WALL)} ) - o );
      bool lobe = r.x < ${num(win + side)}; float c = lobe ? 1.0 - 0.1 * r.y : r.x < ${num(win + side + half)} ? r.y : 2.0 * r.y - 1.0, s = sqrt( max( 0.0, 1.0 - c * c ) ), a = 2.0 * PI * r.z;
      if ( ! lobe ) return vec3( s * cos( a ), s * sin( a ), c );
      vec3 n = vec3( ${JAR_BRIGHT.map(num).join(', ')} ), t = normalize( cross( vec3( 0.0, 1.0, 0.0 ), n ) ); return normalize( n * c + ( t * cos( a ) + cross( n, t ) * sin( a ) ) * s );
    }
    float aimPdf( vec3 o, vec3 d ) {
      float t = d.z < - 1e-4 ? ( ${num(JAR_WALL)} - o.z ) / d.z : - 1.0; vec3 q = o + d * t; bool on = t > 0.0 && abs( q.x ) < ${num(W.w / 2)} && q.y > ${num(W.y0)} && q.y < ${num(W.y1)};
      return ( on ? ${num(win)} * t * t / ( - d.z * ${num(W.w * (W.y1 - W.y0))} ) : 0.0 ) + ( dot( d, vec3( ${JAR_BRIGHT.map(num).join(', ')} ) ) > 0.9 ? ${num(side / 0.1)} / ( 2.0 * PI ) : 0.0 ) + ( d.z > 0.0 ? ${num(half)} / ( 2.0 * PI ) : 0.0 ) + ${num(1 - win - side - half)} / ( 4.0 * PI );
    }
`;
  for (const [from, to] of [
    ['float envPdf = sampleEquirectProbability( rand2( 7 ), envColor, envDirection );', `bool inside = rayOrigin.z > ${front}; float envPdf = sampleEquirectProbability( rand2( 7 ), envColor, envDirection );`],
    ['envDirection = invEnvRotation3x3 * envDirection;', 'envDirection = invEnvRotation3x3 * envDirection; if ( inside ) { envDirection = aimAt( rayOrigin, vec4( rand( 17 ), rand2( 18 ), 0.0 ) ); envColor = sampleEquirectColor( envMapInfo.map, envRotation3x3 * envDirection ); envPdf = aimPdf( rayOrigin, envDirection ); }'],
    ['float envPdf = sampleEquirect( envRotation3x3 * ray.direction, envColor );', `float envPdf = sampleEquirect( envRotation3x3 * ray.direction, envColor ); if ( ray.origin.z > ${front} ) envPdf = aimPdf( ray.origin, ray.direction );`],
    ['float transFactor = ( 1.0 - surf.transmission );', 'float transFactor = surf.transmission > 0.99 ? 0.0 : 1.0;'], ['color *= 1.0 - surf.transmission;', ''],
    ['tpdf = transmissionEval( wo, wi, halfVector, surf, color );', 'if ( surf.transmission > 0.99 ) tpdf = transmissionEval( wo, wi, halfVector, surf, color ); else { tpdf = - wi.z / PI; color = surf.transmission * surf.color * vec3( 1.24, 1.05, 0.31 ) * tpdf; }'],
    ['wi = transmissionDirection( wo, surf );', 'wi = surf.transmission > 0.99 ? transmissionDirection( wo, surf ) : - diffuseDirection( wo, surf );'],
    ['float totalWeight = diffuseWeight + specularWeight + transmissionWeight + clearcoatWeight;', 'if ( transmission > 0.0 && transmission < 0.99 ) { diffuseWeight = 0.42; specularWeight = 0.20; transmissionWeight = 0.38; } float totalWeight = diffuseWeight + specularWeight + transmissionWeight + clearcoatWeight;'],
    ['surf.frontFace = surfaceHit.side == 1.0 || transmission == 0.0;', 'surf.frontFace = surfaceHit.side == 1.0 || transmission < 0.99;'],   // (a leaf's back is not the inside of a solid piece, where light can't get out)
    ['bool attenuateHit(', AIM + 'bool byWay = false; bool attenuateHit('], ['vec3 attenuatedColor;', 'vec3 attenuatedColor; byWay = false;'],   // (byWay: there was glass on the way; what each of its faces mirrors is lost)
    ['float transmissionFactor = ( 1.0 - metalness ) * transmission;', 'float transmissionFactor = 0.0; if ( transmission > 0.99 ) { transmissionFactor = 1.0; byWay = true; color *= 0.96 - 0.96 * pow( 1.0 - abs( dot( ray.direction, surfaceHit.faceNormal ) ), 5.0 ); }'],
    below('lightRec.direction'), below('envDirection'), ['lightRay.origin = rayOrigin;', `lightRay.origin = rayOrigin + lightRec.direction * ( ${LEAF} ? 6e-4 : 0.0 );`], ['envRay.origin = rayOrigin;', `envRay.origin = rayOrigin + envDirection * ( ${LEAF} ? 6e-4 : 0.0 );`],
    [': misHeuristic( lightPdf, lightMaterialPdf );', ': byWay ? 1.0 : misHeuristic( lightPdf, lightMaterialPdf );'], ['float misWeight = misHeuristic( envPdf, envMaterialPdf );', 'float misWeight = byWay ? 1.0 : misHeuristic( envPdf, envMaterialPdf );'],
    ['ScatterRecord scatterRec;', 'ScatterRecord scatterRec; bool byGlass = false, thrown = false;'],   // (byGlass: its last way was through glass; thrown: it has been thrown back by something before)
    ['state.throughputColor *= scatterRec.color / scatterRec.pdf;', 'state.throughputColor *= scatterRec.color / scatterRec.pdf; byGlass = surf.transmission > 0.99; if ( ! byGlass ) { thrown = true; state.transmissiveRay = false; }'],
    ['float misWeight = misHeuristic( scatterRec.pdf, envPdf );', 'float misWeight = byGlass ? ( thrown ? 0.0 : 1.0 ) : misHeuristic( scatterRec.pdf, envPdf );'],
    ['float misWeight = misHeuristic( scatterRec.pdf, lightRec.pdf / lightsDenom );', 'float misWeight = byGlass ? ( thrown ? 0.0 : 1.0 ) : misHeuristic( scatterRec.pdf, lightRec.pdf / lightsDenom );']]) {
    if (!M.fragmentShader.includes(from)) console.warn('The path tracer is another than the one the Photo was made for:', from); M.fragmentShader = M.fragmentShader.replaceAll(from, to);
  }
  M.needsUpdate = true;
  tracer.setScene(scene, camera);
  return { tracer, dispose() { tracer.dispose(); made.dispose(); for (const t of sky) t.dispose(); } };
}

// The picture so far, on the page. It is grainy for long, and the page's own picture of the same view is not: that one tells where the edges are, the
// veins and the grain of the wood. Around each point the light is taken to follow it, brighter or darker, warmer or cooler (a plane laid through some
// hundred points); where the two differ, at the glass for one, only points that look alike in the photo count. All its light is the photo's own.
const JAR_DEVELOP = {
  shown: `
uniform sampler2D uPicture; uniform float uExposure;   // as the eye sees it; a lone bright point, from a path that found the sun by chance, no brighter than the second brightest around it
vec3 at(ivec2 p){ return max(texelFetch(uPicture, clamp(p, ivec2(0), textureSize(uPicture, 0) - 1), 0).rgb, 0.); }
vec3 film(vec3 c){   // (ACES, as in web/jar/picture.js)
  const mat3 a = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
  c = a * (c * uExposure / .6); c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(b * c, 0., 1.);
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec3 one = vec3(0.), two = vec3(0.);
  for (int i = 0; i < 9; i++) if (i != 4) { vec3 o = at(p + ivec2(i % 3 - 1, i / 3 - 1)); two = max(two, min(one, o)); one = max(one, o); }
  vec3 c = film(min(at(p), two * 1.1 + .003)); gl_FragColor = vec4(mix(12.92 * c, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)), 1.);
}`,
  soft: `
uniform sampler2D uShown;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), most = textureSize(uShown, 0) - 1; vec3 sum = vec3(0.); float all = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { float w = exp(-float(x * x + y * y) / 5.); sum += texelFetch(uShown, clamp(p + ivec2(x, y), ivec2(0), most), 0).rgb * w; all += w; }
  gl_FragColor = vec4(sum / all, 1.);
}`,
  clean: `
uniform sampler2D uShown, uSoft, uLive; uniform float uGrain;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(uShown, 0), most = size - 1; vec3 own = texelFetch(uSoft, p, 0).rgb, g0 = texture2D(uLive, (vec2(p) + .5) / vec2(size)).rgb, mg = vec3(0.), mc = vec3(0.); mat3 gg = mat3(0.), cg = mat3(0.); float all = 0.;
  for (int y = -6; y <= 6; y++) for (int x = -6; x <= 6; x++) {
    ivec2 q = clamp(p + ivec2(x, y), ivec2(0), most); vec3 d = texelFetch(uSoft, q, 0).rgb - own, g = texture2D(uLive, (vec2(q) + .5) / vec2(size)).rgb - g0, c = texelFetch(uShown, q, 0).rgb;
    float w = exp(-float(x * x + y * y) / 18. - dot(d, d) / (uGrain * uGrain) - dot(g, g) * 6.); mg += g * w; mc += c * w; gg += outerProduct(g, g) * w; cg += outerProduct(c, g) * w; all += w;
  }
  mg /= all; mc /= all; gg = gg / all - outerProduct(mg, mg); cg = cg / all - outerProduct(mc, mg); for (int i = 0; i < 3; i++) gg[i][i] += .0006;
  gl_FragColor = vec4(clamp(mc - cg * inverse(gg) * mg, 0., 1.), 1.);
}` };
function jarDeveloper(T, renderer, live) {   // live: a canvas with the page's own picture
  const w = renderer.domElement.width, h = renderer.domElement.height, U = { uPicture: { value: null }, uExposure: { value: renderer.toneMappingExposure }, uShown: { value: null }, uSoft: { value: null }, uLive: { value: new T.CanvasTexture(live) }, uGrain: { value: 1 } }, plain = U.uLive.value; plain.generateMipmaps = false; plain.minFilter = plain.magFilter = T.LinearFilter;
  const looks = Object.fromEntries(Object.entries(JAR_DEVELOP).map(([k, fragmentShader]) => [k, new T.ShaderMaterial({ uniforms: U, vertexShader: JAR_FLAT_V, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false })])), sheet = new T.Mesh(new T.PlaneGeometry(2, 2)), eye = new T.Camera(); sheet.frustumCulled = false;
  const [shown, soft] = [0, 1].map(() => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter })), draw = (look, to) => { sheet.material = look; renderer.setRenderTarget(to); renderer.render(sheet, eye); };
  return {
    show(picture, passes) { U.uPicture.value = picture; U.uGrain.value = 0.55 / Math.sqrt(passes) + 0.018; draw(looks.shown, shown); U.uShown.value = shown.texture; draw(looks.soft, soft); U.uSoft.value = soft.texture; draw(looks.clean, null); U.uShown.value = U.uSoft.value = null; },
    dispose() { for (const o of [...Object.values(looks), sheet.geometry, shown, soft, plain]) o.dispose(); },
  };
}

// Taking one: everything else rests meanwhile. It stops by itself when the picture is clean; it can be saved at any moment.
const jarShot = document.getElementById('jarShot'), jarShotEl = Object.fromEntries(['Says', 'Bar', 'Save', 'Close'].map(k => [k.toLowerCase(), document.getElementById('jarShot' + k)]));
const jarPhotoSays = (text, share = null) => { setJarText(jarShotEl.says, text); jarShotEl.bar.style.width = (share === null ? 0 : 100 * clamp(share)) + '%'; };
// Waits until the graphics card has done what it was given, for how many milliseconds: more on top of that would pile up, until the browser takes the card away.
async function jarCardDone(gl) {
  const begun = performance.now(), done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  do await new Promise(go => setTimeout(go, 3)); while (!gl.isContextLost() && gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED);
  gl.deleteSync(done); return performance.now() - begun;
}
const jarNextFrame = () => new Promise(done => { let once = false; const go = () => { if (!once) { once = true; done(); } }; requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 400); });   // (a hidden page draws no frames)
async function takeJarPhoto() {
  restJar();
  if (jar.photo || !jar.room || jar.clock < JAR_LONG || play !== 'jar') return;
  const phone = Math.min(innerWidth, innerHeight) <= 600, shot = jar.photo = { passes: 0, goal: phone ? 120 : 160, done: false, picture: null, renderer: null, shoot: null, bath: null, dead: false };
  const detail = phone ? { sky: 512, glass: 96, texture: 512, bounces: 5, most: 0.55e6, leaf: { around: 12, rings: 2, along: 6, across: 3, nerve: [8, 4], tear: 7, scales: 6, tuft: 9, fat: [7, 10], shoot: [5, 5, 3], pearl: [8, 6], knob: [5, 11, 2] } } : { sky: 1024, glass: 160, texture: 1024, bounces: 7, most: 1.5e6, leaf: { around: 24, rings: 2, along: 10, across: 4, nerve: [14, 6], tear: 9, scales: 10, tuft: 16, fat: [11, 14], shoot: [6, 6, 4], pearl: [12, 9], knob: [6, 16, 3] } };
  endJarDrag(); closeJarCard(); hideJarLabels(); document.body.classList.add('jar-photo'); jarShot.hidden = false; jarShotEl.save.disabled = true; jarShotEl.close.focus({ preventScroll: true });
  jarPhotoSays('Getting the camera ready\u2026'); const live = document.createElement('canvas'); live.width = jarCanvas.width; live.height = jarCanvas.height; jar.room.vessel.light(null, 0); jar.picture.again(); live.getContext('2d').drawImage(jarCanvas, 0, 0);   // (the page's own picture, with nothing lit up)
  try {
    const [T, lib] = await Promise.all([import('three'), import('three-gpu-pathtracer')]).catch(e => { throw new Error('its drawing code did not download (' + (e.message || e) + ')'); });
    if (shot.dead) return;
    const canvas = document.createElement('canvas'), picture = document.createElement('canvas'), ink = picture.getContext('2d'), width = innerWidth, height = innerHeight, scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(detail.most / (width * height)));
    canvas.addEventListener('webglcontextlost', () => { if (!shot.dead) jarPhotoFailed(shot, new Error('the graphics card gave up')); });
    const renderer = shot.renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' }), gl = renderer.getContext();
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('the graphics card can\u2019t add up light finely enough');
    renderer.setPixelRatio(scale); renderer.setSize(width, height, false); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.debug.checkShaderErrors = false;
    jarPhotoSays('Measuring every leaf\u2026'); await jarNextFrame(); await jarNextFrame(); if (shot.dead) return;
    const { tracer } = shot.shoot = jarPhotoShoot(T, lib, renderer, jar.renderer, jar.room, detail);
    const bath = shot.bath = jarDeveloper(T, renderer, live);
    let tiles = phone ? 8 : 6, slowest = 0, took = 0, pieces = 0, shown = 0; const begun = performance.now(); picture.width = canvas.width; picture.height = canvas.height; tracer.tiles.set(tiles, tiles);   // (each pass is drawn in so many by so many pieces)
    const develop = () => {
      bath.show(tracer.target.texture, Math.max(1, tracer.samples)); ink.drawImage(canvas, 0, 0); shown = performance.now();   // (onto a plain canvas, which stays when the graphics card doesn't)
      if (!shot.picture) { shot.picture = picture; jarShot.prepend(picture); jarShotEl.save.disabled = false; }
    };
    while (!shot.dead && !shot.done) {
      const before = Math.floor(tracer.samples + 1e-6); tracer.renderSample(); const ms = await jarCardDone(renderer.getContext()); if (shot.dead) return; slowest = Math.max(slowest, ms); took += ms; pieces++;
      const now = performance.now(), n = tracer.samples, passed = Math.floor(n + 1e-6);
      if (passed > before) {   // (a pass is done: the next in larger or smaller pieces, so that the page still answers)
        shot.passes = passed; const usual = took / pieces; if ((usual > 170 || slowest > 900) && tiles < 12) tiles++; else if (usual < 90 && slowest < 400 && tiles > 1) tiles--; tracer.tiles.set(tiles, tiles); slowest = took = pieces = 0;
        shot.done = passed >= shot.goal || (now - begun > 300000 && passed >= 40);
        if (passed < 6 || shot.done || now - shown > 2500) { develop(); await jarCardDone(renderer.getContext()); if (shot.dead) return; }
      }
      const share = clamp(Math.max(n / shot.goal, passed >= 40 ? (now - begun) / 300000 : 0)), left = share > 0.04 ? Math.ceil((now - begun) / share * (1 - share) / 15000) * 15 : null;
      jarPhotoSays(shot.done ? 'Done' : n < 1 ? 'Following the light\u2026' : left === null ? 'Developing' : `Developing \u00b7 about ${left >= 90 ? Math.round(left / 60) + ' min' : left + ' s'} left`, share);
    }
  } catch (e) { if (!shot.dead) jarPhotoFailed(shot, e); }
}
function jarPhotoFailed(shot, e) {
  console.error('The Photo could not be taken:', e); const { picture } = shot; clearJarPhoto(shot);
  if (picture) { shot.picture = picture; jarShot.prepend(picture); jarPhotoSays('The graphics card gave up. This is how far it came.'); }
  else { jarPhotoSays(`No photo here: ${e.message || e}.`); jarShotEl.save.disabled = true; }
}
function clearJarPhoto(shot) {
  shot.dead = true; const { shoot, bath, renderer, picture } = shot;
  try { if (shoot) shoot.dispose(); if (bath) bath.dispose(); if (renderer) { renderer.dispose(); renderer.forceContextLoss(); } } catch (e) { console.warn('The Photo was not cleared away wholly:', e); }
  if (picture) picture.remove(); shot.shoot = shot.bath = shot.renderer = shot.picture = null;
}
function closeJarPhoto() {
  const shot = jar.photo; if (!shot) return;
  clearJarPhoto(shot); jar.photo = null;
  if (!jar.room) { if (jarCanvas.getContext('webgl2').isContextLost()) { saveState(); location.reload(); return; } loadJarRoom(); }   // (the page's own pictures went with the card)
  jar.last = performance.now(); jar.feels = JAR_SPIN.still(jar.turn);
  jarShot.hidden = true; document.body.classList.remove('jar-photo'); if (play === 'jar') document.getElementById('jarPhoto').focus({ preventScroll: true });
}
function saveJarPhoto() {
  const shot = jar.photo; if (!shot || !shot.picture) return;
  shot.picture.toBlob(blob => {
    if (!blob) return; const a = document.createElement('a'), url = URL.createObjectURL(blob), d = new Date(), two = x => String(x).padStart(2, '0');
    a.href = url; a.download = `jar-garden-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, 'image/png');
}
document.getElementById('jarPhoto').addEventListener('click', takeJarPhoto);
jarShotEl.save.addEventListener('click', saveJarPhoto); jarShotEl.close.addEventListener('click', closeJarPhoto);
addEventListener('keydown', e => {   // (the page's other keys rest, too)
  if (!jar.photo) return;
  if (e.key === 'Escape') { e.preventDefault(); closeJarPhoto(); }
  if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === jarShotEl.close && !jarShotEl.save.disabled ? jarShotEl.save : jarShotEl.close).focus(); }
  e.stopPropagation();
}, true);
