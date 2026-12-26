// The weather as it is drawn around the plant (render/weather.py), and how its wind leans it. What the weather is: web/shared/weather.js.
let weatherParticles = null;  // {b (buffer), sets [[name, first, count]], low, size (the box above the ground)}
gl.useProgram(P.prog);
function litNow(w, scene = [1, 1, 1]) {  // geometry/weather.py lit: the weather's light in the Light setting's, with any lightning at full strength
  const flash = w.flash > 0 ? WEATHER.flashGain * w.flash * flashAt(w.time) : 0;
  return w.light.map((v, k) => v * (scene[k] + flash));
}
function gustAt(x, y, z, g, t) {  // render/motion.py gust_offset: the wind leans the plant
  if (g <= 0) return [0, 0, 0];
  const h = Math.max(y - WEATHER.ground, 0) / WEATHER.side, w = h * h;
  const push = 0.55 + 0.30 * Math.sin(t * 1.3 + y * 0.7) + 0.15 * Math.sin(t * 3.1 + x * 2.0 + z * 1.3);
  return [g * w * WEATHER.gustLean * push, -g * w * 0.08 * push * h, g * w * WEATHER.gustSide * Math.sin(t * 2.3 + y * 1.5)];
}
function drawWeather(R, f, asp, D, shift, ps, light) {
  const wp = weatherParticles;
  if (!wp) return;
  const amounts = Object.assign({}, weather.amounts, { sun: (weather.amounts.sun || 0) * look.sun_amount });  // as bright as the time of day has it (none at night)
  const sets = wp.sets.filter(([name]) => (amounts[WEATHER.amountOf[name]] || 0) > 0.001);
  if (!sets.length) return;
  gl.useProgram(WP.prog);
  const U = WP.U, loc = WP.loc, S = 36;
  gl.uniformMatrix3fv(U.uR, false, R); gl.uniform1f(U.uT, t); gl.uniform1f(U.uF, f); gl.uniform1f(U.uAsp, asp);
  gl.uniform1f(U.uShift, shift); gl.uniform1f(U.uDist, D);
  gl.uniform1f(U.uGust, weather.gust); gl.uniform1f(U.uDrift, weather.drift);
  gl.uniform1f(U.uGloom, weather.gloom); gl.uniform3fv(U.uLight, light); gl.uniform3fv(U.uSunAt, look.sun);
  gl.uniform1f(U.uInk, lightTheme() ? 1 : 0);
  gl.uniform3fv(U.uLow, wp.low); gl.uniform3fv(U.uSize, wp.size);
  gl.bindBuffer(gl.ARRAY_BUFFER, wp.b);
  gl.enableVertexAttribArray(loc.aUnit); gl.vertexAttribPointer(loc.aUnit, 3, gl.FLOAT, false, S, 0);
  gl.enableVertexAttribArray(loc.aColW); gl.vertexAttribPointer(loc.aColW, 4, gl.FLOAT, false, S, 12);
  gl.enableVertexAttribArray(loc.aSP); gl.vertexAttribPointer(loc.aSP, 2, gl.FLOAT, false, S, 28);
  gl.depthMask(false);
  for (const [name, first, count] of sets) {
    gl.uniform1f(U.uAmt, amounts[WEATHER.amountOf[name]]);
    gl.uniform1f(U.uKind, WEATHER.shaderKind[name]);
    gl.uniform1f(U.uCloud, name === 'cloud' ? 1 : name === 'overcast' ? 2 : 0);
    gl.uniform1f(U.uPs, Math.max(1, ps * (WEATHER.pointScale[name] || 1)));
    gl.drawArrays(name === 'rain' ? gl.LINES : gl.POINTS, first, count);  // rain: a line a drop
  }
  gl.depthMask(true);
  gl.useProgram(P.prog);
}
