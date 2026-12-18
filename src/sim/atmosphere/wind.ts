import { addScaled, cross, scale, v3, type Vec3 } from '../../util/vec3';

export const WIND_CEILING = 35_000;

function ramp(low: number, high: number, h: number): number {
  const f = Math.max(0, Math.min(1, (h - low) / (high - low)));
  return f * f * (3 - 2 * f);
}

/**
 * Synthetic fair weather for Real Earth. Body-fixed position in metres, altitude
 * above sea level, UT in seconds → body-fixed wind relative to the ground (m/s).
 * Sample the field directly so all craft, saves and predictors see the same air.
 */
export function earthWind(p: Vec3, altitude: number, ut: number): Vec3 {
  if (altitude >= WIND_CEILING) return v3();
  const up = scale(p, 1 / Math.max(1, Math.hypot(p.x, p.y, p.z)));
  // Leave both tangents scaled by cos(latitude) for a smooth polar fade.
  const east = v3(-up.y, up.x, 0);
  const north = cross(up, east);
  const boundary = ramp(0, 2000, altitude);
  const jet = ramp(2000, 11_000, altitude) * (1 - ramp(11_000, 22_000, altitude));
  const fade = 1 - ramp(22_000, WIND_CEILING, altitude);

  // Broad veering flow plus overlapping gusts. Cartesian phases stay continuous
  // across the date line. The shorter ripples weaken above the boundary layer.
  const swell = Math.sin(ut * 0.17 + (p.x - p.y) / 1700);
  const ripple = Math.sin(ut * 1.31 + (p.y + p.z) / 260);
  const gust = 0.6 * swell + (0.4 - 0.3 * boundary) * ripple;
  const along = 2.2 + 3 * boundary + 15 * jet + (0.8 + jet) * gust;
  const across = 1 - 2 * boundary + 4 * jet + 0.7 * Math.sin(ut * 0.43 + p.z / 600) - 0.3 * ripple;
  // |along| <= 22, |across| <= 4, hence speed < 23 m/s.
  return addScaled(scale(east, fade * along), north, fade * across);
}
