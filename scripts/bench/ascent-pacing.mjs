// Chrome console or page.evaluate(fileContents), in a fresh profile on /?flight=stock-selene&scale=standard.
// Set the desired graphics preset and 60 fps cap, dismiss help, warm for 10 s. Keep the tab visible
// and camera untouched. This starts Launch to orbit at 1× and leaves it running after the report.
// Compare like-for-like with adaptive off first, then repeat with adaptive on to check resolution.
(async () => {
  const f = window.__flight;
  if (!f?.sceneReady || f.world.active?.mode !== 'prelaunch' || f.network || f.assist || f.paused || f.mapMode || document.hidden) {
    throw new Error('Start on a fresh, visible Selene launch pad after loading.');
  }
  const { quality, frameRateCap, adaptiveQuality } = window.__game.get().settings;
  const canvas = f.pipeline.renderer.domElement;
  const setup = { quality, frameRateCap, adaptiveQuality, width: canvas.width, height: canvas.height, dpr: devicePixelRatio };
  const phases = [1, 10, 40].map(endKm => ({ endKm, intervals: [], scales: [] }));
  const visibility = new AbortController();
  document.addEventListener('visibilitychange', () => visibility.abort(), { signal: visibility.signal });
  const deadline = performance.now() + 180000;
  let last = f.last;
  try {
    f.startAssist('orbit');
    for (const phase of phases) {
      do {
        await new Promise(requestAnimationFrame);
        if (window.__flight !== f || !f.assist || f.paused || f.mapMode || visibility.signal.aborted || performance.now() > deadline) {
          throw new Error('Ascent interrupted or timed out before 40 km.');
        }
        // FlightController.last advances only on game frames, even on a 120 Hz display capped to 60.
        if (f.last !== last) {
          phase.intervals.push(f.last - last);
          phase.scales.push(f.pipeline.effectiveRenderScale);
          last = f.last;
        }
      } while (f.lastTelemetry.altitudeTerrain < phase.endKm * 1000);
    }
  } finally {
    visibility.abort();
  }
  const round = n => +n.toFixed(2);
  const rows = phases.map(({ endKm, intervals, scales }, i) => {
    intervals.sort((a, b) => a - b);
    scales.sort((a, b) => a - b);
    const percentile = (samples, p) => round(samples[Math.ceil(samples.length * p) - 1]);
    return {
      kmAboveTerrain: (phases[i - 1]?.endKm ?? 0) + '–' + endKm,
      frames: intervals.length, fps: round(1000 * intervals.length / intervals.reduce((a, b) => a + b)),
      p50ms: percentile(intervals, .5), p95ms: percentile(intervals, .95), p99ms: percentile(intervals, .99),
      over25ms: intervals.filter(t => t > 25).length, over50ms: intervals.filter(t => t > 50).length,
      minScale: round(scales[0]), medianScale: percentile(scales, .5),
    };
  });
  console.log(setup);
  console.table(rows);
  return { setup, rows };
})()
