/**
 * Render-only crater micro-relief for airless terrain close up (below ~4 km camera distance).
 *
 * The shared terrain mesh carries the large craters, but between ~2 km and touchdown the surface had no new
 * features at any scale: 3.8 km, 1.5 km and 200 m looked alike. Three procedural scales of small craters
 * (96, 24 and 6 m cells, at most one crater each) perturb the shading normal and brighten fresh rims/ejecta.
 * Collision terrain is unchanged.
 *
 * Cells are hashed in absolute body-fixed metres (`transpose(uBodyRot) * rel`, float32: ≤ 0.13 m error at real
 * lunar scale), not in the chunk-relative detail coordinates, so the pattern is seamless across chunks and
 * does not repeat. Each crater (rim and ejecta) stays inside its own cell, so one hash per cell and scale is
 * enough. The plane is chosen per body-fixed axis with sharp triplanar weights; only planes with weight are
 * evaluated, which is one plane almost everywhere.
 *
 * The quality tier sets how many scales run (`CRATER_SCALES`, from `terrain.craterScales`): none on Low/Medium.
 * The Sun vector in each projection carries the tangent components in xy and elevation sine in z.
 */
export const GLSL_CRATERS = /* glsl */ `
vec4 craterHash(vec2 p) {
  vec4 p4 = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p4 += dot(p4, p4.wzxy + 33.33);
  return fract((p4.xxyz + p4.yzzw) * p4.zywx);
}
// Height gradient in the plane (xy), albedo factor (z) and direct sunlight visibility (w).
vec4 craterCell(vec2 p, float S, float seed, vec3 sun) {
  vec2 cell = floor(p / S);
  vec4 h = craterHash(cell + seed);
  if (h.x > 0.66) return vec4(0.0, 0.0, 1.0, 1.0);
  float r = mix(0.09, 0.26, h.w * h.w);
  vec2 v = p / S - cell - 0.5 - (h.yz - 0.5) * (1.0 - 3.3 * r);
  float l = length(v);
  float d = l / r;
  if (d > 1.65) return vec4(0.0, 0.0, 1.0, 1.0);
  // Depth/radius 0.12–0.24 (deeper = younger): parabolic bowl, raised rim.
  float fresh = fract(h.x * 9.17 + h.w * 3.3);
  float depth = mix(0.12, 0.24, fresh);
  float rim = exp(-(d - 1.0) * (d - 1.0) * 16.0);
  float slope = (d < 1.0 ? 2.0 * d * depth : 0.0) - depth * 0.45 * 32.0 * (d - 1.0) * rim;
  vec2 g = slope * v / max(l, 1e-5);
  float bright = smoothstep(0.55, 0.95, fresh);
  // Along a chord of a parabolic bowl, the slope to the sunward rim is
  // depth times the distance from the opposite rim, in units of crater radius.
  float visibility = 1.0;
  if (d < 1.0 && sun.z < 0.6) {
    float along = dot(v / r, sun.xy);
    float reach = along + sqrt(along * along + (1.0 - d * d) * dot(sun.xy, sun.xy));
    float clearance = sun.z - depth * 1.15 * reach;
    visibility = mix(0.08, 1.0, smoothstep(-0.025, 0.025, clearance));
  }
  // Fresh ejecta brighten broken radial fans. Old bowls darken toward the floor.
  vec2 dir = v / max(l, 1e-5);
  float fan = dot(dir, h.yz * 2.0 - 1.0);
  float rays = 1.0 - smoothstep(0.0, 0.35, abs(fract(fan * 3.0) - 0.5));
  float ejecta = smoothstep(0.8, 1.0, d) * (1.0 - smoothstep(1.0, 1.65, d));
  float albedo = 1.0 + bright * (0.28 * rim + (0.08 + 0.23 * rays) * ejecta)
               - 0.16 * (1.0 - smoothstep(0.35, 1.0, d));
  return vec4(g, albedo, visibility);
}
vec4 craterPlane(vec2 p, vec3 sun, vec3 fades) {
  vec4 neutral = vec4(0.0, 0.0, 1.0, 1.0);
  vec4 c = mix(neutral, craterCell(p, 96.0, 0.0, sun), fades.x);
  #if CRATER_SCALES > 1
  if (fades.y > 0.0) {
    vec4 b = mix(neutral, craterCell(p + 11.3, 24.0, 17.0, sun), fades.y);
    c.xy += b.xy; c.zw *= b.zw;
  }
  #endif
  #if CRATER_SCALES > 2
  if (fades.z > 0.0) {
    vec4 b = mix(neutral, craterCell(p + 3.7, 6.0, 41.0, sun), fades.z);
    c.xy += b.xy; c.zw *= b.zw;
  }
  #endif
  return c;
}
// Body-fixed gradient (xyz) and albedo factor (w) at body-fixed position bf with sharp triplanar weights w.
vec4 craterDetail(vec3 bf, vec3 w, float dist, vec3 sun, float elevation, inout float visibility) {
  vec3 fades = 1.0 - smoothstep(vec3(1700.0, 350.0, 90.0), vec3(4400.0, 800.0, 200.0), vec3(dist));
  vec3 g = vec3(0.0);
  vec2 factors = vec2(1.0);
  if (w.x > 0.02) {
    vec4 c = craterPlane(bf.yz, vec3(sun.yz, elevation), fades);
    g.yz += c.xy * w.x; factors *= mix(vec2(1.0), c.zw, w.x);
  }
  if (w.y > 0.02) {
    vec4 c = craterPlane(bf.zx, vec3(sun.zx, elevation), fades);
    g.zx += c.xy * w.y; factors *= mix(vec2(1.0), c.zw, w.y);
  }
  if (w.z > 0.02) {
    vec4 c = craterPlane(bf.xy, vec3(sun.xy, elevation), fades);
    g.xy += c.xy * w.z; factors *= mix(vec2(1.0), c.zw, w.z);
  }
  visibility *= factors.y;
  return vec4(g, factors.x);
}
`;
