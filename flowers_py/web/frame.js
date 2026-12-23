function drawScene(layer, now) {
  const scene = layer.buffers;
  gl.uniform1f(P.U.uPhase, layer.phase); gl.uniform1f(P.U.uFade, layer.tau);
  const lit = layer === cur && !change;  // only the settled bouquet lights up a part
  setHiBackdrop();
  gl.uniform1f(P.U.uHi, lit ? highlight.part : 0); gl.uniform1f(P.U.uHiAmt, lit ? highlight.amount : 0);
  // The growth clock (render/viewer.py SceneLayer.set_grow): -1 hides all that grows; the bouquet
  // itself only grows with whole-plant growth, else it is whole from the start.
  const clock = layer.growClock === null ? -1 : Math.min(layer.growClock, 1e6);
  const plant = layer.whole ? clock : 1e6;
  gl.depthMask(true); gl.uniform1f(P.U.uAlpha, 1); gl.uniform1f(P.U.uBias, 0);
  gl.uniform1f(P.U.uGrow, plant); gl.uniform1f(P.U.uGrowGlow, GROW_GLOW * growSpeed);
  const st = layer === cur ? COND.stresses.map(k => conditions.stress[k]) : [0, 0, 0, 0];  // the plant on screen is stressed
  gl.uniform4f(P.U.uStress, st[0], st[1], st[2], st[3]);
  const s2 = layer === cur ? ['hungry', 'overfed', 'wind'].map(k => conditions.stress[k]) : [0, 0, 0];
  gl.uniform4f(P.U.uStress2, s2[0], s2[1], s2[2], 0);
  gl.uniform1f(P.U.uSway, layer === cur && stakedNow() ? 0 : 1);   // a staked plant stands still
  const v = layer === cur ? vital : NO_VITAL;   // how the plant on screen fares: its life here, or Flower Sim's
  gl.uniform4f(P.U.uVital, v[0], v[1], v[2], v[3] || 0);
  const pieces = layer.pieces || NO_PIECES;  // its heads and leaves
  gl.uniform3fv(P.U.uPiv, pieces.piv); gl.uniform3fv(P.U.uAx, pieces.ax);
  bind(scene.pts); gl.drawArrays(gl.POINTS, 0, scene.pts.n);
  if (scene.roots.n) {  // hidden until they start growing
    gl.uniform1f(P.U.uRoot, 1); gl.uniform1f(P.U.uGrow, layer.rootClock ?? clock);   // (their own clock: showLife)
    bind(scene.roots);
    gl.uniform1f(P.U.uOutline, 1); gl.drawArrays(gl.POINTS, 0, scene.roots.n);  // their dark edge over the soil
    gl.uniform1f(P.U.uOutline, 0); gl.drawArrays(gl.POINTS, 0, scene.roots.n);
    gl.uniform1f(P.U.uRoot, 0);
  }

  gl.depthMask(false); gl.uniform1f(P.U.uAlpha, 0.7); gl.uniform1f(P.U.uBias, 0.004);
  gl.uniform1f(P.U.uGrow, plant);
  bind(scene.hair); gl.drawArrays(gl.LINES, 0, scene.hair.n);
}

function frameLoop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = Math.max(last, now); if (!paused) t += dt;
  pumpSceneUpload(now);
  stepChange(now);
  stepSoil(dt);  // by the clock (dt goes on while paused), like the change-over
  stepWeather(weather, paused ? 0 : dt, play === 'garden' ? windHeld : null);  // with the animation
  look = easeLook(look, lookTarget || LIGHTS.looks[timeOfDay], paused ? 0 : dt);
  let hours = 0;
  if (play === 'sim') stepSim(paused ? 0 : dt);   // Flower Sim runs the conditions, the growth and the weather
  else { hours = stepClock(paused ? 0 : dt); stepConditions(paused ? 0 : dt, weather.kind, weather.melted, soilNow(flowerType), look.temp); showConditions(); }
  updateSymptomLabels();
  if (!paused && !scrubbing && !sim) for (const layer of [cur, inc]) {  // growth runs with the animation (GROW_DONE: fully grown by then)
    if (layer && layer.growClock !== null && layer.growClock < 30 && !(layer.life && !layer.life.quick)) layer.growClock += dt * growSpeed;
  }
  stepLife(hours);   // then its days (controls.js)
  updateGrowthBar();
  if (controlMode === 'follow') {
    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    const rest = frame ? frame.rest : [0, 0];
    const targetYaw = rest[0] + Math.sin(t * 0.23) * 0.10 + mouse.x * 0.28;
    const targetPitch = rest[1] + Math.sin(t * 0.17 + 1) * 0.04 + mouse.y * 0.16;
    viewYaw += (targetYaw - viewYaw) * 0.05;
    viewPitch += (targetPitch - viewPitch) * 0.05;
  }
  const cy = Math.cos(viewYaw), sy = Math.sin(viewYaw), cx = Math.cos(viewPitch), sx = Math.sin(viewPitch);
  // R = Rx * Ry  (column-major)
  const R = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
  // The view fits the box, or the flowers alone (render/fit.py: f = min(D / half_h, D aspect / half_w),
  // camera distance D); until the style has arrived, the original page's view.
  const asp = cv.width / cv.height, fit = frame && frame.fit, D = frame ? frame.distance : 6;
  // In Flower Sim it fits above the dock (render/fit.py fit_above: the bottom simReserve of the window kept clear).
  const reserve = play === 'sim' ? simReserve : 0;
  const f = fit ? Math.min((1 - reserve) * D / fit[1], D * asp / fit[2]) : Math.min(6 / 2.0, 6 * asp / 1.8);
  const shift = fit ? fit[0] + reserve * D / f : 0.22;
  gl.depthMask(true);   // must be on, or the depth buffer is never cleared
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  drawBackdrop();
  const lightNow = lightsNow(lightsOn, lightLevel, weather.amounts.mist || 0);
  gl.uniform1f(P.U.uLamp, lightNow.lamp); gl.uniform1f(P.U.uFill, lightNow.fill); gl.uniform1f(P.U.uBounce, lightNow.bounce);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.uniformMatrix3fv(P.U.uR, false, R);
  gl.uniform1f(P.U.uT, t); gl.uniform1f(P.U.uAsp, asp);
  gl.uniform1f(P.U.uF, f); gl.uniform1f(P.U.uDist, D);
  gl.uniform1f(P.U.uShift, shift);
  gl.uniform1f(P.U.uEdge, asp * D / f);  // the right edge of the screen, in scene units
  const ps = fit ? Math.max(1.6, cv.height * f * 6 / (D * 1080)) : Math.max(1.6, Math.min(cv.height, cv.width * 1.2) / 900 * 2.5);
  gl.uniform1f(P.U.uPs, ps);
  gl.uniform1f(P.U.uHair, 1.0 + 0.45 * Math.sin(t * 0.55));
  gl.uniform1f(P.U.uGust, weather.gust); gl.uniform3fv(P.U.uLight, litNow(weather, lightNow.scene));
  gl.uniform1f(P.U.uWet, wetLook(conditions.water));  // the soil darkens with its water
  gl.uniform1f(P.U.uPuddle, clamp((conditions.water - 85) / 12)); gl.uniform1f(P.U.uCrack, clamp((22 - conditions.water) / 18));  // soggy, parched
  gl.uniform1f(P.U.uSnow, weather.snow);
  gl.uniform1f(P.U.uMulch, sim ? mulchLook(sim.active.mulch, SIM_DATA.MULCH_TIME) : 0);
  gl.uniform1f(P.U.uSalt, conditions.stress.overfed || 0);   // an overfed plant's salt crust (render/motion.py GLSL_SOIL_WEATHER)   // Flower Sim's mulch (geometry/stake.py)

  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true);
  if (frame && frame.n) {  // the box stays put while bouquets change
    gl.uniform1f(P.U.uFrame, 1); gl.uniform1f(P.U.uAlpha, 1); gl.uniform1f(P.U.uBias, 0); gl.uniform1f(P.U.uGrowGlow, GROW_GLOW);  // set before any glow is worked out (0 would make smoothstep undefined)
    gl.uniform1f(P.U.uHi, highlight.part); gl.uniform1f(P.U.uHiAmt, highlight.amount); setHiBackdrop();
    bind(frame); gl.drawArrays(gl.LINES, 0, frame.n);
    if (frame.soil.n) {  // the soil block: behind everything, so the roots always show over it
      gl.uniform1f(P.U.uFrame, 2); gl.uniform1f(P.U.uTex, 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, frame.earth); gl.uniform1i(P.U.uEarth, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, frame.soilMix !== null ? frame.earthNew : frame.earth);
      gl.uniform1i(P.U.uEarthNew, 1); gl.activeTexture(gl.TEXTURE0);
      const m = frame.soilMix === null ? 0 : frame.soilMix;
      gl.uniform1f(P.U.uSoilMix, m * m * (3 - 2 * m));
      bind(frame.soil); gl.drawArrays(gl.TRIANGLES, 0, frame.soil.n);
      gl.uniform1f(P.U.uTex, 0);
    }
    if (sim && sim.staked) {  // Flower Sim's stake (geometry/stake.py), made once
      if (!stakeBuffer) {
        const data = new Float32Array(STAKE.length / 6 * 11);
        for (let i = 0; i < STAKE.length / 6; i++) data.set(STAKE.slice(6 * i, 6 * i + 6), 11 * i);
        stakeBuffer = { b: gl.createBuffer(), n: STAKE.length / 6 };
        gl.bindBuffer(gl.ARRAY_BUFFER, stakeBuffer.b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      }
      gl.uniform1f(P.U.uFrame, 1.25); bind(stakeBuffer); gl.drawArrays(gl.TRIANGLES, 0, stakeBuffer.n);
    }
    gl.uniform1f(P.U.uFrame, 0);
  }
  if (cur) drawScene(cur, now);
  drawWeather(R, f, asp, D, shift, ps, litNow(weather, lightNow.scene));  // rain, snow, leaf bits, motes (render/weather.py)
  if (inc) {  // the arriving bouquet is drawn over the leaving one
    gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    drawScene(inc, now);
  }
  updateLabels(now, dt, f, shift, D);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
