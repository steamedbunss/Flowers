// Every frame: time goes on, each side does its part, and what is seen is drawn (nothing, behind the loading screen).
let t = 0, last = performance.now();
function frameLoop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)), move = paused ? 0 : dt;
  last = Math.max(last, now); t += move;
  for (const side of sides()) side.before(now, dt);
  stepWeather(weather, move, place().wind());
  look = easeLook(look, lookTarget || LIGHTS.looks[timeOfDay], move);
  const hours = stepClock(move);
  let seen = null;
  for (const side of sides()) { side.step(now, dt, hours); if (side.covers()) seen = side; }
  stepLoading();
  if (!isLoading() && seen.draw(now, dt)) countPicture(now, seen.sharp());
  requestAnimationFrame(frameLoop);
}
