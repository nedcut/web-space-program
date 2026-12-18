import { expect, it, vi } from 'vitest';
import { updateAudio } from '../src/flight/controller/audio';
import type { FlightController } from '../src/flight/controller';
import type { FlightControllerInternals } from '../src/flight/controller/internals';
import { World } from '../src/game/world';
import { Universe } from '../src/game/universe';
import { PART_CATALOG } from '../src/data/parts';
import { buildOrbiter } from '../src/editor/stockCrafts';
it('keeps continuous flight audio silent on every paused/photo frame, then resumes it', () => {
  const world = new World(new Universe('standard'), PART_CATALOG, 1000);
  const vessel = world.launch(buildOrbiter());
  const audio = { setPaused: vi.fn(), silenceFlight: vi.fn(), update: vi.fn() };
  const controller = { world, paused: true, cam: { distance: 20 }, input: { state: {} }, rcsOn: false, mapMode: false } as unknown as FlightController;
  const internals = { audio, reentryHeat: 0 } as unknown as FlightControllerInternals;
  updateAudio.call(controller, internals, vessel); updateAudio.call(controller, internals, vessel);
  expect(audio.silenceFlight).toHaveBeenCalledTimes(2); expect(audio.update).not.toHaveBeenCalled();
  controller.paused = false; updateAudio.call(controller, internals, vessel); expect(audio.update).toHaveBeenCalledTimes(1);
});

it('uses absolute firing thrust without dilution from unlit installed stages', () => {
  const world=new World(new Universe('standard'),PART_CATALOG,1000), vessel=world.launch(buildOrbiter());
  const engine=vessel.state.parts.find(p=>p.engine)!;
  for(const part of vessel.state.parts)if(part.engine)part.engine.thrust=0;
  engine.engine!.thrust=9000;
  const audio={setPaused:vi.fn(),silenceFlight:vi.fn(),update:vi.fn()};
  const controller={world,paused:false,cam:{distance:20},input:{state:{}},rcsOn:false,mapMode:false} as unknown as FlightController;
  updateAudio.call(controller,{audio,reentryHeat:0} as unknown as FlightControllerInternals,vessel);
  const sample=audio.update.mock.calls[0][0];
  expect(sample.engines.reduce((sum:number,e:{thrustFraction:number})=>sum+e.thrustFraction,0)).toBeCloseTo(9000/3300000);
});

it('uses actual tower range and measures recession only between samples from the same shot', () => {
  const world = new World(new Universe('standard'), PART_CATALOG, 1000);
  const vessel = world.launch(buildOrbiter());
  const samples: number[][] = [];
  const audio = { setPaused() {}, update(s: { cameraDistance: number; cameraRadialVelocity: number }) {
    samples.push([s.cameraDistance, s.cameraRadialVelocity]);
  } };
  let range = 20, now = 0;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
  const cam = { mode: 'auto', distance: 20, camera: { position: { length: () => range }, matrixWorld: { elements: [] } } };
  const controller = { world, cam, input: { state: {} } } as unknown as FlightController;
  const sample = (mode: string, metres: number) => {
    cam.mode = mode; range = metres; now += 100;
    updateAudio.call(controller, { audio, reentryHeat: 0 } as unknown as FlightControllerInternals, vessel);
  };
  try {
    sample('auto', 20); sample('tower', 400); sample('tower', 410); sample('auto', 20);
    expect(samples).toEqual([[20, 0], [400, 0], [410, expect.closeTo(100)], [20, 0]]);
  } finally { clock.mockRestore(); }
});
