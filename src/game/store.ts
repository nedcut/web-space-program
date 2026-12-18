import type { MultiplayerConfig } from '../net/client';
import type { GameMode } from '../sim/science/progression';
import { useSyncExternalStore } from 'react';
import type { ScalePresetId } from '../sim/bodies/scale';
import type { CraftDef } from '../sim/vessel/types';
import type { SavedWorld } from './persistence';
import { saveFailure, type SaveFailure } from './storageErrors';

export type Scene = 'scenarios' | 'flightlog' | 'pedia' | 'training' | 'menu' | 'spaceCenter' | 'editor' | 'flight' | 'tracking' | 'research' | 'missions';
/**
 * Whose world is loaded: the player's program, a training lesson or a quick-start challenge. Exactly one at a time;
 * lessons and challenges never write program drafts or apply program preferences. Change it only through the
 * transitions below (beginPractice, endSession, enterProgram, enterFlight).
 */
export type Session = 'program' | 'training' | 'scenario';
export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface Settings {
  quality: QualityPreset;
  graphicsCustom: boolean;
  advancedGraphics: import('../render/core/quality').AdvancedGraphics;
  frameRateCap: 0 | 30 | 60 | 120;
  masterVolume: number;
  invertPitch: boolean;
  showFps: boolean;
  /** Detailed performance overlay (fps graph, CPU breakdown, GPU stats). */
  perfOverlay: boolean;
  adaptiveQuality: boolean;
  /** Version of the automatic graphics configuration last applied (see render/core/quality.ts). */
  graphicsProfile: number;
  /** null follows the current program's saved setting / mode default. */
  commsEnabled: boolean | null;
  commsRestrictControl: boolean | null;
  commsOverlay: boolean;
  shadows: boolean; bloom: boolean; clouds: boolean; scatter: boolean; renderScale: number;
  musicVolume: number; sfxVolume: number; uiVolume: number;
  gamepadEnabled: boolean; deadZone: number; sensitivity: number; inputSmoothing: number; mouseFlight: boolean;
  units: 'metric' | 'imperial'; navballSize: number; hudScale: number; cameraFov: number; autoSaveInterval: number;
  uiScale: number; highContrast: boolean; reduceMotion: boolean; colourBlind: boolean;
  /** 3-2-1 countdown before the first stage releases the launch clamps. */
  launchCountdown: boolean;
  launchBroadcast: boolean;
  /** Contextual first-orbit hints in flight. */
  flightHints: boolean;
  /** Open the translation pad on docking until the pilot dismisses it. */
  autoShowRcsPad: boolean;
  /** Camera shake strength (liftoff rumble, max-Q buffet, staging and touchdown kicks); 0 = off. */
  cameraShake: number;
}

/** Effective camera shake multiplier (Reduce motion turns it off). */
export const cameraShakeScale = (s: Pick<Settings, 'reduceMotion' | 'cameraShake'>) => (s.reduceMotion ? 0 : Math.max(0, Math.min(1.5, s.cameraShake ?? 1)));

export interface GameState {
  /** Opt-in LAN mode; null keeps single-player behavior. Never persisted. */
  multiplayer: MultiplayerConfig | null;
  scene: Scene;
  /** Lessons and challenges must not overwrite the saved editor craft or program saves. */
  session: Session;
  mode: GameMode;
  saveId: string | null;
  scalePreset: ScalePresetId;
  /** Universal time, seconds since J2000. */
  ut: number;
  /** Craft currently loaded in the editor / being launched. */
  craft: CraftDef | null;
  /** World to resume when entering flight (from Continue / quickload); consumed by the flight scene. */
  resumeWorld: SavedWorld | null;
  /** True when entering flight should launch `craft` onto the pad (Launch button), false to just resume. */
  launchPending: boolean;
  settings: Settings;
  /** One-shot message shown on the Space Center hub (e.g. recovery summary). */
  notice: string | null;
  /** Latest failed save, shown as a non-blocking notification over every scene (`at` restarts its timer). */
  saveError: (SaveFailure & { at: number }) | null;
}

const SETTINGS_KEY = 'wsp.settings.v1';

/** Factory defaults (fresh object each call); Settings "Reset" uses them per tab. */
export function defaultSettings(): Settings {
  return { quality: 'medium', graphicsCustom: false, advancedGraphics: {}, frameRateCap: 0, masterVolume: 0.8, invertPitch: false, showFps: false, perfOverlay: false, adaptiveQuality: true, graphicsProfile: 0, shadows: true, bloom: true, clouds: true, scatter: true, renderScale: 1, musicVolume: 1, sfxVolume: 1, uiVolume: 1, gamepadEnabled: true, deadZone: 0.15, sensitivity: 1, inputSmoothing: 0, mouseFlight: false, units: 'metric', navballSize: 200, hudScale: 1, cameraFov: 60, autoSaveInterval: 60, uiScale: 1, highContrast: false, reduceMotion: false, colourBlind: false, launchCountdown: false, launchBroadcast: false, flightHints: true, autoShowRcsPad: true, cameraShake: 1, commsEnabled: null, commsRestrictControl: null, commsOverlay: true };
}

function loadSettings(): Settings {
  const defaults = defaultSettings();
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SETTINGS_KEY) : null;
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

/** Tiny observable store — UI subscribes via useGame(); game loop reads `game.get()` directly. */
function createStore<T>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(patch: Partial<T> | ((s: T) => Partial<T>)) {
      const p = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...p };
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

// Mission start: 2030-07-20 12:00 UTC (UTC≈TT is close enough for gameplay).
export const DEFAULT_START_UT = (Date.UTC(2030, 6, 20, 12) - Date.UTC(2000, 0, 1, 12)) / 1000;

/** Dev hook: `?scene=editor` (etc.) opens a scene directly. */
function initialScene(): Scene {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('scene') : null;
    if (q && ['scenarios', 'flightlog', 'pedia', 'training', 'menu', 'spaceCenter', 'editor', 'flight', 'tracking', 'research', 'missions'].includes(q)) return q as Scene;
  } catch {
    /* no location */
  }
  return 'menu';
}

export const game = createStore<GameState>({
  scene: initialScene(),
  multiplayer: null,
  session: 'program',
  mode: 'sandbox',
  saveId: null,
  scalePreset: 'standard',
  ut: DEFAULT_START_UT,
  craft: null,
  resumeWorld: null,
  launchPending: false,
  settings: loadSettings(),
  notice: null,
  saveError: null,
});

/** Report a failed storage write without interrupting play or navigation. */
export function reportSaveError(e: unknown) {
  console.warn('Save failed', e);
  game.set({ saveError: { ...saveFailure(e), at: Date.now() } });
}

export function updateSettings(patch: Partial<Settings>) {
  game.set((s) => ({ settings: { ...s.settings, ...patch } }));
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(game.get().settings));
  } catch (e) {
    // Settings stay applied for this session.
    reportSaveError(e);
  }
}

export function useGame<R>(selector: (s: GameState) => R): R {
  return useSyncExternalStore(game.subscribe, () => selector(game.get()));
}

// ------------------------------------------------------------------ session transitions
/** The program a lesson or challenge interrupted; restored when that session ends. */
let interrupted: GameState | null = null;
/** Where each session returns when it ends without a chosen destination. */
const SESSION_HOME: Record<Session, Scene> = { program: 'spaceCenter', training: 'training', scenario: 'scenarios' };

/** Start or restart a lesson or challenge with `patch` as its world. The interrupted program comes back when it ends. */
export function beginPractice(session: Exclude<Session, 'program'>, patch: Partial<GameState>) {
  const s = game.get();
  if (s.session === 'program') interrupted = { ...s, multiplayer: null };
  game.set({ ...patch, session, multiplayer: null, saveId: null, notice: null, launchPending: false });
}

/**
 * Leave the lesson, challenge or multiplayer room and go to `scene` (default: the session's own menu, or the
 * Space Center for a program). A lesson or challenge restores the program it interrupted; settings changed
 * meanwhile stay.
 */
export function endSession(scene: Scene = SESSION_HOME[game.get().session]) {
  const s = game.get();
  const prior = s.session === 'program' ? null : interrupted;
  interrupted = null;
  game.set({ ...prior, settings: s.settings, saveError: s.saveError, session: 'program', multiplayer: null, launchPending: false, scene });
}

/** Make `patch` the current program (new game, loaded save), dropping any lesson, challenge or room without restoring what they interrupted. */
export function enterProgram(patch: Partial<GameState>) {
  interrupted = null;
  game.set({ multiplayer: null, launchPending: false, ...patch, session: 'program' });
}

/** How flight starts: put a craft on the pad, reopen a saved world, or join a multiplayer room. */
export type FlightEntry = { launch: CraftDef } | { resume: SavedWorld } | { join: MultiplayerConfig };
export function enterFlight(entry: FlightEntry) {
  if ('launch' in entry) game.set({ craft: entry.launch, launchPending: true, scene: 'flight' });
  else if ('resume' in entry) game.set({ resumeWorld: entry.resume, mode: entry.resume.mode ?? 'sandbox', scalePreset: entry.resume.preset, launchPending: false, scene: 'flight' });
  else enterProgram({ multiplayer: entry.join, scene: 'flight' });
}

/** UI preferences override a world's saved difficulty only when explicitly selected. */
export function applyCommsSettings(world: import('./world').World) {
  // Room rules belong to the server; practice lessons use their deterministic sandbox rules.
  if (game.get().multiplayer || game.get().session !== 'program') return;
  const settings = game.get().settings;
  if (settings.commsEnabled !== null) world.commsSettings.enabled = settings.commsEnabled;
  if (settings.commsRestrictControl !== null) world.commsSettings.restrictControl = settings.commsRestrictControl;
}

// Remember the craft in the editor / on the pad across page reloads (restored by Continue).
// Drafts are scoped to the program (`saveId`) so loading one program never brings back
// another program's editor craft. The unscoped key is the pre-program legacy draft.
const CRAFT_KEY = 'wsp.craft.v1';
export const LEGACY_PROGRAM_ID = 'legacy-program';
export const programCraftKey = (programId: string | null) => (programId && programId !== LEGACY_PROGRAM_ID ? `${CRAFT_KEY}.${programId}` : CRAFT_KEY);
let lastCraft: CraftDef | null = game.get().craft;
game.subscribe(() => {
  if (game.get().session !== 'program') return;
  const { craft, saveId } = game.get();
  if (craft === lastCraft) return;
  lastCraft = craft;
  try {
    // An explicit null records "this program's editor is empty" (absent = unknown).
    localStorage.setItem(programCraftKey(saveId), JSON.stringify(craft));
  } catch (e) {
    reportSaveError(e);
  }
});

/** Last editor draft recorded for a program: null when its editor was emptied, undefined when unknown. */
export function loadProgramDraft(programId: string | null = game.get().saveId): CraftDef | null | undefined {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(programCraftKey(programId)) : null;
    return raw === null ? undefined : (JSON.parse(raw) as CraftDef | null);
  } catch {
    return undefined;
  }
}

export function loadLastCraft(programId: string | null = game.get().saveId): CraftDef | null {
  return loadProgramDraft(programId) ?? null;
}

/** The editor craft if it has parts, else null: an empty draft ("Untitled Craft") is not a vehicle ready to launch. */
export function launchableCraft(craft: CraftDef | null): CraftDef | null {
  return craft && craft.parts.length ? craft : null;
}

/** Editor craft to restore with a loaded save: the program's latest draft, else the one stored in the slot. */
export function draftForSave(slot: { programId: string; craft?: CraftDef | null }): CraftDef | null {
  const draft = loadProgramDraft(slot.programId);
  return draft !== undefined ? draft : (slot.craft ?? null);
}
