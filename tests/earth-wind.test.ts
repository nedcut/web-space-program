import { expect, it } from 'vitest';
import { PART_CATALOG } from '../src/data/parts';
import { buildSoundingRocket } from '../src/editor/stockCrafts';
import { flightData, flightPredictions } from '../src/game/flightData';
import { deserializeWorld, serializeWorld } from '../src/game/persistence';
import { DEFAULT_START_UT } from '../src/game/store';
import { Universe } from '../src/game/universe';
import { World } from '../src/game/world';
import { spawnRelative } from '../src/scenarios/catalog';
import { earthWind } from '../src/sim/atmosphere/wind';
import { neutralInput, sasTargetDirection } from '../src/sim/vessel';
import { add, distance, dot, length, normalize, scale, sub, v3 } from '../src/util/vec3';

it('shears into a bounded jet, gusts smoothly and fades at the poles and above the stratospheric cutoff', () => {
  const at = (h: number, t = 0) => earthWind(v3(6_371_000 + h, 0, 0), h, t);
  expect(length(at(0))).toBeLessThan(4);
  expect(at(2000).z).toBeLessThan(at(0).z);
  expect(at(11_000).y).toBeGreaterThan(18);
  expect(length(at(34_999))).toBeLessThan(1e-6);
  expect(at(35_000)).toEqual(v3());
  expect(length(earthWind(v3(0, 0, 6_371_000), 0, 0))).toBe(0);
  expect(distance(at(0), at(0, 5))).toBeGreaterThan(0.1);
  const up = normalize(v3(-2, 1, 1));
  for (let h = 0; h <= 35_000; h += 100) {
    const p = scale(up, 6_371_000 + h), t = DEFAULT_START_UT + h;
    const wind = earthWind(p, h, t);
    expect(Math.abs(dot(wind, up))).toBeLessThan(1e-12);
    expect(length(wind)).toBeLessThan(23);
    expect(distance(wind, earthWind(p, h, t + 0.02))).toBeLessThan(0.03);
  }
});

it.each([['standard', 'earth', 0], ['challenging', 'earth', 1000], ['real', 'earth', 200_000],
  ['real', 'venus', 1000], ['real', 'moon', 0]] as const)('%s %s at %i m keeps exact co-rotation', (preset, id, h) => {
  const u = new Universe(preset), t = DEFAULT_START_UT, body = u.ephem.getBodyState(id, t);
  const pos = add(body.position, v3(u.body(id).radius + h, 0, 0));
  const air = u.createEnvironment(() => id).air(pos, t);
  expect(air.windVelocity).toEqual(add(body.velocity, u.ephem.surfaceVelocity(id, sub(pos, body.position), t)));
});

it('uses the ground for surface SAS and moving air for pressure, parachute drift and flight data across reload', () => {
  const u = new Universe('real'), w = new World(u, PART_CATALOG, DEFAULT_START_UT);
  const craft = buildSoundingRocket();
  craft.parts = craft.parts.slice(0, 2);
  craft.parts[1].stage = 0;
  // Descend vertically over the equatorial Atlantic, initially stationary over the ground.
  const up = u.ephem.fromBodyFixed('earth', v3(1, 0, 0), w.ut);
  const r = scale(up, u.body('earth').radius + 600);
  const vessel = spawnRelative(w, craft, 'earth', r, add(u.ephem.surfaceVelocity('earth', r, w.ut), scale(up, -8)), up);
  const env = u.createEnvironment(() => 'earth'), s = vessel.state;
  const air = env.air(s.position, w.ut), wind = sub(air.windVelocity, air.surfaceVelocity!);
  const retro = sasTargetDirection(s, 'retrograde', neutralInput({ sasReference: 'surface' }), env, w.ut);
  expect(dot(retro!, up)).toBeCloseTo(1, 10);
  const data = Object.fromEntries(flightData(w, vessel, [], flightPredictions(w, vessel)).flatMap(d => d.rows));
  expect(data.Wind).toMatch(/^\d\.\d m\/s from 2\d\d°$/);
  const speed = Math.hypot(8, length(wind));
  expect(data['True airspeed']).toBe(`${speed.toFixed(1)} m/s`);
  w.tick(0.02, neutralInput({ stage: true }));
  expect(s.telemetry.dynamicPressure).toBeCloseTo(0.5 * air.sample.density * speed ** 2, 1);
  for (let i = 0; i < 400; i++) w.tick(0.02, neutralInput());
  expect(s.parts[1].chute?.phase).toBe('full');
  expect(dot(w.surfaceVelocity(vessel), normalize(wind))).toBeGreaterThan(1);
  const loaded = deserializeWorld(JSON.parse(JSON.stringify(serializeWorld(w))), PART_CATALOG);
  for (let i = 0; i < 50; i++) {
    w.tick(0.02, neutralInput());
    loaded.tick(0.02, neutralInput());
  }
  expect(loaded.active!.state.velocity).toEqual(s.velocity);
  expect(loaded.active!.state.position).toEqual(s.position);
});
