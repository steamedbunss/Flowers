// The last of the page: the visitor's choices from before (a reload), or Auto, then the place they were in or came for, and it runs.
setLabelsOn(!(savedState && savedState.labels === false));   // on at first
setFpsOn(!!(savedState && savedState.fps));
setWeather(savedState && WEATHER.kinds.includes(savedState.weather) ? savedState.weather : 'auto', true);   // Auto at first, like Time
if (savedState && typeof savedState.wind === 'number') windHeld = clamp(savedState.wind);
{ // Auto at first: the days go by, the plant lives. (Auto 4x was one entry before: geometry/clock.py saved_time.)
  const s = savedState || {}, was4 = s.time === 'auto4';
  clockSpeed = was4 ? 'x4' : CLOCK_DATA.speeds[s.clockSpeed] ? s.clockSpeed : CLOCK_DATA.defaultSpeed;
  setTimeOfDay(!was4 && LIGHTS.times.includes(s.time) ? s.time : 'auto', true);
}
{
  const to = openedPlace();
  if (to !== FIRST_PLACE) setPlay(to, !!savedState && savedState.play === to);   // (a link to the Jar shows its entrance; coming back to it doesn't)
}
getOthersReady();
requestAnimationFrame(frameLoop);
