# Decisions Log

Decisions made autonomously while the owner was away. Each can be revisited.

- **D-001 Stack**: TypeScript + Vite + three.js (WebGL2) + React for UI overlays. WebGL2 over WebGPU for laptop/browser compatibility.
- **D-002 Original IP**: All parts, art, names original. Agency name in-game: "Web Space Program". Crew are humans ("astronauts"), not a mascot species.
- **D-003 Scale**: Real data is the source; `s` scales lengths, GM by s² (preserves surface gravity), the atmosphere profile is compressed vertically by s^0.3 (standard → Earth atmosphere ≈ 70 km, like the genre classic), rotation periods by s^0.5. Default preset `standard` s=0.1. `real` preset uses exponent 1 for everything.
- **D-004 Rigid vessels**: Vessels are single rigid bodies (no wobbly joints). Structural failure via load thresholds. Removes KSP's "Kraken" class of bugs.
- **D-005 Gravity**: Patched conics for prediction and on-rails; physics mode uses dominant-body gravity, with optional n-body perturbations later.
- **D-006 Launch site**: Cape Canaveral-ish latitude (28.5°N) on Earth, east coast. Named "Coastal Launch Complex".
- **D-007 Autopilot building blocks** (`src/game/autopilot.ts`): planners (circularize, transfer to child/parent body, course correction) add maneuver nodes; controllers (ascent, node execution, powered landing) return a `ControlInput` per frame plus an optional `coastUntil` UT so any driver (tests now, an in-game autopilot later) can rails-warp idle phases. Node burns track remaining dv from measured proper acceleration and, for prograde/retrograde burns, stop on the planned orbital energy (finite-burn losses otherwise wreck near-escape burns like TLI). Landing = predictive suicide burn + slope-aware terminal descent (diverts to ground under ~8°). `tests/world-moon.test.ts` flies the stock Selene lander Earth → Moon landing → back into Earth's SOI with no balance changes.
- **D-008 Terrain relief**: relief scales by s^0.8 (standard: 0.16×) — slightly exaggerated vs radii for drama, but lunar slopes stay landable.
- **D-009 Tracking Station warp**: tracking uses the existing active-vessel warp clamps and encounter stops through `World.tick`; fleet focus is independent of the simulation's active vessel. With no active vessel, `advanceRailsTo` packs and propagates unattended vessels using existing rails event rules. Fleet conics refresh at 2 Hz while icon positions and floating-origin transforms update every frame.
- **D-010 Interplanetary targeting**: `src/game/interplanetary.ts` searches a scaled-ephemeris Lambert departure/flight-time grid, minimizes estimated ejection plus circular capture cost (capture optional), resolves the actual parking-orbit ejection plane and phase, and refines time/prograde/normal/radial against Earth → Sun → target patched conics. Prograde transfers with no complete extra revolutions only; exactly collinear Lambert endpoints are rejected as plane-ambiguous. Moon departure requires first reaching a planetary parking orbit. Ringrunner uses existing chemical engines and tanks, with no part balance changes; small late cruise trims are required because finite burns leave sub-m/s errors that matter over years. `porkchopGrid` exposes pure data for future UI work. The synchronous planner currently takes a few seconds; a worker is deferred.
- **D-011 Crew / EVA**: Crew are original human astronauts, generated from a persisted integer seed. Roster IDs live on command `PartState`s so staging and docking UID remaps preserve assignments. Catalog pod dry mass includes occupied seats (100 kg per suited astronaut); empty seats subtract that mass, preserving stock launch balance. EVA uses a runtime-only `eva-astronaut` part (95 kg dry + 5 kg monopropellant) and a dedicated DOM-free character step in the existing vessel/rails system. Hatch transfer preserves combined COM and linear momentum, with no separation impulse. Ground speed is 1.4 m/s walking / 3.5 m/s running, hop 2.5 m/s, slope limit 45°. Jetpack thrust is 35 N with 600 m/s exhaust velocity (~30.8 m/s total Δv). Boarding within 3 m of a free hatch and below 3 m/s relative speed services/refills the suit from abstract cabin supplies. Enter boards, leaving B available for aircraft brakes. Flags are body-fixed surface objects. Empty pods without a probe core accept no flight control or staging. Saves without crew data receive deterministic launch-style assignments on load.
- **D-012 Aircraft**: jets are `EngineModule`s with `airBreathing` (thrust = static thrust × Mach curve × (ρ/1.225)^k × intake-air fraction; fuel-only Isp, liquid fuel only). Intake air is produced every step and never stored (leftovers vented), so starvation at altitude/low speed is immediate; jets flame out below 15 % supply and relight automatically. Wheels are spring/damper suspensions with an impulse tyre model (lateral grip with sticky/sliding μ, rolling resistance, brakes inside a friction circle); steering fades with speed. Editor core now uses the catalogue surface-mount convention (srf node / −Z face); SPH crafts build horizontally (view-only rotation, craft +Y stays the nose) and launch on the runway (`World.launch(craft, 'runway')`, free on their wheels, no clamps).
- **D-013 Science / career**: `World.mode` defaults to `sandbox`; optional `SavedWorld.mode/progression` preserve version-1 saves. Science and career use the same 25-node research tree (foundation + six four-tier paths). Career starts with 60,000 credits; science starts at zero in both modes. A subject is experiment/body/situation plus biome only where that experiment resolves biomes. Recording reserves the next repeat globally (even lost observations consume a repeat); values halve each time, with a finite total of twice the first observation. A vessel can store one observation of each subject at a time. Data lives on the instrument/pod/EVA part, follows splits/docking, and transfers into a pod on boarding. Transmission credits 40% or 65%; Earth recovery credits the remainder, never twice. Antennas currently abstract power, range and line of sight.
- **D-014 Career economy / commissions**: Three seeded contract kinds: stable orbit, surface expedition with Earth hardware recovery, and biome-dependent science. Maximum three active, 20 Julian years to finish. Each offer pays an advance; failure/abandonment deducts a larger penalty. Surface provenance follows parts, so recovering unrelated Earth hardware cannot satisfy a return contract. Advances/rewards/penalties are 2,000/10,000/3,000 credits × target factor (Earth 1, Moon 2, distant 5); returns have at least factor 2. Recovery refunds paid hardware only at `20% + 80% × exp(-distance/(0.3 × Earth radius))`, by great-circle distance from the launch complex. Tech/affordability checks run before launch mutations, including for loaded craft. Simulation event evaluation happens every physics step and on rails propagation; SOI milestones also observe intermediate rails transitions. Milestones: first Earth orbit (20 science / 15,000 credits), first Moon landing (50 / 30,000), first Saturn entry (150 / 100,000), with +5 reputation in career. Science mode receives only science. Part-test and rescue contracts are deferred.

- **D-015 Planet visual details**: Resolved ring ice uses deterministic body-fixed 160 m cells, uploaded relative to a camera-local anchor, with two instanced LODs and no physics. Procedural effects use bounded shader volumes (Titan's thin layers use analytic shell chords); Low omits extras. Planetshine is a capped Lambert-sphere reflected-light approximation sourced from a parent renderer in the same scene. Titan's visible haze height is capped at 26% of its radius at compressed scales without changing the simulation atmosphere. Night settlements are procedural and the close Sun uses an artistic exposure transition for readable granulation.

- **D-015 Communications**: Network difficulty defaults on in Science/Career and off in Sandbox. Settings can override it and independently allow full disconnected-probe control; world saves preserve the resolved difficulty. Three Earth stations (Coastal Launch Complex, Ochre Plateau, Dawn Reach) rotate with Earth and each rate 2 Tm. Antenna ratings are metres in the playable universe, unscaled across presets: Thread 500 km/direct, Lattice 50 Mm/relay, Arcwatch 5 Gm/relay, Horizon 500 Gm/relay. Pair range is the geometric mean; strength is smoothstep of remaining range fraction. Multi-source Dijkstra minimizes negative log strength, yielding the strongest product route to Earth, with relay-only forwarding and sphere occlusion by every celestial body. Graphs refresh at 4 Hz of simulation time or topology changes. A disconnected probe retains SAS attitude hold (directional modes fall back to stability assist), receives zero throttle/manual input, and cannot stage; crew retains local authority. Light time is informational (one-way, summed path length / real c), not delayed input execution. Network-enabled science sends one science point/second at full strength, multiplied by route strength, up to the existing antenna credit fraction. Interrupted data credit and queued jobs survive saves; rails catch-up is capped to 0.25 s per update rather than assuming connectivity through unobserved warp intervals. Power draw, terrain radio shadows and antenna deployment are abstracted. New relay parts enter the existing cost-based energy research tiers.
- **D-015 Experimental LAN co-op**: opt-in main-menu mode, Node/ws authoritative rooms with four players, standard-scale sandbox and in-memory lifetime. One 50 Hz shared World step, 10 Hz deltas, ~30 Hz inputs; one controller per vessel, independent FIFO pad/runway queues, minimum requested warp including spectators with whole-fleet safety clamps. At 1× clients predict only their own vessel, reconcile recent fixed steps and smooth corrections; remote poses interpolate 100 ms behind with body-ephemeris compensation. Topology changes remain server-authoritative. No automatic save/load or career mutations in network mode; trusted LAN hosting and low latency are the prototype scope.
- **D-015 Expedition parts**: Added 59 original parts with explicit expansion research tiers so the existing catalogue keeps its original research placement. Fuel cells automatically consume stack-fed liquid fuel and oxidizer only for electrical storage headroom; isotope generators continuously supply charge in the physics integrator. Radial engines/fuel cells may draw from their host stack without bypassing decouplers. Passenger cabins use command-module crew capacity with `controllable: false`, allowing crew transfer while requiring independent flight control. Cargo/service bay doors share the gear toggle and persist `bayOpen`; this avoids adding a separate flight control. Powered rover wheels use W/S forward/reverse while landed, A/D steering and B brakes. Methalox and nuclear engines follow the existing abstract fuel resource model. Radiators and ladders are explicitly visual hardware; active cooling/climbing and bay aerodynamic shielding remain future work.
- **D-015 Surface resources / ISRU**: Regolith is a dense (2.5 kg/L), vessel-wide resource. Its recoverable concentration is a seeded, continuous body-fixed noise field with polar enrichment, independent of terrain LOD and universe scale; nonsolid bodies return zero. Burrow/Quarry drills require solid-ground landing and a completed two-second deployment. Foundry recipes preserve all feedstock mass (kerolox O/F 2.56 by mass, or monopropellant); a transfer manifold fills vessel-wide product tanks, including stack tanks, without changing engine crossfeed rules. A shared event-based solver advances deployment, tank-boundary throttling and EC exhaustion analytically in physics and landed rails. Each machine has an isolated process core and integral 8 W/K radiator; its temperature follows an exact exponential, separately from hull aerothermal heating. Surveys are an explicit instrument action in a bound orbit within 10 degrees of polar and above terrain/atmosphere; results are global per-body saved flags. ISRU is assigned explicitly to discovery tiers 1–3 so pre-existing technology assignments do not move.
- **Tutorial practice isolation (2026-10-04)**: Each lesson starts a deterministic Standard-scale sandbox at the default epoch using public scenario helpers. The original program snapshot and craft are restored on exit; autosave, quicksave/load and remembered-craft persistence are suspended during practice. Completion checkmarks use a separate versioned local-storage key and require every goal without Skip. Original mentor Flight Director Ama Okafor guides eight lessons. F1 help remains available manually; its first-flight auto-display is suppressed during tutorials.
- **D-015 Surface scatter**: Render-only deterministic cube-face cells stream around the camera below 3 km above shared terrain. Instance matrices store metre-sized cell offsets; resident cell centers are rotated and rebased in JavaScript float64 before a float32 texture upload. Medium draws stones within 256 m; High adds vegetation within 1024 m; Low allocates no scatter. Earth vegetation follows the shared terrain's climate color and slope (water, desert, snow and the launch plateau excluded); steep/high land uses rocks. Rocks use a steep size distribution with rare 2–4 m boulders; Titan stones are 0.3× size. Generation yields between candidates and obeys both time and cell budgets. Assets and sub-metre terrain detail normals are procedural, with no sim collision added for decorations.
- **D-015 Flight data / map tools**: Detailed telemetry lives in main's persisted left HUD dock, with independently configurable sections. Prediction functions remain DOM/three.js-free in `sim/orbit/readouts.ts`; the game adapter samples shared future terrain and body rotation. Impact uses bounded conic sampling plus explicit periapsis sampling and a root solve, without atmospheric forces. Porkchop cells are estimates; click-to-plan requires the existing encounter refinement to succeed before replacing nodes. Map gizmo axes use the same maneuver frame as simulation.
- **D-015 Input / settings**: Persist physical-key bindings separately from settings so partial maps migrate against defaults. Context conflict checks allow editor/EVA reuse while flagging common shortcuts active in EVA. Standard gamepad stages require a 0.75-second hold and reconnect latching. Settings retain the existing version-1 storage keys with added defaults. Flight planet-effect changes use main's snapshot/rebuild path; pipeline-only effects update without restarting simulation. GameAudio subscribes to the settings store and releases its subscription on disposal.
- **D-015 First-play UX**: Flight HUD uses a single left dock with toggle chips (state in `wsp.hud.dock.v1`) instead of fixed panels; help overlay seen-flag `wsp.help.seen.v1`; editor craft persisted in `wsp.craft.v1` for Continue. New Game deletes the global quicksave slot. Stage numbers everywhere use the sim convention (highest fires first). Kestrel's tall tank became two starter tanks (same propellant) so every mode has a launchable stock rocket.

- **Spacepedia / Saturn portrait (2026-10-04)**: Use Low-quality RenderPipeline and PlanetRenderer for camera-local portraits, with a new `farOnly` option that retains worker-baked surface maps without allocating close-up terrain or scatter. The menu immediately draws its existing 2D canvas, lazily loads the 3D renderer and crossfades after a rendered frame; context loss restores the fallback. Saturn's moons retain catalog radii but use composed portrait positions, not a claimed simultaneous ephemeris. Encyclopedia figures derive from the current scale preset and the real catalog. Atmosphere curves use the simulation sampler and label its artificial cutoff. Reduced-motion settings freeze portrait rotation/drift. Tracking saves and stops warp before encyclopedia entry.
- **Showcase fleet / Titan (2026-10-04)**: Stock fleet mixes complete Standard-scale Earth delivery stacks with explicitly described destination/orbital hardware. New entries flag research requirements in their blurbs and metadata; existing load-dialog locked counts remain authoritative. Moonmoth uses aircraft-frame +Y forward/-Z wheels down and a separately staged lunar carrier; Daybreak starts jets before its aerospike without discarding hardware. Mining tanks reserve product/feedstock space via saved resource overrides, including editor support for regolith. Titan's existing nitrogen atmosphere and molar-mass thermal coefficient need no balance changes: direct World approach tests exercise shield-first aerobraking, safely staged heavy chutes and unpowered contact below 5 m/s. Destination craft are not promises of complete Earth-to-destination missions.
- **Laptop performance (2026-10-04)**: Exact Δv/resource signatures cache stationary/coasting readouts; hull samples and comms station terrain locations follow immutable definition/universe lifetimes. Static opaque vessel meshes are batched with independent template ownership; non-command debris beyond 2 km uses a point. Low defaults to half resolution and no bloom. Optional adaptive resolution uses sustained 25/12 ms frame thresholds and does not change simulation cadence. Rejected multi-time ephemeris and mass-accumulation experiments are documented in `docs/PERFORMANCE.md`; no physics approximation was retained.

- **Integration QA (2026-10-04)**: Personal communications overrides apply only to single-player programs; multiplayer uses server rules and practice retains deterministic sandbox rules. Loaded maneuver nodes are independent snapshot data and their IDs continue above the saved maximum. Packed miners replicate changing module/resources state. Flight Data defaults to F3 in the shared rebindable map; map gestures do not command optional mouse flight. Gear/bay commands remain available while launch clamps hold the vessel.
- **Code health (2026-10-04)**: Preserve World/FlightController public paths and method binding while moving responsibility-specific bodies into helpers with stable private contexts. Preserve the part catalog's exact array order and generated definitions. Keep TypeScript 7 as the `tsc` executable via `@typescript/native` and alias `typescript` to the TypeScript 6 compatibility API for typescript-eslint/Knip, following the [official side-by-side instructions](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0). Skip Prettier because the existing mixed formatting would create broad churn. Dead-code auditing explicitly includes preview, worker and tooling entry points; retain public sim contracts and the catalog compatibility exports.
- **D-016 Scale preset flight envelope (2026-10-04)**: Preserve D-003 atmosphere/gravity/length rules and D-008 terrain relief. Larger presets use sustained horizontal insertion (including airless launches) with radial acceleration feedback (including centrifugal support), then coast/circularize; the standard ascent remains unchanged. Stock Meridian Real uses three chemical stages (10.87 km/s vacuum, 220 t), and Selene Real uses existing five-metre hardware and parallel boosters (20.18 km/s vacuum, 4,115 t) with separate lunar descent and ascent/return stages. No tank, engine or propellant buffs. Crew capsule hulls tolerate 1,600 K; the separate ablative shields retain their 3,400/3,600 K ratings. Convective heat includes a conservative aligned-shield wake (wholly enclosed cylindrical parts within eight shield radii receive 3% residual flux); exposed, sideways and nose-first hardware retain stagnation heating. Radiation, conduction and aerodynamic drag are unchanged. Real lunar transfers use a late course trim to resolve finite-burn errors accumulated over several days. Landing coast prediction runs at 2 Hz with an interval-sized clearance margin; tall landers brake higher and use slower terminal velocity feedback, with catalog reaction wheels providing actual attitude authority; terminal thrust below an engine's minimum is pulsed at 4 Hz rather than held above hover thrust. Rails altitude thresholds cap their reference radius at 637.1 km: exact atmosphere/terrain/SOI event detection still stops warp, while real LEO permits useful parking-orbit waits. Deserialization rebuilds mass properties and bounding radius before the first physics/render/controller update. Ground stations rate 8 Tm so the existing Horizon reflector can reach far-side Saturn (2 Tm pair range); craft antenna ratings stay in physical metres. New career programs multiply starting credits, contract advances/rewards/penalties and cash milestones by `(s / 0.1)²` (1 / 10.24 / 100); science, reputation, equipment prices and existing saved balances/offers are unchanged. This underwrites the much larger multi-stage expedition hardware; a complete progression/economy playthrough remains future balancing work. Editor sea-level Δv/TWR derive pressure and gravity from the selected universe. `?scale=standard|challenging|real` accompanies the flight shortcut, and orbital/reentry dev scenarios now derive heights/speeds from that universe.

- **D-VFX (2026-10-04):** Flight effects use one GPU-animated point pool (128/512/1024 slots on Low/Medium/High), with a float64 moving anchor before float32 uploads. Smoke uses analytic soft intersection with the current terrain tangent plane rather than a second depth render; cliffs, buildings and vessel intersections still use ordinary depth testing. Thermal materials are cloned per part and per nozzle class, preserving batching within each part and template ownership; cross-part opaque batching is reduced to guarantee independent hottest-face emission. Structural separation uses the existing `decouple` event for a smaller burst; there is no separate structural event variant in the current simulation contract. No simulation or audio contracts change.
- **Non-blocking transfer planning (2026-10-04, cx/planner)**: Supersede D-010's worker deferral. Keep identical synchronous algorithms behind a minimal structural PlanningWorld contract, with autopilot compatibility exports. Transfer requests get dedicated module workers rather than a shared queue: terminating a worker immediately stops synchronous simplex searches without SharedArrayBuffer/COOP/COEP requirements. Snapshot only the preset, orbital state, UT and nodes; install successful results on the main thread with live node IDs and stale-flight checks. Porkchop's synchronous API and streaming worker share one row generator. No-Worker environments use the same async protocol in-process, with cooperative cancellation before planning and between rows; synchronous transfer refinement still blocks those environments. Browser worker startup failures surface errors instead of silently reverting to a blocking browser planner.

- **D-004 structural loads (2026-10-04)**: Keep one rigid body per connected assembly. A read-only Newton–Euler residual over each attachment subtree supplies force and moment at the joint, including angular acceleration, centripetal/gyroscopic terms, local part inertia and actual aero/engine/RCS/suspension/contact application points. Uniform gravity cancels; gravity gradients remain neglected. Diameter-class stack ratings, weaker radial brackets, distributed wing roots, barrel-sized tank saddles and braced gear/booster mounts define defaults; docking latches rate at 65% and stack decouplers at 90%. Optional PartDef breakingForce/breakingTorque replace defaults, with the weaker explicit endpoint winning. Overload exposure accumulates for at least 80 ms at >=2x rating and recovers below 85%; a single contact-solver spike cannot shatter a launch stack. Fatigue lives on the child part, survives saves/network deltas and clears when its joint disappears; derived stress readouts stay in the topology cache. Failure cuts deepest-first with splitVessel, retaining linear/angular momentum. Crash contacts yield, destroy struck hardware, and transmit crush work through up to three neighbouring attachments with 0.2 attenuation; at most a small fraction is released as opposing, bounded fragment impulses. Fragment birth offsets avoid an extra heliocentric drift in World. F4 is the rebindable flight stress overlay (green/yellow/red); normal render materials and static batching are restored when disabled.
- **Scale stock quality (2026-10-04, cx/realbal)**: Preserve catalogue fuel/Isp/thrust. Raise Selene Real liftoff TWR with eight solids attached to the independently fed liquid strap-ons, retaining the delayed core ignition and lunar reserves. Provide dedicated smaller Challenging delivery stacks. Ringrunner Real uses isotope power and a liquid-fuel-only nuclear cruise stage for a high-periapsis Saturn flyby; circular capture is excluded from its stated budget. Full nuclear cruise exceeded the shared-machine three-minute allowance, so verify actual Earth parking and the refined planner encounter/fuel budget. Persist only the stock design ID on craft; resolve scale from the stock catalog so rename/save does not lose the warning. Scale notices use the editor's existing second-click launch pattern once per design/current-preset pair. No Real SSTO claim without a demonstrated fuel margin.
- **Quick-start Missions (2026-10-04, cx/scenarios)**: Keep `scenarios` independent from Training and career `missions`. Each mission owns an isolated Standard sandbox, restores the preceding GameState on exit and suppresses remembered-craft/program saves. Stock destination payloads reuse their catalog assemblies with Earth-launcher subtrees removed. World exposes an optional post-step observer; the integrator reports engine/RCS impulse per mass across its actual substeps, excluding aerodynamic braking and including opposing attitude jets. Mission goals follow the assigned vessel across fleet focus changes. Body-fixed daylight targets and a Lambert-seeded Jovian hyperbola make setup repeatable; rings/plumes are geometric sampling zones, not new collision/fluid physics. Bonus science is mission points, separate from program science. Best records use `wsp.scenarios.v1`, preferring medal rank then score; failed runs never replace records. All briefing prose is original and links to NASA science background.
- **Ringrunner Real load path (2026-10-04, cx/realbal)**: Replace the long narrow cruise stack with equivalent-volume five-metre reservoirs and carry launcher loads through five-metre interstage barrels and separation rings. Cradle 500 has separate internal stack mounts so the nuclear engine and twin chemical upper-stage engines retain fuel crossfeed while supporting only their own thrust and inertia. Twin Foehns provide the ascent thrust margin for the wider payload. Preserve existing engine, tank and joint ratings. Verify actual Earth parking and the Saturn flyby budget, plus complete chemical and nuclear fuel depletion in deep space with every joint below its rating; other stock mission regressions reject attachment failures.

## Sharing and photography (2026-10-04, cx/sharing)

- Craft share codes use WSP1.z (deflate) or WSP1.j (UTF-8 JSON), followed by base64url. Plain .craft.json files remain the interoperable fallback for browsers without decompression. Inputs are limited to 2 MB / 2,000 parts and validated before rendering.
- IndexedDB stores stable-ID craft library records; legacy localStorage craft records are removed only after successful committed migration. Folders are flat names and tags are comma-separated labels; neither affects flight craft data.
- Save slots keep the existing localStorage world snapshot format and compatibility autosave/quicksave keys, with a separate program-scoped slot index. Three autosaves rotate per program; named manual saves replace their same-name slot. Imported files receive fresh slot IDs.
- Photo mode uses a small view-space depth blur pass measured relative to focus distance, avoiding astronomical far-plane precision loss. Capture copies the composer output synchronously before drawing-buffer invalidation. It preserves the current sun/scene clock and restores camera/exposure/pause state on exit. Multiplayer cannot freeze its shared clock and does not enable this mode.
- **D-SURFACE-01 Liquids and discoveries (cx/surface)**: `Terrain.liquid` carries the shared liquid datum and density; the legacy `ocean` flag still selects liquid meshes. Titan uses a 550 kg/m³ methane/ethane mixture at −0.12 × scaled relief, confined to northern basins by terrain. Buoyancy retains the existing equivalent-sphere displacement approximation, with density applied to lift and drag. Twelve original terrain-anchored landmarks award 25 science once per world in Science/Career, emit `anomalyDiscovered`, and persist IDs in backward-compatible saves. Meshes are decorative, not colliders; the two remote airfields are visual landmarks, not additional launch sites. Io lava is an animated emissive visual surface inside shared-height calderas, not a buoyant liquid or thermal hazard. Mars dust devils are deterministic visual effects. Existing Europa chaos, Enceladus trenches and Mercury scarps remain shared collision/render terrain.
- **D-SURFACE-02 Deep haze**: Titan's direct-light transmittance can underflow near the ground. Add a bounded amber diffuse term representing scattering orders omitted by the single-scattering marcher, and use an analytic diffuse-sky reflection for hydrocarbon surfaces. This keeps seas readable at Low quality without changing atmosphere physics. Screenshot automation uses SwiftShader only after the T3 preview host explicitly reports unavailable.

- **Procedural audio upgrade (2026-10-04, cx/audio2)**: Share one gesture-unlocked Web Audio context across React scenes. Identify nuclear/aerospike timbres from catalog mesh semantics without changing plume/simulation contracts; aggregate engines by family and vary pitch by size/count rather than multiplying vessel thrust. Camera zoom supplies real-time radial velocity for bounded acoustic Doppler; vacuum retains filtered structure-borne rumble. Theme buses crossfade over three seconds, with a four-second flight-theme dwell to avoid threshold chatter. Saturn's slow A-based open voicings/shimmer accompany its menu portrait and Saturnian moons; Titan and danger take priority. Re-entry/landing pulse depth responds to heat/g/terrain danger. Cap the complete graph at 234 nodes, reuse continuous layers, disconnect ended transients, and suspend context/music scheduling on hidden tabs. One delegated React hook covers button pointer/focus/click sounds; successful editor placements emit a DOM event without importing browser audio into editor assembly/simulation. Existing master/music/SFX settings remain authoritative; UI uses an independent SFX bus so flight filtering/warp cannot mute buttons.

- **Flight records (cx/flightlog)**: World owns a DOM-free recorder with compact SI telemetry tuples in a 1,024-entry circular buffer per live vessel, sampled every 0.25 s during burns/atmospheric flight, 5 s during quiet suborbital flight and 30 s in stable vacuum orbits. Physics-step peak statistics and thrust Δv are independent of chart retention. Completed reports retain 128 evenly selected retained samples; the archive keeps 40 completed flights to fit browser saves. Events cap at 256 per vessel. Expensive full staging Δv projections refresh at 1 Hz or immediately on hardware changes; intervening telemetry subtracts measured thrust consumption. Splits inherit flight provenance; docking merges visited/landed body provenance. Surface-relative distance/downrange use sampled trapezoidal integration and charts break at body changes. A Space Center return creates a checkpoint report while the vessel keeps flying. Achievements use a separate versioned localStorage profile, merged on write, so starting/reverting programs does not erase awards. Each catalog planet/moon has an SOI first, so the total exceeds the nominal forty requested; all names and prose are original. The flyby feat uses parent-frame entry/exit speed gain (>100 m/s, <10 m/s thrust Δv); shieldless survival requires recovery after >1,500 m/s / >1,000 K / >100 Pa entry exposure.

## Small bodies (cx/smallbodies)

- Ten named minor bodies use JPL Horizons heliocentric J2000 osculating elements at JD 2451545.0 TDB, with SBDB physical parameters and retained API responses under `docs/data`. Halley GM is estimated from a 2.2×10¹⁴ kg mass; its complex rotation uses a representative 52.8 h period. Keplerian rails omit planetary perturbations and comet non-gravitational acceleration. J2000 Halley period is 75.87 years (the often quoted period varies by apparition).
- Irregular terrain remains a radial height offset shared by physics and rendering; bilobed, elongated and spinning-top forms are procedural approximations, not mission shape models. Relief scales linearly for these bodies to preserve shape and conservative radius bounds. Laplace SOIs have a minimum of twice the mean radius.
- Small-body rigid vessels integrate relative to the translating dominant body, matching EVA's existing frame convention. This avoids solar-orbit acceleration drift overwhelming tiny local gravity. Below 0.01 m/s², deployed feet use dissipative unilateral impulse contacts instead of springs; there is no adhesion or artificial gravity.
- A stable seed creates 200 main-belt and eight near-Earth fictional point objects. Targeting or a simulated position within 1000 km activates terrain/gravity; activated IDs persist in saves and planning-worker snapshots. Rails synchronization also activates nearby objects. Generated objects have no real-world designation or claimed measured orbit.
- Coma/tail activity is an artistic heliocentric-distance envelope. Both tails point anti-sunward; dust curvature, sublimation recoil and particle collisions are not modeled. Sun-facing jets appear inside 3 AU. The robotic sample collector uses the existing Surface-sample science/recovery system.

- **Functional braces and directed plumbing (2026-10-04, cx/struts):** Keep D-004's single rigid body and attachment tree. Strut axial stiffness shares Newton–Euler force/moment residuals across every tree cut on the endpoint path using a deterministic complementary-energy Cholesky solve; virtual 1 mm/1 mrad attachment deflections determine distribution without moving geometry. Braces carry tension/compression, have 600 kN strength and the existing 80 ms overload/recovery rule, and emit `linkBroken` before the unsupported tree loads are re-evaluated. Five-metre two-point surface links store explicitly versioned host-local positions/normals and endpoint UIDs as an additive extension of craft/save/network v1; old decorative struts remain valid. Directed fuel hoses run from first-click donor to second-click receiver, bridging ordinary stack-flow components explicitly without enabling decoupler crossfeed; upstream components drain before downstream components, then existing stage/depth/proportional priorities apply. Symmetry requires corresponding target geometry. Picking up/removing either editor endpoint removes its cables; undo restores them. Simulation cuts sever crossing cables, retain internal ones and preserve broken metadata/stubs. Docking remaps live and dangling endpoint IDs; staging projections deep-clone link state. Reusable craft-frame tube meshes follow endpoints each frame and show separated red stubs after breakage.

- **Map presentation (2026-10-04, cx/mapviz)**: Reuse PlanetRenderer with farOnly and a separate uniform registry scope for the map. Reference-count pending terrain bakes and GPU textures by worker pool, complete body definition, wavelength and resolution; sharing does not couple lighting or material ownership. Body icons use one instanced draw with CPU-projected billboard centres to avoid catastrophic float32 cancellation at solar-system distances. Orbit shaders retain 8% opacity behind a bounded set of 12 resolved body spheres, fade distant segments, and apply a vessel-distance brightness gradient; rings use the planet renderer's physical shadows. Future patches use normalized conic-length dashes. Body labels/icons use deterministic size priority and reusable collision boxes; moons require both projected orbital separation and proximity to their parent's SOI. An optional focusId preserves the public map API and distinguishes moving references from focus changes; target offsets and logarithmic distance converge exponentially. Tracking adds clickable ancestry and expands the focused branch. Existing sim ephemeris/Kepler calls still allocate their returned states; map scratch vectors, icon matrices, conic snapshots, marker pools and buffers are reused, with geometry rebuilt only when orbital inputs change.
- **Map direct output (cx/mapviz)**: Apply tone mapping/output colour conversion only to the map's private planet materials because its callers bypass the flight HDR compositor; undo/reapply premultiplication around the transform where required. Expand Line2's screen-space quad by two pixels and evaluate capsule/dash coverage in the fragment shader so subpixel orbit lines remain continuous without relying on multisample alpha coverage. Pass the flight bake resolution through an optional constructor argument; identify vessel focus separately from the reference-body breadcrumb to animate same-parent vessel changes.
- **Integration QA lifecycle (2026-10-04, cx/qa3)**: An existing save-slot index, including an empty index after deletion, is authoritative; only an unmigrated legacy program reads compatibility keys. Docking overload exposure follows the physical attachment when parent links reverse. Recorder launch clearance near the surface uses the hull bottom to avoid counting clamp-release settling as a landing; flight physics is unchanged. Photo entry/exit uses central rebindable actions, and paused frames keep continuous flight audio silent.

- **D-005 extension — opt-in precise vessel gravity (cx/nbody):** Persist `preciseGravity` per save, absent/false by default. Sum central and all registered third-body differential forces in the dominant nonrotating frame. Keep massive bodies on existing Kepler ephemerides; this is a restricted prescribed-body approximation, including frame-origin acceleration approximation at SOI changes. Precise rails/map use tightly controlled Dormand–Prince RK45, cached body states and encounter step limits. Rails yields after accepted fleet steps, lowers warp under budget pressure, and never skips unintegrated UT. Map paths build incrementally, split at impulsive nodes, report distance minima and label truncated work. Planners/autopilot remain patched conics and warn on node execution. Lagrange markers use instantaneous pair geometry/full CR3BP roots, with independent per-save visibility. Physics, tradeoffs, sources and reproducible benchmarks are in `docs/physics/PRECISE_GRAVITY.md`; no claim of exact equilibria in the full eccentric solar system.
- **Environmental hazards (2026-10-04, cx/hazards):** Add DOM-free pressure-fatigue, isolated equipment heat-soak and axisymmetric radiation belts under `sim/hazards`, driven by physics/EVA and bounded conic sampling on rails. Preserve skin/reentry ratings and stock irradiance balance; equipment limits separately distinguish electronics from reentry skins. Kiln core/shell retain about 105 Real minutes (33 Standard) at Venus datum. Pressure ratings are per exposed part; the gas-giant depth cutoff is replaced by a below-datum dry adiabat. Radiation dose follows hardware; degraded electronics consume twice command EC/produce half instrument science and eventually lose control/science capability, while stored data survives. The best connected radiation vault applies without stacking; crew dose follows roster IDs with a warning only. Reuse comms sphere occlusion for thermal/solar eclipses. Flight data and Spacepedia use existing presentation patterns. Game calibration, source references and model limits are in `docs/physics/HAZARDS.md`.
- **Observatory UI (2026-10-04, cx/uipolish):** Shared tokens and native-element React primitives live in `src/ui/components`; feature CSS keeps layout ownership. Use locally available system sans/mono stacks, dark navy surfaces, cyan interaction and amber mission accents. Original inline SVG paths share editor/HUD icons without an icon package or remote font. Keep DOM labels/tutorial attributes intact. Audio graph initialization waits for user activation and retains music selection until then. Hydrocarbon daylight uses broad diffuse sky reflection independent of Fresnel, so Low rendering remains readable without bloom/shadows.

- **Art pass (2026-10-05, op/artpass):** Art direction, palette, material families and livery rules are in `docs/ART.md`.
  - **Textures:** Part textures are DOM-free recipes producing albedo, normal and a packed ORM map (AO/roughness/metalness in the channels three.js already samples). A pool of up to two module workers generates them and caches them in IndexedDB keyed by `TEX_VERSION`. Materials receive full-size flat placeholders immediately and update in place, so builders stay synchronous. Thumbnails wait for `partTexturesReady()`. Headless runs still use flat materials.
  - **Decals:** Markings come from one procedurally drawn Canvas atlas through a single alpha-tested `decal` material. This keeps them in the opaque pass and mergeable by static batching, at the cost of aliased alpha edges up close; transparent decals were rejected because each would be a separate sorted draw. The atlas re-uploads once per burst of allocations.
  - **Clear coat and anisotropy:** Painted families, carbon and solar cells use clear-coated `MeshPhysicalMaterial`, and MLI foil uses physical `anisotropy`. This costs extra shader work on those materials but adds no draw calls.
  - **LOD:** The Low preset builds low-detail part templates (half tessellation, no decals) through `partDetail`. Distance-based LOD for the active vessel was not added because per-part LOD switches would split VesselView static batches; far debris keeps the existing point impostor.
  - **Flight lighting:** The neutral `RoomEnvironment` in flight is replaced by a procedural PMREM sky/ground/planetshine environment. It re-bakes only when quantised up/sun/air/body-size inputs change, at most four times per second.
  - **Plumes:** Plumes use a bounded volume march (14 samples per covered pixel, 8 on Low) plus a haze shell, which is two draw calls per plume.
- **Part interaction layer (2026-10-05, op/paw):** Per-part settings live in optional `PartInstance.tweaks` / `PartState.tweaks` (thrust limiter, gimbal range/lock, crossfeed, ejection force, control-surface limit/invert, chute deploy pressure/height, deploy state, RCS block/axis mask, reaction-wheel mode, lamp on/colour) and action-group bindings in `PartInstance.actions` / `PartState.actions`. Like `PartLink`, both are an additive extension of craft/save/protocol v1: absent = catalogue behaviour, validators reject unknown keys, out-of-range values and unknown actions. Bindings are stored per part (they follow hardware through staging, docking and undocking) rather than as a craft-level table; `VesselState.groupState` holds group on/off (replaced, never mutated, because splits share it). The thrust limiter scales mass flow (and thrust); Δv is unchanged and burn time grows. Decouplers block stack flow unless crossfeed is enabled; docking ports pass flow unless it is disabled. Retractable solar arrays/antennas default extended so existing power/comms balance is unchanged; stowed arrays generate nothing and stowed antennas neither transmit nor join the comms graph. Lamps default on (matching the previous always-lit lens) and are visual only (no charge draw). Player commands (`ControlInput.commands`: part actions, groups, flight-adjustable tweaks) are one-shot, latched until a physics step like staging, dropped without command authority, and applied only by the authority: World expands groups and runs World-context actions (science, undock) before the vessel step; the room merges commands from several packets and validates them at the protocol boundary (editor-only keys such as ejection force are refused in flight); replicas never predict them. Gear/Brakes/Lights/RCS/SAS groups direct their toggles to the control's new state; Stage, Abort and custom groups flip each bound toggle per part (custom groups still record on/off for the HUD); the Lights group always includes every lamp. Abort also cuts the throttle locally. Stock crewed launchers are wired so Abort shuts down liquid engines, fires the first decoupler below the capsule and arms its parachutes; group 1 toggles retractable arrays/antennas. Default keys: Backspace abort, C lights, 1–0 custom groups (all rebindable). Flight picking is analytic against simulation shapes (unaffected by static batching), and inspector panels are positioned per animation frame through refs, not React state.
- **Flight feel (2026-10-05, op/feel)**: Render interpolation lives in the game layer (`game/world/renderInterpolation.ts`): World captures each vessel's pose before every physics step; the flight renderer draws at `ut − Δt(1 − α)` with body-relative linear position and slerped attitude, swapping fresh objects into the vessel state only for the duration of the 3D/navball render and restoring the original references (sim stays bit-identical; map view and multiplayer keep exact/own smoothing; teleports and SOI changes are not interpolated). Body-fixed scenery (flags, site, terrain) is evaluated at the same render time. Camera input moves targets that the view eases towards; Chase is velocity-relative (surface in air, orbital in space), Auto blends from horizon to orbit plane between 1× and 2× the atmosphere height (5 % of radius minimum for airless bodies). Keyboard attitude ramps at 5/s up and 12/s on release; analog input is unchanged. Rails warp increases ramp in log space (τ 0.25 s) by scaling the real dt handed to World.tick; decreases and stops stay immediate, so World's event clamps are unaffected. Warp-to uses the assist's frame-safe rate selection and physics warp inside atmospheres. Cautions use fixed thresholds (heat 75/90 % of limit, 6/9 g, time-to-ground 15/6 s below −12 m/s, stage burn < 10 s) with a 1.2 s hold. SAS gains were measured and left unchanged (no overshoot on three stock craft). New settings `launchCountdown` (off) and `flightHints` (on); hints persist in `wsp.hints.v1`.
- **Laptop performance pass 2 (2026-10-05, op/perf2):** Details and measurements in `docs/PERFORMANCE.md`.
  - **Resolution is the main GPU lever.** Medium caps the device-pixel ratio at 1 (was 1.5; a 1.5–2× HiDPI laptop shaded 2.25× the pixels through the HDR scene, atmosphere march, bloom, tonemap and FXAA). High keeps 2. Adaptive render scale is on by default and now judges one-second windows of missed vsync intervals plus GPU time from `EXT_disjoint_timer_query_webgl2` when available (CPU-bound slowness no longer lowers resolution; increases back off after oscillation).
  - **First-run tiering:** `util/gpuTier.ts` classifies the unmasked WebGL renderer string; software rasterisers, Intel HD/UHD/older Iris and mobile GPUs start on Low, everything else on Medium (High stays opt-in). Settings carry `graphicsProfile`; existing players are re-tuned once (their preset, toggles and adaptive flag are replaced, with a Space Center notice). Bump `GRAPHICS_PROFILE` to re-run it.
  - **Low** keeps half resolution, no bloom/shadows/clouds/scatter, and now also uses 8/3 atmosphere steps (was 10/4) and 35% of the launch-site vegetation (even golden-ratio thinning).
  - **Shader stalls are treated as frame-budget bugs.** The flight scene and map are compiled with `compileAsync` behind the loading screen; the burst flash light stays resident at zero intensity because toggling visibility changes every program key; the shadow type is set to `PCFShadowMap` up front because three r18x silently replaced `PCFSoftShadowMap` at the first shadow render (invalidating all precompiled programs). Production builds disable `checkShaderErrors`.
  - **Draw calls:** part templates regroup multi-material ranges and merge unnamed same-material sibling leaves in their parent frame (animation hierarchy, functional names, userData and nozzle/bell names are preserved). Launch-site vegetation is bucketed into 1.4 km cells so the vessel-hugging shadow camera and frustum culling skip it.
  - **Loading:** launch-site canvases are reused hub→flight and cached as PNG in IndexedDB keyed by arguments + drawing-code hash (`render/core/textureCache.ts`); part textures use the art pass's worker/IndexedDB pipeline (this branch's interim part-texture cache was dropped in the merge). The menu loads three.js on idle; the Space Center/editor prefetch the next scene's code. The editor renders only on change (2 Hz safety net).
  - **Rejected/deferred:** quarter-resolution bloom (≈0.2 ms estimated at 1080p, visible softening); drawing the navball through the main context (a second WebGL context remains, but identical frames are skipped); rewriting ephemeris allocations (GC measured at 0.2–0.4 ms/frame; sim-owned and determinism-sensitive).
  - Fixed during the merge: low-detail part templates were cached under the high-detail key, so every Low-quality part build re-ran its builder.
- **Classic flight HUD layout (2026-10-06, op/hudksp):** The owner (a veteran of the genre classic) asked for its 1.12 layout and controls while keeping our extras. Layout conventions are reproduced; every glyph, colour and string is original. Supersedes D-015 First-play UX's left dock: top-left warp arrows (level indicator, blocked levels shown, click to set) + MET/UT clock (click swaps); top-centre six-digit tumbler altimeter (click: sea level ↔ terrain, remembered) with clickable status lamps (gear, brakes, lights, stage lock / SAS, RCS, abort, custom groups); top-right toolbar of draggable app windows (resources, flight data, science, crew, assist, target, comms; orbit strip, settings, help actions), open apps remembered per session in `wsp.hud.apps.v1` (sessionStorage); bottom-left staging stack (next stage at the bottom, identical parts grouped, fuel/heat gauges, collapsible, Δv tag beside each stage, stage-lock and docking-mode toggles); bottom-centre navball cluster (G meter, SAS/RCS, two-column SAS glyph buttons mirroring the navball markers, throttle arc, speed mode, burn block); bottom-right crew portraits (EVA, disabled IVA), MAP and camera buttons. Orbit readouts moved to an orbit strip shown in map view and optional in flight. Staging-icon highlight is a screen-space ring, not a material change, to avoid shader recompiles and batching splits.
- **Maneuver burn readout contract (op/hudksp):** `Telemetry.maneuverBurn` (`flight/controller/burn.ts`) is derived from `World.nodes[0]`, so any node editor feeds it without extra API. The node fixes a target velocity at its time on the then-current orbit; remaining Δv is that minus the osculating orbit's velocity at the node time (editing a node re-anchors). Burn time spends staged Δv in firing order at full throttle; "start burn in" is half the burn before the node.
- **Classic key layout (bindings layout 2):** U lights, O EVA (plus portrait buttons), C IVA notice, F1 PNG screenshot of the flight camera, F2 hide UI (world-space labels remain), F3 flight results, Shift+F1 help, Shift+F3 flight data, Alt+L stage lock, hold F momentary SAS toggle, [ / ] previous / next vessel. Saved maps carry `__layout`; a layout-1 action still on its old default moves to the new key unless another action already uses it. A bound modifier chord suppresses the plain-key fallback (Shift+F1 never also screenshots). Tab map focus is left to the map view.
- **Map and maneuver UX (2026-10-06, op/mapksp):** Reproduce the classic map's interaction conventions with original glyphs. Clicking the active trajectory places a node directly (no popup); the ghost marker, apsis/encounter markers and gizmo hit tests use CPU screen projection rather than raycasts so they match what is drawn. Gizmo handles are rate controls — Δv per second = 400·x^2.5 for pull x of 4–140 px (≈1 m/s² at 20 px), ×0.05 in fine tune; wheel steps are 0.1 m/s (0.01 fine). Node sliding projects the cursor onto the node's own conic within ±½ revolution and prefers the current revolution where the loop overlaps, never before now+5 s or past the conic's SOI exit. The current orbit stays drawn as a full ellipse past a node; post-node patches use a separate orange family and are exempt from the vessel-distance fade so far encounters stay readable. `World.nodes` stays the single source of truth and is kept time-sorted by the map so `nodes[0]` is always the next burn for the HUD readout and node executor. Markers are pooled DOM elements decluttered after body labels (pinned > encounters/impact/closest approach > apsides). The flight map overlay keeps Ap/Pe/Inc in the HUD orbit strip and shows only focus path, period and gesture hints. Focus cycling (Tab, Home/`) is handled by the map's own key listener so Shift+Tab can reverse without a second binding. Lazily shown map objects (gizmo, ghost, dashed trajectory variants, approach line) are made visible for the warm-up `compileAsync` pass so the first node does not stall on a shader compile.
- **Map visual fidelity (2026-10-06, op/mapviz2):** Line widths are CSS px (the map renders at device resolution). One orbit shader draws the core, a dark rim and an optional glow with analytic coverage of one device pixel. Body orbits use rim only, trajectories use rim plus glow, and the glow runs through dash gaps. Dash scale is recomputed per frame from px per metre at the focus distance. Conics are sampled adaptively, splitting while the polyline turns more than 1.2° per vertex. Open and escaping arcs are clipped at the SOI exit, and apsides beyond the SOI are not marked. Fades never go below 35 % (focus) / 45 % (vessel) / 10 % (behind a planet). A body orbit whose projected radius exceeds 1.5–6 viewport diagonals is drawn at ≤40 % with a screen-edge fade. Moons show once their orbit is ≥14 px on screen, or ≥5 px around the focused or reference body, with an alpha ramp. Patches in a non-ancestor SOI are placed at that body's offset from its reference ancestor at the encounter time (the classic convention). The flyby therefore shows the usual small discontinuity at SOI exit, because the moon moves during the flyby. Gizmo handle offset = clamp(18 + 0.8·orbitPx, 24, 58) px, and handles hide below a 3 px orbit radius. Sprite sizes are CSS px, not viewport fractions.
- **Flight graphics fidelity (2026-10-06, op/gfx):** Medium renders at device resolution (maxPixelRatio 2, Retina included) with SMAA; FXAA remains only on Low (still half resolution, no bloom/shadows/clouds). High keeps 4× MSAA on the HDR target and adds SMAA for shader aliasing. TAA was rejected: floating-origin rebasing and the moving chase camera make history reprojection fragile for little gain at DPR 2. Adaptive resolution (default on) starts from the GPU tier (strong 1.0, mid 0.75, weak 0.6), jumps with GPU timer data to the scale predicted to fit 80 % of the budget (pixels ∝ scale²), reacts after one window when severely over budget, and only treats "GPU timer idle" as CPU-bound when the main thread is actually busy (timer queries miss compositing). Expensive procedural fields are baked once on the GPU into cube maps in strips over the first frames (`render/core/proceduralCube.ts`): Earth's cloud field (RG8: density, fair-weather cumulus potential; 512/1024/1536² per face by preset) and the Milky Way. The cloud shader adds distance/footprint-faded detail and cumulus cells, Henyey–Greenstein forward scattering and grey bases from below; the same map casts cloud shadows on terrain, scatter, far sphere and ocean. Aerial perspective for terrain/ocean and the ocean's reflected-sky march are per vertex (smooth along view rays). The Earth aurora volume rejects rays that cannot reach the polar ovals or the night side before marching. Quadtree culling bounds of submerged chunks include sea level. Vessel shadows: PCF radius 2.5, texel-scaled bias, depth range to 1.5 km past the vessel. Tone mapping stays ACES after an AgX comparison (AgX was flatter with no gain). GLSL portability: no `smoothstep` with edge0 ≥ edge1 and no `pow(x, 2.0)` on possibly negative x — Apple's Metal backend extrapolates/NaNs these (cause of the owner's green screen wash); `tests/glsl-portability.test.ts` enforces it.
- **Coherent Earth cloud systems (2026-10-06, cx/clouds):** Replace runtime thresholded cumulus cells with broad baked fronts, hemisphere-dependent cyclone curls, an ITCZ, subtropical gaps and marine stratocumulus. The latter use a 128×64 land mask sampled from the actual fictional terrain; the cloud field stays body-fixed so its coastal decks do not drift over continents. All coverage and shadow density live in the same R8 cube map (512/1024/1536 faces, trilinear mipmaps, 4× anisotropy). Fine noise only modulates existing cover, with each octave independently footprint-filtered and viewing-distance-faded. Retain forward scattering and grey undersides, but reduce self-shadowing on cloud tops. Rasterize the back of the conservative shell once and write the analytic hit's logarithmic depth, including when the camera is between the true layer and the proxy mesh. This avoids running the full shader on both sphere faces without losing clouds behind terrain depth. This is static procedural weather, not a meteorological simulation.
- **Moon transfers: dominant-body physics frame, first window, KSP-like map gestures (2026-10-06, op/moonxfer):** Unpacked vessels now always integrate in the dominant body's translating frame (`integrateRelative` for every body, previously only small bodies and precise gravity). Heliocentric integration with only the dominant body's gravity omitted that body's own acceleration (≈5.8 mm/s² for Earth around the Sun, ≈2.7 mm/s² more for the Moon around Earth), so a vessel at 1× drifted ≈0.115 m/s per 20 s off its conic and the map's Moon encounter moved by hundreds of km at every 2 s prediction refresh. The new frame is exactly the patched-conic model: physics, rails and planners agree to ≈1e-4 m/s per 20 s. Real-scale drift that remains at low altitude is genuine drag. The OFF-mode golden trace hash in `tests/nbody.test.ts` was regenerated once for this intentional change. The child-body transfer planner refines the first departure whose analytic Hohmann miss is within 0.9 of the target SOI (followed to that window's local minimum). It falls back to the best window of the lunar period if refinement misses by more than max(5 km, 5% of the radius). Waits are bounded by the plane geometry (≤ about half a lunar period from a 28.5° parking orbit), not a month-long search for marginal gains. Map wheel/pinch always zooms (0.0016 log units per pixel; line/page delta modes normalised; ctrl+wheel pinch ×8; ±400 px clamp per event). Only Alt/Option+wheel over a handle steps Δv. Node centres win hit-testing (16 px) over handles. Handles keep a constant 60 px arm at every zoom, are stretched up to 5× when foreshortened, and are hidden if still under 32 px (pointing at the camera). Focusing a body that the trajectory enters draws its patches around the body now, like the target-relative view in other orbital games. The focus frames 1.8× the body's SOI and always shows its periapsis marker. Encounter captions and the node menu carry the encounter periapsis. "Plan transfer" frames the target's orbit.
- **CPU/memory pass 3 (2026-10-06, op/cpuperf):** Benchmarks run on the real GPU (Windows Chrome over CDP) with interleaved A/B, because the shared browser/GPU makes sequential before/after runs unreliable. Simulation speed-ups must be exact: bodies are culled only by provable heliocentric distance bounds (`sim/orbit/bounds.ts`; brute-force equivalence test), and contact skips the 3-sample ground evaluation only for points more than 5 cm above the local surface (penetration depth is negative there); determinism traces stay bit-identical. Scene owners tear renderers down with `render/releaseRenderer.ts` because three r186 otherwise keeps every renderer reachable through shared materials/geometries/textures and the module-level DFG LUT. HUD telemetry is structurally shared so memoised HUD parts bail out. Rejected after measuring: a multi-time ephemeris cache and a per-orbit rotation cache. CDP CPU throttling was dropped from the suite as unreliable on this setup.

- **Flight effects polish (2026-10-06, cx/vfx):** Use a single capped instanced-billboard pool (128/512/1024 particles on Low/Medium/High), retaining GPU age/expansion and adding ballistic acceleration. Float64 emission positions are made anchor-relative before float32 upload. Billboards replace point sprites so billowing clouds are not limited by the driver's point-size range. Terrain intersections use the existing tangent-plane fade, without another depth pass. Atmospheric exhaust is density-gated; airless impingement produces short ballistic regolith only when a nozzle points toward nearby ground. One permanently resident, unshadowed point light is shared between throttle-weighted engine glow and event flashes. RCS is render-only nozzle selection using the sim mixer convention, axis masks and remaining propellant; it does not change simulation thrust. Transonic condensation uses dense Earth air as a documented humidity proxy because no weather/humidity state exists. Retain existing fuel-specific analytic plumes and their pressure-dependent profiles. Heat distortion and wingtip vortices remain deferred to avoid another scene-buffer pass. Re-entry uses a monotonic lathe profile, correcting the old crossing from the front cap into its wake.
- **Procedural sound polish (2026-10-06, cx/sound):** Keep one gesture-unlocked Web Audio context across scenes, with 134 persistent nodes / 39 sources for reusable engine, airflow, machinery, nearby-vessel and music buses. Scene exits ramp flight pools to silence and retire effects; outgoing music oscillators stop after their three-second crossfade. Full disposal stops/disconnects everything. Pause and document visibility suspend the context and music scheduler, including when visibility returns while still paused. No downloaded audio, new assets, dependencies, AudioWorklets or per-frame synthesis buffers. The flight adapter samples at 20 Hz and reuses engine aggregates, spatial slots, mechanism state and its AudioState; existing world queries still own their internal allocations. Shared pure `flightRumble` drives both launch/buffeting sound and camera vibration. Four nearest thrusting vessels within 2 km use camera-relative stereo pan and distance/air attenuation; distant explosions attenuate and remote vacuum sounds are silent, while the active craft retains faint structure-borne sound. Master compression has a final soft ceiling; ordinary voices stop at 210 nodes, reserving room for UI/alarms up to the hard 234-node cap. Interface/alarms get a separate persisted slider; music ducks under thrust, dynamic pressure and heating. Titan/Mars/Venus airflow has a lower/brighter/lower spectral bias respectively, on top of actual pressure and Mach. The mission stinger currently follows newly completed program contracts in flight; scenario debriefs remain fully silent because they pause the entire audio clock. A real listening pass is still needed for artistic balance; the automated Chrome/OfflineAudioContext probe verifies graph lifetime and signal levels, not perceived quality.
- **Numerical-rails test timing (cx/sound verification):** The existing radiation regression assumed `advanceRailsTo` accepts a step in its first 8 ms wall-time budget. On a cold worker it can legitimately yield after rejecting/refining the initial step, with UT unchanged. The test now allows up to 16 frames until the first accepted step, retaining its positive-time, part-dose and crew-dose assertions. No physics or integrator behavior changed.
- **Render snappiness (2026-10-06, op/snappy):** Fill cost at DPR 2 is the lever for the owner's M-series Mac, so per-pixel work that is invisible is removed rather than quality knobs lowered: Earth night lights early-out in daylight; sky rays that hit the ground sphere march ≤ 4 steps (terrain, ocean or the far sphere always cover them; log-depth fragment writes defeat early-Z, so hidden pixels otherwise pay the full march — vertex-computed log depth was rejected because it breaks near-plane clipping of a shell that surrounds the camera); site aerial perspective uses 1/2/4 segments by distance (< 4 km / < 20 km / beyond; the per-segment integration is exact in a homogeneous medium). Terrain LOD screen error is measured in device px × √(pixel ratio): unchanged at DPR 1, ≤ 2.5 CSS px on Retina, ~30 % fewer chunk draws. A material drawn by both `InstancedMesh` and plain meshes must use `instancedVariant()` (three re-resolves the program on every alternation). Map overlays write styles only on change and position with `translate3d`. Shader warm-up compiles one representative per program configuration in ≤ 8 ms slices, rescanning for late objects, then pre-pays uniform introspection and texture uploads; at most one non-focus planet renderer is created per frame. Adaptive resolution also triggers on a steady mean frame interval > 1.12× target (120 Hz displays quantise intervals; Mac browsers may lack timer queries) and judges reductions as an episode: once 0.25 below the starting scale with < 7 % better mean interval, it restores the scale and pauses reductions (20 s, doubling to 160 s). Rejected for a visible-quality cost of 0.2–0.3 ms each: FXAA instead of SMAA and quarter-resolution bloom at DPR 2. Measurement uses interleaved A/B plus `gpu-knobs.mjs` (GPU-process busy time; the timer query misses ~5 ms of DPR-2 compositing on the test desktop).

- **Part surface art (2026-10-06, cx/partsart):** Keep original procedural PBR atlases and the existing hardware/LOD hierarchy. Reduce oversized paint rivets, weld relief and edge chips; use continuous folded-film normals for MLI instead of discontinuous random facet planes. Nozzle extensions use one axial temper ramp, a rougher oxide finish and a contour with a finite exit angle. Bevel only small RCS housings and leg clevises/brackets (Low retains boxes); keep the same material buckets. Hangar lighting gives more broad reflected fill. Flight reflections retain PMREM with a 128-face sky/planet disc including a terminator, quantised and refreshed at most once a second. No downloaded assets or additional runtime screen-space passes.
- **Batched part heat (2026-10-06, cx/partsart):** Fix vessel rebuild restoring cold template materials after PartHeat created its clones. Store skin/nozzle black-body radiance in a bounded shared 128×64 float texture; each vertex or instance carries its part's lookup index. Retain this compact lookup rather than streaming RGB vertex attributes: the latter passed the cold-craft budget but added about 1.5 ms when all 30 parts changed heat; the lookup measured 5.36 ms cold / 5.30 ms changing heat on the same final fixture. Early noisy non-paired measurements are retained in the evidence; final acceptance uses adjacent randomized pairs. Thermal material variants are shared by source material, and instanced variants retain the shader patch and stable program binding. Static batching retains the original geometry identity, so independent temperatures do not split draws. Eight-second nozzle heating and eighteen-second cooling provide burn history. Slot release clears emission; staging/stress rebuilds preserve indices. Skin glow still uses the hottest of the simulation's six skin nodes (a render approximation, not a physics change).
- **Coastal ground art (2026-10-06, cx/groundart):** Retain the original procedural pad/trench/tanks and enrich their material families and façades in existing merged batches. Coastal vegetation uses branched trunks and irregular needle crowns with vertex ambient tint, instancing, cheap wind and a screen-door distance fade. Windows use a cached emissive mask and astronomical dusk switching; pad work lighting is a bounded material wash rather than dozens of extra lights. All positions remain local/floating-origin. No external art or textures.
- **Ground detail and shadows (cx/groundart):** Coastal grass/sand colour variation is evaluated in the existing terrain workers and far bake; collision heights, sea level and the launch plateau are unchanged. Reuse existing triplanar octave samples for grass/thatch and stronger lunar/Mars grain, with distance fades. Reuse the single solar PCF depth map for Earth terrain; widen its footprint to 420 m on the pad and 3 km in the Space Center instead of adding a cascade/pass. The r186 sampler uses comparison depth storage, including a complete 1×1 fallback for standalone previews and shadows-off rendering. Tree crowns crossfade to coarse instances over 1.2–1.6 km. Planet ambient floor is 0.004 linear (artistic readability, alongside existing physical planetshine); settlement masks remain fictional coastal/temperate populations with filtered street detail and a daylight early-out.
- **In-the-moment cues (2026-10-06, cx/cues):** Extend `World.message` rather than introduce a competing toast bus: four live messages, eight-second identical-message cooldown, real-time expiry, polite live-region announcements. Keep sustained hazard lamps distinct from event notifications. Pure refusal explanations do not change staging or warp physics; preserve separator-only stages and stage action groups. Preflight checks are advisory, use runtime fuel topology and separator cuts, and link to existing editor part selection. Aero warning samples the existing force model at small angle of attack (static launch estimate, not a stability guarantee across fuel states/Mach). Persist contextual tip dismissals in optional `SavedWorld.seenTips`, compatible with old saves; Settings' existing hints toggle governs all tips. Runtime errors unmount the scene to dispose loops/audio and offer copy-report, hub return and existing-quicksave restoration; never write a recovery save from possibly corrupt state. Terrain worker failures forward an explicit browser event; texture/planner workers retain their existing handled fallback/error paths. No simulation physics or art changes.

- **Flight feel pass 2 (2026-10-06, op/feel):** Intentional physics changes, each measured with scripted flights in Node; no determinism golden trace covers them (none needed regenerating — the full suite passed unchanged apart from the two assertions noted).
  - **Hold-down clamps:** staging on the pad simulates the vessel (engines ignite and spool) while pinning it to the pad; release when thrust ≥ weight, or straight away when there is no thrust / it settles below weight, and after 3 s at most. The pin follows the build-frame origin, not the COM, so draining tanks or dropping a part on the pad does not shift the structure (was 7–12 mm). A save made mid-hold resumes holding. `world-regressions` now accepts "staged and held" as well as "physics".
  - **Staging:** decoupler impulses raised ~4–6× (e.g. Snap Ring 1 300 → 2000 N·s) and liquid engines on a dropped piece lose throttle at once (solids burn on), so spent stages fall clear instead of hot-staging into the vessel. Impulses do not register on the G-meter (it reads forces), so no spurious G warnings.
  - **Valved suspension:** legs and wheels damp 1.6× on compression and 3× on rebound (substep sizing uses the rebound value): a firm touchdown is absorbed rather than handed back as a bounce.
  - **Bogie Main Gear** spring 150 → 300 kN/m, damper 16 → 30 kN·s/m: the Daybreak (9.8 t) bottomed its mains on the travel stops at rest (290 mm static sag vs 280 mm travel).
  - **Runway spawn** solves the static rest pose on the gear (COM sink, pitch, roll so spring forces carry the weight with no moment) instead of dropping the plane onto uncompressed gear. `world-runway` now allows the settled ~1° nose-down attitude at spawn and checks it does not change.
- **Camera (op/feel):** the orbit point is eased (critically damped, τ 0.3 s) across COM jumps from staging/docking, and render interpolation interpolates the build-frame origin, so neither the camera nor the drawn vessel jumps. The automatic reframe when staging shrinks the vessel eases with τ 0.6 s (wheel zoom keeps 0.14 s); a vessel switch keeps the fast ease. Camera shake is an Accessibility slider (0–1.5, Reduce motion forces 0) and hard touchdowns kick the view from 1.5 m/s (none) to 9 m/s (full).
- **Controls (op/feel):** trim on Alt + attitude keys (0.2/s, ±0.5), Alt+X clears, applied only while SAS is off (SAS would fight it as pilot input) with a dimmed TRIM readout while suspended. Fine control (Caps Lock / hold Alt) also slows Shift/Ctrl throttle to 0.2/s. SAS gains unchanged: every standard stock craft steps 30° without overshoot (≤ 1° past) and without wobble; the fully fuelled ~240 t stacks have only a 2 kNm pod wheel without RCS and turn slowly — physics, not tuning.
- **Warp feedback (op/feel, merged with cx/cues):** cx/cues' `whyCantWarp` covers thrust/atmosphere; `warpRefusal` (`game/timewarp.ts`) adds the altitude the next rails rate needs ("Cannot warp to 100k× below 389 km altitude") and the maximum, through the cues' deduplicated message stack.
- **Vessel art pass 2 (op/partsart2):** baked per-vertex AO and large-scale weathering go through `vertexColors` on *every* part material rather than an extra texture or shader patch. This keeps one program per material (91 programs before and after), and the static batches and instancing still merge because every template mesh carries a `color` attribute. AO is voxelised per rigid group, so deployable subtrees never receive shadows baked in another pose. The painted-skin texture went from 512²/1 m to 1024²/2 m, with materials repeating it at 0.5. This gives per-panel tone variation without visible 1 m repetition, and seams sized for 10–20 m viewing. The existing 8.5k-triangle part budget was kept by trimming ring and bolt counts instead of raising it; new fine geometry is High-detail only.

- **Hangar presentation and frame budget (2026-10-07, cx/hangar):** Keep the craft visually dominant with dark matte cladding, a lower ochre service gantry, recessed work bays, restrained fixtures and earlier blue atmospheric depth. Reuse procedural floor markings/roughness and the one-time box-projected hall probe; scale the floor's specular response inside its existing shader patch instead of enabling extra physical-material features. Read the contact texture's radial alpha directly (the old green-channel alpha-map hookup lost the intended fade). The deck uses this approximate contact footprint; craft self-shadows remain. Cache the editor shadow map during stationary assembly/camera orbit, invalidating on session edits or held-part motion, and omit coplanar printed decals from shadow casting because their hull already casts the silhouette. Use editor-only material clones for stronger accent/charcoal/engine separation; shared flight materials and shader features are unchanged and covered by a regression test. Attach nodes are camera-facing hollow rings with a dark keyline and 6–10 CSS-pixel radius. No new light, screen-space AO/outline pass, downloaded asset or flight shader variant. RTX 3060 Ti evidence, fixed-camera before/after images and the randomized paired benchmark are in `docs/screenshots/hangar/README.md`; both steady renders and forced shadow rebuilds were measured against main `f4784124` at Medium/DPR 2 and rechecked after integrating main `94e5930e` (renderer/fixtures unchanged). Floor reflection/contact are artistic approximations, not live craft reflections or physically exact AO.

- **QA bugfix pass 5 (2026-10-07, op/bugfix5):**
  - **Editor draft per program:** the remembered editor craft is now keyed `wsp.craft.v1.<programId>`; the unscoped `wsp.craft.v1` is only the legacy/no-program draft. An emptied editor is stored as an explicit `null`, not as a missing key. Save slots also carry the draft (`SaveSlot.craft`; an import validates it and drops an invalid one). Load restores the program's *latest* draft, or the slot's draft when this browser has none (e.g. an imported save), or an empty editor. It never keeps the previous program's craft. Loading an older manual save therefore brings back the program's current draft, not the draft from when that save was written. A new program clears the craft in the same store update that switches `saveId`.
  - **Controls overlay (updated 2026-10-20):** the reference pauses single-player simulation and suspends flight input immediately (`FlightController.setModalOpen` also releases held input). A large reference must not hide an advancing flight, especially at accelerated time. Closing restores the prior pause and warp state; opened from the Pause menu, it returns to that menu without resuming. Focus enters the modal, stays inside it and returns on close; Esc closes it first. Multiplayer suspends local controls with neutral input while the authoritative shared clock continues, as stated in the dialog. This replaces the earlier input-only reference behavior; the separate first-flight quick-start card remains non-modal.
  - **Modifier chords:** a chord bound to a flight/EVA action (Alt+L, Alt+X, Shift+F1…) consumes its key until that key is released. It neither fires the plain key's action (existing) nor drives the plain key's axis (new; L translate-right leaked at 35 % fine authority). Alt + attitude keys trim without deflecting (unchanged). An *unbound* Alt + translation key still translates at fine authority, because Alt is hold-for-fine. These rules are documented above `isFlightChord` in `input/bindings.ts`.
  - **Editor toolbar:** below 1200 px, the file (new/load/save), sharing and CoM/CoT/CoL tools collapse into a "More tools" menu (⋯), which also shows mass/parts/height/Δv. Below 1100 px, the Parts stat and the Actions label hide; below 900 px, the stats hide (the staging panel still shows total Δv). The middle tool area clips (`min-width: 0; overflow: hidden`) instead of pushing Launch/Exit off screen, which covers long names and UI scale. The toolbar is raised to z-index 6 so its menu draws above the side panels.
  - **Failed saves:** storage write failures are reported through `game.saveError` and shown by `SaveErrorNotice`: a non-blocking, App-level notice that auto-dismisses after 12 s and survives scene changes. They never throw into handlers, because the ErrorBoundary treats *any* uncaught window error as a crash. `trySaveWorld` is the non-throwing save. Tracking Station, `saveProgram`, settings and editor-draft writes report through this path. Manual "Save as…" and the editor craft save show the friendly storage-full text inline, and validation errors keep their own text. The texture-cache IDB `put` inside a cursor callback is now guarded, since a throw there reached `window.onerror`. Settings failures are reported as well; a slider drag only refreshes the same notice.

- **Launch aero advisory (2026-10-07, cx/balance):** Selene is passively unstable early in ascent but controllably stable: headless normal ascent stays below 12° AoA above 1 kPa, without flips. Replace the single fully-fuelled 100 m/s CP test with symmetric 5° perturbations on both lateral axes, launch-stage runtime fuel draw/CoM travel (0–80% burn), Mach 0.3–2.5, and a 25 kPa pressure envelope. Include actual neutral/control-surface forces and launch-engine gimbal authority, reserving half for guidance/damping; no wheel authority credited. Warn for negative control/restoring margin. This is an advisory for SAS-assisted powered ascent, not proof of passive stability or an unpowered/reentry guarantee. Physics is unchanged.

- **Career accessibility (2026-10-07, cx/balance):** Add Firstlight, a two-stage foundation-only Standard orbiter (4.14 km/s, 7,456 cr), and move named orbital/lunar essentials earlier without changing unrelated research assignments. Early contracts target Earth; Moon SOI commissions follow Earth orbit and first propulsion research; lunar surface commissions require Moon arrival plus propulsion/structures tier 1. Interplanetary offers also require late propulsion and power. Add a first-Moon-arrival milestone (35 science, 40,000 scaled cr) and improve orbit/flyby advances/rewards. Repeatable emergency funding in Mission Control restores 8,000 scaled cr for −5 reputation, independent of active slots; declines cost nothing. This deliberately permits recovery after arbitrary losses, rather than enforcing a permanent financial fail state. Existing accepted contracts and saves remain valid.

- **Tier/scale balance analysis (2026-10-07, cx/balance):** Runtime-staging tables exposed larger-scale stock orbiters requiring propulsion tier 3 despite their three-metre launch hardware. Move the named three-metre tanks, Tempest and Foehn to tier 2; both Challenging/Real orbital reference paths now cost 280 science, with five-metre expeditions still later. `scripts/balance-analysis.ts` and the tested campaign ledger reproduce stock costs/Δv/unlocks/advisories, tier envelopes, scale budgets and a 12-mission Standard learning route. The ledger verifies unlocks and affordability, credits actual subject decay with equipped sensors/EVA assumptions, pays full launch costs and assumes no salvage. It reaches orbit on mission 4 and Moon flyby on mission 11. Harder-scale mission counts are analytical estimates; physics flights verify the hardware independently. See docs/BALANCE.md for scope and tables.

- **Vessel art pass 3 (op/partsart3):**
  - **Soot is baked per craft from the actual nozzle exits** (`render/parts/soot.ts`), not into templates. It covers base recirculation along the engine bay and a plume cone with a near-field wall jet, scaled by exit radius, with a far-field fade. An engine never soots its own part.
  - **It writes the existing `color` attribute**, so there is no material, define or shader change. In flight it modifies PartHeat's per-part geometry copies in place. In the editor it clones the shared template geometry and releases it with the part. Sooted static parts skip instancing.
  - **Telescoping links use an exact `aim` constraint in `setPartDeploy`.** Linear Euler interpolation left the leg braces about 19° off their attach point mid-deploy.
  - **Darker hardware on a shared material uses a baked vertex tint (`tint()`)** instead of another material. Examples: solar back truss, strut wiper, wing spar lines. This keeps each solar panel at two draws and keeps the part material set at 51.
  - **The leg design was trimmed after the first paired run** (+0.33 ms, 1,079 draws). The braces became two-piece trunnion telescopes, the pad merged with its ribs and the pad bolts were dropped. The 600-pair acceptance is +0.20 ms against the +0.4 ms budget.
  - **Fine hardware is High-only.** A test now pins every part's Low triangle count at < 5k and ≤ High.
  - **Wing "NO STEP" stencils were dropped**: mirrored partners can only be rotated, so one wing of each pair would show them upside down.

- **Advanced graphics (2026-10-07, cx/gfxsettings):** Add opt-in Ultra (4096² sun shadows, 48-quad chunks, 1 px terrain error / 0.75 m finest spacing, 1536 m scatter radius, 32/12 atmosphere samples, 4096-wide surface bake, 24k stars, 2048-particle pool). Keep a typed base preset plus persistent `advancedGraphics` overrides and `graphicsCustom` for the visible Custom state; selecting a preset clears overrides. Earth gets the shared texture/atmosphere/cloud/ocean/night-light contract; existing renderers consume it without implementing new Earth art. Graphics profile 2 migrates established profile-1 choices without re-running auto-detection; fresh devices still start Low/Medium, never Ultra. Resolution/AA/shadows/bloom/particles apply live; structural resources rebuild single-player flight from its snapshot (multiplayer applies them on re-entry). Frame caps 30/60/120/unlimited pace flight/hub/editor/tracking; adaptive resolution uses the selected cap as its budget, with the existing 60 fps goal for unlimited. Ultra uses the existing single shadow map because cascades are not implemented. Bound the surface-to-far-texture switch at the existing High threshold and always retain terrain within 10% of the surface: increasing texture quality must not remove pad terrain. Dialog height is bounded to the viewport with a scrolling content area and persistent header/Done control.
- **Real Earth terrain (2026-10-07, cx/realearth):** Replace invented continental geography with NOAA ETOPO 2022 v1 60-second ice-surface elevations/bathymetry (CC0). Reproducible Node/GeoTIFF pipeline produces a 4096×2048 signed metre grid, 16 MiB; source and derivative hashes and exact north-first pixel-centre projection are in `public/earth/manifest.json`. Float64 bilinear sampling wraps longitude and blends outer half-rows to constant poles. Relief uses `surface.relief / 8800`, preserving s^0.8 scaling. Sub-grid noise is slope/elevation limited to 120 real metres and cannot change coastline signs. The 3 km launch plateau, 3.5 km blend and 10 m elevation remain unchanged; no regional invented coast/river override survives. The prescribed Cape coordinate lies in a shallow coastal-water cell even in the 60-second source, so the existing artificial launch plateau is necessary and explicit. No golden physics traces were changed (terrain/science/nbody targeted tests pass).
- **Earth loading/compatibility:** Host initializes immutable grid before terrain creation; sim only accepts buffers, no fetch/DOM/three. Browser fetches once, workers receive once (shared memory if cross-origin isolated, 16 MiB copy per worker otherwise), tests/server load disk. PWA precaches the binary. Retain all old science biome IDs as an identity save migration, preserving subject keys, science decay, onboard data and contracts; extend with forests/rainforests/tundra. Cover is approximate geographic climate, not measured land cover. Original station IDs/names now use inland Iberia and southeastern Australia plus Cape; original Florida airfield IDs remain. See `scripts/earth-data/README.md` for integration and limitations.
- **Real Earth verification detail:** Interpolate per-vertex roughness so procedural amplitudes do not step at data-cell boundaries; blend ridged detail into rugged elevated cells and use rolling detail elsewhere. Shores require a cell crossing sea level, avoiding classification of low Amazon rainforest as a beach. Existing science IDs are unchanged. Actual browser chunk-worker code is exercised in a separate Node worker isolate with exact heights and mesh-array equality. A 1,000-step/20-second Kestrel ascent matches original terrain bit-for-bit (`0e3bc561…01583`); the nbody golden trace also remains unchanged. Small islands/coastlines and peaks/trenches below ~9.8 km equatorial grid spacing are smoothed; climate colours are regional approximations, and the existing liquid plane does not model distinct inland-water datums or below-sea-level dry basins.
- **Zen music compatibility (2026-10-07):** Retain native `cancelAndHoldAtTime` when available; otherwise capture the current gain, cancel pending automation and anchor that value before the existing fade. This keeps scene transitions compatible with Firefox-based browsers without disabling music or changing browser settings.
- **Real Earth from orbit (2026-10-07, op/earthgfx):** Use public-domain NASA imagery: Blue Marble Next Generation monthly colour (no shaded relief: lighting is dynamic), Black Marble 2016 lights, the Blue Marble cloud composite, and GIBS GHRSST MUR L4 mid-month sea ice (2019), with a Natural Earth + imagery water mask. Build is reproducible (`npm run earth:imagery`, hashes in the manifest). Git holds the bundled 2k/4k base (≈ 13 MB, PWA-precached) and the 8k pack (≈ 25 MB, fetched on demand, Cache Storage); the 16k pack (≈ 73 MB) is built with `--ultra` and hosted with the app, otherwise Ultra falls back to 8k. WebP over KTX2: Basis encoders are not in the toolchain and UASTC at 16k would be ~100 MB per month to download; the cost is GPU memory (Ultra ≈ 0.7 GB), documented in the Advanced menu. The water mask is a separate lossless image merged into the colour's alpha on the GPU (sharp and some browsers premultiply alpha, destroying colour under transparent texels). Season = Sun's ecliptic longitude, not UT (scaled presets shorten the year). Imagery colour is mapped to reflectance by a luminance-only curve (Blue Marble is display-stretched); open-ocean water takes only the colour above Blue Marble's flat ocean fill (avoids amplifying compression blocks). Glint uses Cox–Munk slope statistics as GGX roughness with a latitude wind climatology (High/Ultra: windier under cloud). Real clouds replace the synoptic bake when loaded (procedural fallback). The atmosphere was judged good enough at the limb/sunset band; a Bruneton/Hillaire LUT was not added.
- **Earth imagery performance contract (op/earthgfx):** Medium must not cost more than main: Medium samples imagery bilinearly with 2× anisotropy and an analytic sky reflection over coast water; High/Ultra add bicubic magnification, marched reflections, cloud-top relief and weather-coupled glint. Two invisible savings pay for the imagery on Medium: ocean wave octaves beyond their fade distance are skipped (main multiplied them by zero), and terrain provably under the opaque ocean (≥ 10 m below the datum under open, ice-free water, tested per vertex) returns before shading — log depth defeats early-Z, so main shaded and overwrote it. Imagery streaming never blocks: decode via `createImageBitmap`, ≤ 4 MB strip uploads and 8 Mpx merge strips in a 3 ms/frame budget; the loading screen waits only for the bundled level. Rejected: per-vertex imagery on Low (blotchy globe views from coarse chunks; its saving was below measurement noise).
- **Owner play-test fixes (2026-10-07, op/earthgfx):**
  - **Medium Earth uses the 8k imagery.** On the 1/10-scale Earth a 4k texel is ≈ 1 km, about 25 screen pixels in low orbit, so Medium looked blurry. 8k costs GPU memory (≈ 0.2 GB), not frame time (paired A/B at parity), and downloads once on demand; the bundled 4k shows meanwhile and offline.
  - **Coasts are drawn crisp from the imagery mask while it is magnified**: sub-texel value noise breaks the texel grid into an organic shore and the edge is about a pixel wide (+0.03 ms measured). Unmagnified, the filtered mask is used unchanged.
  - **Beach colour is continuous.** The ETOPO per-cell "coastal" flag drew stair-stepped sand blocks along every coast from ascent and low orbit; the render colour now uses an interpolated per-grid-point coast weight × a 0–12 m elevation fade. Science biomes keep their per-cell rule.
  - **Terrain colour is band-limited by sample spacing.** `colorAt` receives the sample footprint (radians; chunk vertex spacing or bake texel). Crater ejecta of craters narrower than ~1.5–4 samples and Mars mottling octaves under ~2.5–5.5 samples per wavelength fade out instead of rendering as per-vertex diamonds and crosses. Heights and physics are unchanged.
  - **No coplanar launch-pad faces.** The open-trench walls stop at the coping's base (the coping's inner face continues the wall), the trench lintel hangs 6 cm below the ceiling, and the hole-curb hazard paint sits 1.5 cm proud.

- **Loading / main-thread pass (2026-10-07, cx/perfcpu):** Start the immutable Earth fetch and texture-cache decode alongside the application chunk; retain the initialization barrier before any scene or menu action can create terrain. Build Earth launch scenery only within 250 km of the pad (its existing visibility limit is 200 km), instead of constructing it for lunar/distant flights. Freeze immutable site mesh-local matrices and update only the root before renderer traversal. Warm map shaders in the same cancellable slices as flight shaders. Flight readiness requires the surface bake/terrain and compiled shaders, but cosmetic scatter streams afterward; `PlanetRenderer.idle` still includes scatter for screenshots. Catalogue thumbnail preparation builds one part per scheduled frame and stops when its palette subscriber leaves; the former all-catalogue AO prebuild was a measured multi-second editor-entry task. Integer-Kelvin thermal radiance is reused without changing nozzle temperature integration, and link-free vessels skip allocating a part index. No sim code, terrain samples, timestep, shading quality or golden traces changed. Windows CDP 2×/4× throttling stalled on this shared harness again; WSL 4× synthetic CPU diagnostics and unthrottled hardware results are reported separately in `docs/PERFORMANCE.md`, with no M-series performance guarantee.
- **Surface bake reuse (cx/perfcpu):** Retain immutable worker-produced pixels across scene teardown in a 16 MiB LRU keyed by full terrain identity and bake width; deduplicate concurrent requests and bypass oversized results. GPU textures remain independently owned/disposed. This reduces warm restore latency without retaining renderers or changing terrain/simulation. Pool disposal clears both retained pixels and in-flight ownership.
- **UI responsiveness (2026-10-07, cx/perfui):** Generate only visible/nearby catalogue thumbnails, one shared idle job at a time. Prepare shaders asynchronously and encode PNGs with `toBlob`; final textures replace provisional images. Cache PNG blobs in optional IndexedDB, keyed by the hashed production chunk URL so rebuilt art invalidates old images. Storage failures fall back to generation. Individual memoized cards subscribe to their own image; offscreen card contents use CSS containment. Whole-craft previews share the idle queue and a bounded in-memory content cache. Preserve exact editor statistics but reuse them for unchanged craft data and cache reference Earth per scale; reuse attach nodes until the craft/held orientation changes. Remove live-canvas backdrop blurs from the already nearly opaque panel gradient. Drag HUD panels through refs/rAF, retaining pointer capture until release and saving position once. Flight telemetry already publishes at 10 Hz and shares unchanged fields; navball remains outside React's telemetry path. `WSP_PROFILE=1 npx vite build` enables a production React profiling bundle for measurements only.
- **Measured editor stalls (cx/perfui follow-up):** A 100-part attachment spent 934 ms rebaking soot; preserve the original math but snapshot nozzle sources and apply per-part idle batches, cancelling superseded work. Preflight advisories produced editor React renders approaching 98 ms, so evaluate them in a cancellable module worker and reject old-craft results. A 14-second symmetry-ghost stall was material/texture JSON serialization through Object3D userData; move base/lamp materials to shared weak maps and preserve lamp tint behavior. UI-only name/toast/staging/symmetry changes must not redraw the craft or invalidate its shadow map. Use one viewport observer for the palette and defer filtering behind immediate input text. Keep unfavorable full-render/queue-delay samples in the performance report; CPU-isolated ~59 fps is not a real-GPU or Apple performance guarantee.
- **Cross-browser robustness (2026-10-07, op/firefox):** Firefox/WebKit/Chromium details, measurements and the smoke procedure are in `docs/BROWSERS.md`.
  - **Optional subsystems fail safe.** `GameAudio` guards every method, timer and listener: an exception logs a warning, disposes the audio graph and leaves the game silent. Guarding one call site would have missed the next browser gap. A store-free `RootErrorBoundary` around `<App/>` catches anything outside the scene boundary, so a blank page is no longer possible from a render/effect error.
  - **WebGL 2 is required and checked.** One cached probe (`ui/browserSupport.ts`) gates the editor, flight and Tracking Station behind a friendly fix-it screen and adds a main-menu warning; menus keep their 2D fallbacks. First-run graphics tuning skips (and retries next launch) when no context is available, instead of persisting a guess.
  - **Blocked site storage uses session memory.** When `localStorage` access throws (Firefox/Safari with site data blocked), `ui/storageGuard.ts`, imported first, installs an in-memory Storage and the Space Center shows a notice. Only access errors count; a full store keeps its saves.
  - **Stay within WebGL 2 minimum limits.** Firefox's resistFingerprinting reports the spec minimums (2048-px buffers, DPR 2, minimal varyings), as do some low-end GPUs. The part-heat variant now passes its slot as a scalar varying and fetches radiance per fragment (one `texelFetch`): the previous `vec3` varying made physical part materials fail to link. Vector varyings added to built-in materials are listed in `tests/glsl-portability.test.ts`. Flight and editor pixel ratios are clamped to the context's renderbuffer/texture size.
  - **Canvas read-back is verified before caching.** The launch-site texture cache stops persisting when a known colour does not read back exactly (privacy modes randomise it), so blank textures are never cached.
  - **Cross-browser smoke stays out of `npm test`.** `scripts/browser-smoke.mjs` takes minutes per engine under software GL; it runs Firefox headed under Xvfb because headless Linux Firefox has no WebGL. Real Windows Firefox/Chrome are driven over WebDriver BiDi (`scripts/windows-firefox/`).
- **GPU frame cost for Retina Macs (2026-10-07, op/perfgpu):** Details and measurements in `docs/PERFORMANCE.md` ("GPU frame cost").
  - **Render below Retina resolution and reconstruct, instead of shading 4× the pixels.** Medium renders the 3D scene, bloom, tone mapping and SMAA at 70 % of the device resolution per axis on ≥ 1.5× displays (≈ half the pixels) and reconstructs the device-resolution canvas with an original edge-adaptive upscale + contrast-limited sharpen (`render/core/UpscalePass.ts`, FSR1-style structure, one full-screen pass). High uses 85 %, Ultra and DPR-1 displays stay native. Low keeps the browser's free stretch of its half-resolution canvas by default (the upscaler measured 0.05–0.09 ms, ~10–15 % of a Low frame) and can opt in. The DOM HUD is unaffected. Advanced graphics → "Retina resolution / upscaling": Native / Quality 85 % / Balanced 70 % / Performance 58 %. Adaptive resolution now lowers the internal resolution under the same upscaler (canvas stays native), so its steps are much less visible; mid-tier GPUs (incl. Apple base M-series and Safari's masked "Apple GPU") start at the preset's Retina scale instead of a further 0.75.
  - **Terrain LOD follows the reconstructed (device) resolution**, not the reduced internal one, so geometric detail is unchanged by the upscaler.
  - **Flat footprints take a bilinear early-out** in the upscaler (luma range < 8/255 over the 2×2 source footprint): no edge to orient and the sharpening would change < 1 code value. Measured: upscale pass 0.40 → 0.33 ms on the pad, 0.33 → 0.21 ms in orbit, no visible difference at 1:1.
  - **Post chain is 8-bit after tone mapping.** The pipeline owns the HDR scene target (MSAA + depth) used only by scene, bloom and tone mapping; the composer ping-pong and SMAA edge/weight targets are RGBA8 without depth/MSAA, and bloom's full-resolution additive blend is folded into the tone-mapping pass (same sum, one fewer full-screen HDR read-modify-write).
  - **Launch-site vegetation is partitioned per instance on the CPU** into three dithered LOD bands (detailed < 300–400 m < mid < 1.2–1.6 km < coarse crowns), rewritten when the camera moves ≥ 20 m. Previously each 1.4 km cell drew every instance at full detail and the near/far switch was a per-fragment dither, so ~1,500 detailed pines and ~2,100 scrubs were vertex-shaded and shadow-rendered (1.43 M triangles, twice) to cover a few pixels each. The mid level drops sub-pixel limbs and uses 20-face, sphere-shaded crowns.
  - **Rejected:** reversed float depth instead of logarithmic depth (would restore early-Z / Apple hidden-surface removal): needs a float depth attachment (three defaults render targets to 24-bit), the map and hub draw to the 24-bit canvas, custom depth writers and shadow sampling must change, and `EXT_clip_control` support varies; the prototype gained ~5 % on the pad here while dropping the cloud shell. Worth revisiting with a Mac profile. Sky/atmosphere/cloud shader work was deferred because `op/earthgfx` replaces those shaders.

## Reliable transfer planning and node execution (2026-10-07, WP4 subset)

- **Assist pilot override:** attitude input, or any throttle input (keys/gamepad; D-THROTTLE's `takeThrottleInput`, consumed every frame), ends a program through the same hand-back (1×, SAS hold, limiters restored); a throttle override applies the pilot's throttle that frame. The executor's cut-off tail uses `spoolDownTime` (a rocket cut now ends in ~0.1 s), simulated with the engine's own discrete decay.
- **Lost control after assists (owner bug):** the assist could hand back a vessel still packed on rails warp (a "warp to" left running when the program started, or a program ending/failing without owning warp). A packed craft ignores throttle, attitude and SAS until a command or staging drops warp, which is why toggling gimbal lock "fixed" it. `flight/assist.ts assistFrame` now owns warp for the whole program (rails warp only while coasting, 1× on every other frame and at any end), passes the pilot's part commands/RCS/gear/brakes through, and hand-back enables SAS attitude hold. `World.tick` drops rails warp when the pilot steers or throttles a live engine (staging already did). Directional SAS holds yield per axis to pilot input (a saturated hold summed with the input cancelled it); a maneuver hold with no node falls back to attitude hold. `isTyping` no longer counts switches, sliders and buttons as text fields (a focused part-menu switch silenced every flight key); HUD selects blur after a pick. Regression: `tests/assist-handback.test.ts`.
- **Node executor:** turns to the burn at 1× before warping (rails keeps attitude); starts when half the Δv is delivered by the node time, from the per-stage Δv readout plus 1 s per staging; stages whenever nothing can thrust (never below `minStage` or into a parachute stage); steers with Lambert guidance to a quarter-turn aim point on the planned orbit; cuts on the exact planned orbital energy (quadratic, not linearised) with a simulated discrete spool-down tail. One physics step at minimum throttle is ≈0.3 m/s on the Selene booster (≈±25 km at the Moon after a TLI), so the main cut lands a step early and is trimmed with the engines' thrust limiters set temporarily (e.g. 6%); `Autopilot.release()` restores the player's limiter values however the program ends (done, failed, pilot override), and `runAutopilot` applies them too. A finite-burn TLI from the stock Selene orbit scenario (three start times) ends <0.5 m/s from the plan with the lunar periapsis within 6.3 km of planned (energy now exact; the rest is finite-burn direction) (`tests/assist-node.test.ts`; before: no staging until 34 s past the node, periapsis 819 km).
- **Departure options:** `game/planning/windows.ts` scans Lambert departures from the vessel's actual orbit in any plane (moons: one lunar month; returns home: half a month, any return plane and radial speed). The cheapest within the next revolution is the "now" option (usually a plane change); later local minima are windows. `planTransferToBody` takes the earliest option within 8% + 25 m/s of the cheapest (the first-window planner when it qualifies, else a Lambert-seeded patched-conic refinement), returns the options in `TransferPlan.windows`, and `options.departure` plans a specific one. The maneuver planner lists them (wait, Δv, flight time, soonest/cheapest/plane-change tags).
- **Interplanetary:** the grid now scores the real single-burn ejection from the fixed parking plane (min over the revolution) instead of a coplanar departure, which had picked windows needing 2–2.5× the Hohmann Δv from inclined orbits; options over two synodic periods rank departure + capture like the planner.
- **Matrix:** `PLANNER_MATRIX=1 npx vitest run tests/planner-matrix.test.ts` runs 135 requests (three scales; LEO at 0/28.5/51.6/90/140°, MEO, elliptical, part-burnt, overshot; lunar returns; Mars/Venus) and judges Δv against the best achievable single burn, waits against earlier near-equal options, encounter periapsis and the map's prediction.

## Control responsiveness (2026-10-07)

- **D-THROTTLE Rocket throttle response**: liquid rocket engines follow their `spoolTime` only for the start-up transient after ignition (`EngineState.spooledUp`, optional, reset whenever the engine is not ignited). Once running, throttle changes and cuts use `ROCKET_THROTTLE_TIME` = 0.02 s, so a full-throttle cut ends thrust in 0.1 s (previously the spool lag kept thrust for 4.6 × spoolTime, e.g. 4.6 s on the 1.0 s lifter, and Ap kept rising for 2–3 s after the player cut). Jets keep their turbine spool time in both directions; solids are unchanged. The node executor's cutoff anticipation uses `spoolDownTime`. The map path caches (`trajectory()`, `mapTrajectory()`) refresh at once when thrust ends instead of keeping a prediction made under thrust for the 2 s coasting age. Any pilot throttle input (cut/full keys, ramp keys, analog trigger) now cancels a running flight assist, as manual attitude input already did; before, the assist overwrote a throttle cut every frame.
- **D-MAPBURN Map path while burning**: under thrust the map draws the current-SOI conic recomputed from the live state every frame (`World.burnTrajectory`, ~0.1–0.4 ms) plus only the next continuation; `trajectory()` computes just those two patches while thrusting (5 Hz). Deeper continuations (re-encounters after a lunar escape and the like) change branch with every m/s and flickered between refreshes; they return within one frame of the engines stopping. A cached continuation whose start no longer matches the live conic's end (e.g. the escape just closed) is dropped until the next refresh. `MapView` rebuilds only the lines whose patch changed. Precise-gravity (numerical) map paths are unchanged. Probe: `scripts/map-burn-probe.ts`.
- **D-HUBLOAD Space Center first load**: the hub scene compiles its programs in slices (as flight does), updates without drawing until then, and keeps its canvas transparent behind a "Preparing the launch complex…" label until Earth's surface is ready (12 s cap), then fades in over 0.45 s. `PlanetRenderer.surfaceReady` no longer reports ready while the untextured far sphere stands in for wanted near terrain (also tightens the flight loading gate). Cold new-career load on the RTX harness: before, content from ~2.5 s after Start with ~1.5 s of white ground and pop-in, settled ~5 s; after, nothing until a single fade-in at ~4–4.5 s on the settled scene.

## GPU pass 2 (2026-10-07, cx/perfgpu2)

- **Aerial integration follows density variation on Low/Medium.** Short, nearly level daylight rays use one or two integration segments when their radial span, including chord sag, is small relative to the aerosol scale height. Exponential segment integration is exact for constant density; this is an approximation when density varies. Sunset/night, long horizon rays, optically thick step multipliers, High and Ultra keep the original budget. Airless bodies return before atmospheric ray calculations. Geometry, imagery, terrain and ocean fragment shading are unchanged. Paired measurements and visual comparisons are recorded in `docs/PERFORMANCE.md`.
- **Only certainly hidden Earth sky rays are discarded.** Logarithmic fragment depth prevents ordinary early depth rejection from avoiding the sky march. A CPU Float64 bound places an occluding sphere below the global terrain minimum, triangle sag and a precision margin. Rays through that sphere cannot show sky behind the complete opaque Earth surface, including launch-trench floors. Apply the shortcut only within two Earth radii: distant Float32 ray discriminants lose precision, and those small discs provide little benefit. The horizon band retains the original shader. Other bodies retain the original sky path.
- **Flight terrain/ocean use reusable batches when multi-draw is available.** Preserve the existing chunk vertices, attributes, per-chunk culling and rebased transforms; combine each material family into a `BatchedMesh`. Reserve GPU slots for the peak selected chunks and reuse them through LOD changes, rather than retaining GPU buffers for the whole terrain cache. Matrices are computed after Float64 floating-origin subtraction before their Float32 texture upload. Low and browsers without `WEBGL_multi_draw` retain ordinary meshes; hub/map/portraits also retain their existing path. This adds a matrix texture fetch and some reserved buffer capacity in exchange for fewer draw submissions. No shader precision reduction is assumed safe without Apple hardware evidence.
- **Medium clouds skip detail noise only at zero baked coverage.** Noise multiplies coverage, so this branch returns the same zero. Evaluate footprint derivatives before branching to preserve cloud-edge filtering. Restrict the shortcut to Medium; High/Ultra keep their original branch structure and Low disables clouds. Three interleaved pad pairs improve 2.530→2.493 ms.
- **Keep equivalent shader expressions without attributing an unproven speedup.** Terrain colour/coverage and GB slope reuse the same triplanar fetches, preserving the original cyclic accumulation order. The positive Mie denominator uses `x * sqrt(x)` for `pow(x, 1.5)` without changing the scattering model. Isolated RTX pad medians are essentially equal (fetch sharing 2.529→2.527 ms; phase rewrite 2.494→2.496 ms). These make the intended reuse/algebra explicit to compilers; Apple performance remains unmeasured. The wider terrain/ocean/shadow math experiment regressed and was removed.
## CPU pass 2 (2026-10-07, cx/perfcpu2)

- Preserve the flight HDR/bloom/AA attachments while the map renders directly to the canvas. Resize them on return only if the flight resolution actually changed. Avoid resetting an unchanged canvas backing store. This retains GPU memory during map view in exchange for removing repeated allocation/upload work when opening and closing it.
- Decode and crop Earth imagery in a lazily created worker; transfer ImageBitmap strips and terminate the worker after 30 idle seconds. The fallback yields between crops. Stream at most four 1 MiB uploads / 1 Mpx merges per frame with a 0.75 ms soft submission budget. Driver allocation and mip generation remain indivisible; actual maxima must be measured, not described as hard guarantees. The bundled surface preview has priority over cloud-source uploads; existing imagery remains visible while higher detail streams. Full imagery takes more frames to arrive.
- Part texture placeholders are one texel, with the same constant colour as before. Adopt the worker's transferred final buffer through the shared three.js Source instead of copying it into an eagerly allocated full-size placeholder. Repeat clones keep their Source and sampler settings. Earth terrain workers receive one immutable Blob (or the existing SharedArrayBuffer) and materialise their local grid off the main thread; initialization waits for the grid before any terrain request.
- Reuse part visuals by PartState identity when a vessel splits, before the donor is rebuilt. Heat slots, plume state and soot move with the hardware; unrelated vessels with matching local UIDs cannot donate. Separation preserves existing soot instead of washing off marks from a departed nozzle. Newly built or repositioned assemblies still bake their layout. This is a render-only trade-off; staging, physics and save data are unchanged.
- Empty part inspector layers do not request animation frames or force layout. Production editor/thumbnail renderers skip synchronous shader info-log queries, matching the existing flight pipeline; development builds retain shader diagnostics. Graphics settings use human-readable labels while persisted values remain unchanged.
- HUD impact prediction only requests a multi-body trajectory after its existing terrain/periapsis/situation test says an impact is possible. A safe orbit or flyby still returns the same null impact, but stops paying 60–70 ms sampled prediction costs in throttled Moon traces. Map paths remain available on demand; the HUD no longer keeps their cache warm incidentally. Suborbital impact searches retain the SOI bound. No simulation or prediction algorithm is changed.
- Transfer last-owned imagery bitmaps back to the same worker for disposal. The first small-strip implementation moved decoding off the main thread but synchronously closed all strips when releasing a level; the continuous ascent trace exposed 80 ms sampled in those closes. A worker can be recreated after idle termination for this cleanup. If workers/transfers are unavailable, close one bitmap per timer task. Only the final decoded-cache reference can relinquish ownership, after submitted GPU copies no longer need the JS bitmap handle.

## CPU pass 2, round 2 (2026-10-08, cx/perfcpu2)

- **Terrain chunk size:** every quality preset doubles `chunkResolution` (Low 48, Medium/High 64, Ultra 96). Selection still splits on each chunk's vertex spacing, so screen error stays at or below the preset target and `maxLevel` drops by one automatically. The pad selects ~200 instead of ~535 chunks: draw calls, not triangles, dominate the frame on the CPU. Triangle count rises modestly, per-chunk worker builds take ~4× longer and the LRU caches were cut to about a quarter so memory stays similar. Revisit with the GPU pass if vertex cost on Apple GPUs turns out to matter more.
- **Static containers:** the flight `Scene`, `PlanetRenderer.root` and the quadtree group are `matrixAutoUpdate = false` (they never move), so their per-frame `updateMatrix()` no longer forces a matrix multiply on every descendant, including hundreds of hidden cached chunks. The flight scene also has `matrixWorldAutoUpdate = false`; the controller calls `scene.updateMatrixWorld()` once per frame before rendering. Anything that transforms one of these containers must call `updateMatrix()` itself.
- **Shadow map cache:** `render/core/shadowCache.ts` sets `shadow.autoUpdate = false` on the sun and requests a redraw only when a visible caster that can reach the light's volume (conservative cylinder test) moved by more than a quarter shadow texel (rotation scaled by the caster's reach), changed geometry/instances, appeared or disappeared, or the light camera or map changed. Pad and attitude-hold orbit skip ~90–95% of depth passes; ascent still redraws every frame.
- **Rigid batching of animated parts:** (superseded by rigid node slots, 2026-10-09 op/vesselbatch, below) `batchStaticParts` takes a `skip` predicate; `isAnimatedNode` lists every node flight animates or restyles (gimbal, exhaust anchors, deploy data, gear joints, brace stages, control surfaces, lamp lenses, EVA limbs). Everything else in engines, panels, pods and gear joins the vessel batch. EVA vessels and the stress overlay keep individual meshes. A new animation in `VesselView.animatePart` must add its node name there.
- **Ephemeris:** caches states for four recent times (LRU) instead of one; the frame interleaves physics, interpolated render and world times. Values are unchanged.
- **Terrain selection reuse:** the quadtree reuses the previous selection while the body-fixed camera position (1 cm), orientation (1e-6), projection and chunk set (version bumped on attach/dispose) are unchanged, and then skips eviction.
- **Near-radial conics:** `stateToElements` derives a hyperbola's mean anomaly from the state (e·sinh F = r·v / √(μ|a|)) instead of from ν. On a radial approach ν lies within rounding of an asymptote and the conversion threw, unmounting flight.
- **Autosave persistence:** flight autosaves snapshot (`serializeWorld`) synchronously, then stringify, write the slot index and write the legacy key as three separate idle tasks (`requestIdleCallback`, 1 s timeout). Every save read, other save and `pagehide`/hidden visibility flush the queue first, so ordering and visibility are unchanged; a failed step reports once and skips the rest of that save. Quicksaves and hub/tracking saves stay synchronous. The slot index caches each slot's JSON while storage still holds exactly the text it last wrote, so a write stringifies only the new slot; any outside change (another tab, import) re-parses. Save format and keys are unchanged.
- **Imagery streaming budget:** replaces the fixed 0.75 ms / four-operation budget, which at 4× throttle admitted one 1 MiB unit per frame and tripled stream time. Each frame now spends about 6% of the measured frame interval (1–3 ms), admits a unit only if its predicted cost fits, and starts allocation/mip-generation units only at the beginning of a frame. Worker decoding and 1 MiB strips stay.
- **Not changed, by choice:** packed/prelaunch hazard stepping and stage-Δv readout cadence (both would change simulation or readout results), React HUD memoisation (≈0.4 ms real at a 10 Hz tick, spread thinly) and the navball's separate WebGL context.

- **Maneuver node anchored during its burn (op/mnvexec):** a node's planned orbit used to be re-derived from the live vessel every refresh (`live orbit at node.time + whole node Δv`), so it ran away from the target while burning, and it vanished the moment the node time passed. `ManeuverNode.anchor` (optional, persisted with the node) now freezes the planned post-burn state (body-relative position + velocity at the node time). `game/world/nodeAnchors.ts` keeps a fresh pre-burn plan for the next node (≤ 1 h ahead, every 0.5 s) and promotes it to `node.anchor` on the first engine thrust inside the burn window (`node.time − (burn + 30 s)` … `node.time + 1.5·burn + 60 s`, burn = Δv/(F/m)). Edits to the node (any field, time) or an SOI change invalidate the anchor (`validAnchor`), so editing re-plans from the live orbit as before. `predictTrajectory` continues from the anchored state at the node; once the node time has passed the prediction is a zero-length patch of the live orbit (drawn as its full ellipse, so it converges onto the plan) followed by the plan starting at the node time. Remaining Δv = planned velocity − the live orbit's velocity at the node time (`remainingManeuverDv`, shared by the navball burn readout, the navball/SAS maneuver direction and the node executor, which therefore resumes a burn already under way correctly). The navball maneuver marker now points along the remaining Δv in the inertial frame at the node, not the node components in the live orbit's frame. An anchored node survives the 600 s expiry while thrusting and is cleared (message "Maneuver complete") once the engines have been quiet for 2 s and the remaining Δv is ≤ max(0.25 m/s, 0.5 % of the node) (cap 2 m/s); an early cut leaves it in place. Precise-gravity (numerical) map paths still re-derive nodes from the live state, as before.
## Truthful HUD, quiet guidance (2026-10-08, cx/wp3)

- **One speed reference:** `flight/speedMode.ts` owns automatic selection and manual overrides. Switch to Orbit at the atmosphere ceiling; on airless bodies use five times a reference altitude of 1% of body radius (Moon: 8.687 km Standard, 86.87 km Real). Descending hysteresis is 5%. Automatically select Target within 2 km of a vessel in the same SOI, returning to the body reference beyond 2.5 km; selecting a celestial target alone does not select Target speed. Landed automatic mode is Surface. The button cycles Auto → Surface → Orbit → Target (if available) → Auto. Manual overrides persist through altitude changes and reset on vessel/SOI changes or loss of a Target reference. The existing `controller.speedMode` accessor still serves navball, telemetry and SAS; assignment requests a manual mode. The controller adds only `speedReference.updateWorld(world, vessel)` before constructing controls. The update uses scalar Float64 math and cached ephemerides, with no added frame-loop objects, React updates or terrain samples.
- **Thrust-aware cautions:** retain the 6/15-second red/amber thresholds and descent-speed gate, but use a local vertical stopping test with local gravity, current-stage maximum thrust projected upward at the actual attitude, and remaining stage burn time. A recoverable descent has no TERRAIN/SINK RATE lamp; restoring stopping margin clears a stale lamp immediately. This is a constant-gravity, constant-thrust estimate without drag, horizontal terrain look-ahead, ignition lag or fuel-mass evolution, not WP4's future trajectory predictor. No assist-specific suppression: a bad assisted descent still warns.
- **Quiet, truthful feedback:** debounce throttle explanations for 0.75 seconds; staging resets that debounce. Filter obsolete throttle messages against live engine state, deduplicate and display at most two notifications (danger first, newest first). Remove the duplicate stage-text flash; the normal stage notification remains. Group every ignited engine into the current burn stage even if a scenario/part action did not set its staging `activated` flag or stage number. The existing simulator's Δv estimate was already nonzero; the HUD was displaying the wrong group.
- **Guidance and controls:** body-named orbit hints require a bound orbit above atmosphere and maximum terrain. Earth ascent advice requires an ascending Earth flight, and the turn window is 50–100 m/s. Hints dock below the left instruments and yield to live cautions/messages. A six-key, non-modal first-flight card replaces automatic full help, disappears on liftoff and remembers completion; Shift+F1 and the help button retain the full sheet. Hide unfinished IVA everywhere: portrait button, help entry, input action and settings binding. Old stored binding objects remain readable; their obsolete IVA key is ignored.
- **Readout placement:** keep the central vessel/plume column clear by moving the navball/speed/burn cluster to the lower left beside staging. An opt-in, session-persisted engineering strip uses the existing 10 Hz snapshot: current/next engine-stage Δv, maximum TWR at local gravity, a vertical burn countdown only on descending impact trajectories, and explicitly ballistic time to impact. Tooltips describe the no-drag assumptions. Telemetry publication cadence and unchanged-field sharing are preserved; no new animation loop, render pass, shader or simulation mutation.
- **Integration boundaries:** `controller.ts` changes are the speed-mode interface and removal of the unused IVA notification. `FlightScene.tsx` changes only connect the first-flight card, its seen state and the existing HUD dock. There are no edits to loss flow, renderer/FX/audio/camera, editor, part data, map/planning or `src/sim`.
## WP2 editor (2026-10-08, op/wp2)

- **Autostaging over decoupled assemblies:** `autoStage` builds the tree of pieces between decouplers. A stack-decoupled child is a lower (serial) stage: its engines burn, then its decoupler fires in its own stage, then the parent's engines ignite (identical to the old depth stager for serial stacks; a test checks every stock craft without radial decouplers). A radially decoupled child (side latch or surface-mounted decoupler) is parallel: it ignites with its parent and drops in the next stage, so core + boosters light together. Each decoupler fires in the stage that drops its own assembly; engineless side pieces drop just before their parent; fairings open with their assembly's engines (or right after launch on the first stage); chutes fire last. We kept "decoupler, then next engines" as separate stages rather than hot staging: it matches the tuned separation impulses/throttle-cut behaviour (D-feel staging) and the depth stager, so stock designs stage the same.
- **Stock crafts keep the depth stager** (`autoStageByDepth`, Builder option) so their tuned, flight-tested staging is byte-identical; their manual fixes (e.g. Selene's strap-ons) stay.
- **Manual staging survives edits:** the editor tracks `manualStaging` (in undo snapshots). Any stage move/insert/reorder makes staging manual; afterwards new stageable parts are inserted next to the parts the automatic stager would fire them with (same stage), or into a new stage at the matching place in the player's order (`insertIntoStaging`); stages emptied by an edit are compacted. "Reset to automatic staging" (wand) returns to automatic mode. Loaded crafts are manual when their staging differs from the automatic result.
- **Symmetric sets:** picking up any member of a symmetry group lifts the whole set (`detachSubtree(uid, true)`); the held assembly records the set's symmetry, the session shows it as the current symmetry (X still changes it) and restores the player's setting after placement. Placement of held assemblies now re-creates copies (`replicate`): one per parent counterpart, or radial/mirror copies on surfaces. Groups wholly inside a copied subtree stay per copy; every other part is grouped across copies. Occupied counterpart nodes are skipped for re-placed assemblies instead of failing.
- **Alt/Option-click copies** the part's subtree with fresh uids and the same stage numbers (so copies join their originals' stages in manual mode); struts/fuel lines are copied only with both ends.
- **Subassemblies** are stored per device in `localStorage` (`wsp.subassemblies.v1`, 64 max, validated on read: known parts, one tree, valid tweaks). Saved parts are root-relative with no stage numbers and keep the set's symmetry. Drop a held assembly on the drawer (it returns to the craft) or save the selected part's subtree.
- **Offset/rotate tools (2/3), re-root (4), place (1):** gizmo axes are the craft frame; offsets move the part's subtree, rotation pivots on the part's attachment point (surface contact or attach node). Counterparts follow: radial copies through the rotation between the pair, mirror pairs by reflection; Alt drags only the clicked part. Snap (C, default on): 5 cm / 15°, Shift 1 cm / 5°. During a drag only meshes move (pure `transformedParts` preview); the editor commits once on release, one undo step. In the rotate/offset tools W/S/A/D/Q/E turn by 15° or nudge by 5 cm. Attachment metadata is unchanged by offsets (KSP-like).
- **Camera and input:** horizontal pan (Shift+drag, middle drag, horizontal two-finger swipe), F resets it. Wheel zoom is proportional to the delta so trackpads zoom smoothly; pinch (Ctrl+wheel) zooms; Shift+wheel pans vertically. On macOS Ctrl+click is the secondary click (part details) and hints show ⌥/⌫.
- **Held-part camera and surface snap (2026-10-14):** left-drag orbits whether or not a part is held (a drag never places). With snap on (C), surface attach to cylinders lands on 15° around the axis and 5 cm along it from the part centre (Shift: 5° / 1 cm); box-shaped parents stay free.
- **Safer delete:** Delete/Backspace on the hovered part deletes and shows an Undo toast (single undo, only if nothing changed since). The pre-flight review is hidden until the craft has an engine; its text wraps.
- **Readouts:** a body picker (planets/moons with solid surfaces) sets gravity and surface pressure for the stage list; launch checks always use Earth. Stages show TWR at ignition → burnout and vehicle mass before → after the burn. The first stage reads at the body's surface, later stages in vacuum; airless bodies read vacuum only.
- **Couplers:** five original multi-way couplers (1.25 m → 2/4 × 0.625 m, 2.5 m → 2/3/4 × 1.25 m) appended to the catalogue (existing order unchanged), placed explicitly in structures tiers 1–2. Sockets touch at the axis; the quad's outer sockets sit slightly proud of the stack.
- **Procedural fairings:** shell size per instance in `PartTweaks.fairingHeight/fairingRadius` (`fairingAuto` false stops fitting; manual sizing sets it). The editor fits every auto shell to the parts reached through the fairing's top node after each edit (flare, 58 % cylinder, tangent ogive; radius ≥ catalogue, ≤ 2.5 × ring; rounded to 5 cm / 2 cm so meshes are shared). The simulation (`sim/vessel/fairing.ts`) treats parts whose hull points are inside the shell as shielded: zero exposed areas (no drag, lift, convective heating or radiation) while the fairing part carries the shell's projected areas, acting 40 % up the shell. Shell area beyond the catalogue shell costs 4 kg/m². Absent tweaks use the catalogue shell, so old crafts with fairings now shield what fits inside it.
- **Fairing jettison keeps the payload:** previously jettisoning split off the fairing's whole subtree, throwing away a payload mounted on it. The payload is now re-parented to the part below and only the fairing (ring and shell) separates; a ring-height gap remains between stage and payload (no render-only shell split yet).
- **Clamshell jettison (op/fairingsplit, supersedes the line above):** jettisoning sets the fairing part `activated` and no longer splits off a vessel. The base ring stays (20 % of the catalogue dry mass, `FAIRING_RING_FRACTION`), the payload stays seated on it, and the shell's mass (the rest, plus any instance-size delta) leaves; a jettisoned fairing casts no shell, so shielding and shell drag end. The panels leave symmetrically, so the vessel gets no net impulse; `ejectionImpulse` now only sets the panels' visual separation speed (J / panel mass, clamped to 1–6 m/s). A `fairingJettison` event drives a render-only effect (`render/fx/FairingPanels.ts`, 9 pooled slots, clones of the part's own panels using template geometry/materials, 6 s life, gravity + density-scaled drag + ground rest). We did not use the WP1 `DebrisPool` because it shrinks shrapnel at random and draws it in one grey material. Shells with radius ≥ 1.8 m split into three panels (18 segments each to keep the triangle budget), smaller ones into two. A root fairing now jettisons too (previously ignored). Network replicas rebuild topology when a fairing's `activated` flag changes. `fairingJettison` is an ordinary `VesselEvent`, so it reaches clients like `decouple` does (the client panel animation was not tested).
- **Undo treats pick-up + place as one action:** the core history still records the held state, but session undo/redo step through it, so Ctrl/⌘+Z after placing a copied or moved set removes it instead of putting it back on the cursor.
- **Merge** (load dialog checkbox) holds another craft as an assembly (root on the cursor, stage numbers dropped so it is staged like new parts). Stock vehicles in the load dialog get rendered thumbnails (idle queue, as saved crafts).
- **Toolbar:** the build-tool group needs ~200 px, so the Parts stat and Actions label hide at ≤ 1800 px and the file/sharing/marker groups move into "More tools" at ≤ 1500 px (was 1200 px).

- **Original naming sweep (2026-10-08):** the editor's building modes are shown as "Rockets" (tooltip "Rocket hall") and "Planes" ("Plane hangar") via `src/editor/craftTypeLabels.ts`. Stored craft ids stay `'VAB' | 'SPH'` so saves, share codes, localStorage and multiplayer messages are unchanged. Hub/scene names: Vehicle Assembly → Integration Hall, Tracking Station → Fleet Tracking, Research & Development → Research Lab. `tests/original-names.test.ts` scans player-readable source (comments stripped) for the `BANNED_NAMES` denylist and for stray VAB/SPH text.

## Mission planning completion (2026-10-08, cx/wp4)

- **Build on the existing WP4 subset.** Keep the existing worker transfer/window search and staging-aware,
  half-Δv-before-node executor, fine trim and frozen maneuver anchors. The departure list explicitly labels its
  “now” option as within the next orbit; signed node countdowns were already fixed on main. Add an explicit
  whole-transfer overview instead of automatically hiding the local orbit after planning. Explicit assist-button
  cancellation now queues `Autopilot.release()` so temporary engine limiters are restored there too.
- **Local map framing.** The default focus is the active body's centre, framing the current orbit on entry.
  During a burn the automatic frame expands when the vessel would leave it. Elliptic entry framing uses apoapsis
  with a local bound; escape paths use current radius. User-selected object focus/zoom remains available. Hide
  asteroid/comet labels/orbits and the procedural asteroid field in local views; targets/focused small bodies
  remain visible, and heliocentric views retain the field. Rendering edits are functional additions, with no map
  pipeline refactor. The controller changes are just the frame call and cached prediction payload/markers.
- **Alarm semantics.** Persist custom/per-vessel, auto-node (30 s preparation lead), auto-SOI alarms as optional
  version-1 save data. The clock holds at a reached deadline, clamps high rails warp exactly and checks physics
  every 20 ms. Custom/SOI alarms cancel a coast assist; an executor may continue its own node preparation/burn
  at 1×. Warp-to stops instead of repeatedly restarting itself. A new explicit warp assignment acknowledges
  the previous stop, preserving headless-driver and Tracking Station behavior. Clock work reuses existing SOI
  predictions/events; unchanged nodes and a cached deadline need no new search or per-frame objects. Bound the
  list to 200 entries; automatic alarms can be disabled and reached/custom alarms removed.
- **Trajectories contract.** Use actual 50 Hz vessel aero/heating/SAS/chute/contact physics in the existing planner
  worker rather than a separate approximate drag law. Coast analytically above atmosphere/terrain, then yield
  every 100 steps or 8 ms of work. Prediction is unpowered, hold current attitude or surface retrograde; simulate
  already armed/deployed chutes, with no future staging or burns. A horizon, escape or destruction reports a
  partial path, not a fabricated touchdown. Refresh eligibility at 1 Hz, submit no faster than 5 s, keep one job
  and one Earth-grid copy in a persistent worker. Unsupported workers disable the automatic feature. Use cached
  markers/results and rebuild one map line only on new results; the flight surface marker updates at 4 Hz.
  Draw the drag path above the live conic where they overlap, so both the prediction and its divergence remain readable.
  Map samples are body-centred and non-rotating, the same frame as the conic, so the drag path matches the conic
  above the air and the ship flies along it. The landing marker rides the surface: the map rotates the body-fixed
  site to current UT each map frame (one small vector), the flight marker at 4 Hz, and the site meets the path's end
  at touchdown. The path geometry still rebuilds only on new results. (2026-10-17: replaced an earlier ground-track
  drawing, where samples undid future surface rotation. Next to the conic it read as a flight path and its end missed
  the real touchdown by the planet's turn during the fall: 63 km on a 7-minute Standard Earth hop.)
- **Precise-gravity anchors.** Numerical paths now start the planned patch from `validAnchor`'s Float64 post-burn
  position/velocity at node time, even when the live prediction starts after that time. Preserve the live conic
  and add the anchor-presence flag to the numerical cache key. No changes to gravity integration/planner math.

## WP1 weight and payoff (2026-10-08, cx/wp1)

- Keep event feedback in render/audio/flight. No simulation event schema or failure thresholds change. Read last-rendered part metadata after removal and unwrap thermal geometry to the retained template (the per-part copy is disposed on loss); scale fireball diameter with part mass and remaining resource mass, at least 3× part diameter and at most 70 m. Render-only fragments use six pieces per destruction, 32 recycled mesh slots (retain the largest fragments through a cascade), 3.5–4.5 s life, and approximate tangent-plane bounce. Ground restitution acts on velocity relative to the rotating air/surface frame, preserving solar translation.
- Replace timed ascent smoke with overlapping distance cells in the rotating air frame. Use one combined column for nearby active engines, 90 s lifetime, and the existing capped particle pool (384 reserved trail / 128 short-event slots at Medium); use 30–60 m spacing to retain the whole 10 km column, interpolate emission positions, cap missed-frame catch-up, reset history on ignition/rails/teleports, and recycle attribute upload ranges. Vacuum plumes gain brightness in their existing shader, with no new pass.
- Absolute engine loudness uses thrust / 3.3 MN, retaining atmospheric colour, size-dependent timbre and camera distance. Four pyro and four explosion graphs are allocated at audio initialization, reused during cascades and disconnected while idle. All sound is original synthesis; staging no longer starts with a UI click, and the pilot hears no own sonic boom.
- Camera events use a directional translation/rotation punch with 0.32 s decay, scaled by separator impulse, impact energy proxy or touchdown speed. Accessibility remains authoritative, including stopping an already-running kick when motion is disabled.
- Follow the live fragment centroid in the moving surface frame after active loss, return to 1× so physics warp cannot erase the replay, and reveal a non-blocking end bar after 3.5 wall-clock seconds. Never auto-open the report; its shortcut respects that delay. Mission failures delay their side card too, and scenario results leave the scene running. This package keeps slow motion optional/unimplemented to avoid changing simulation time. Evidence and limitations: `docs/performance/wp1-payoff.md`.
- **Impact hitch follow-up (op/crashhitch):** split, staged and damaged vessels defer static re-batching until their layout has been unchanged for 12 frames (at most one deferred batch per 4 ms across views); parts draw individually meanwhile, which costs a few extra draws for ~0.2–0.4 s instead of ~5–10 ms of geometry merging on the event frame. Initial builds and the stress overlay still batch immediately. Planner / landing-prediction workers receive the Earth grid as the fetched Blob (or one cached Blob) instead of a 16 MiB ArrayBuffer clone (~15 ms on the main thread when prediction starts during a fall). Evidence: `docs/performance/wp1-payoff.md` (impact follow-up).

## WP6 handling with inertia (2026-10-08, cx/wp6)

- **Actuators:** cap combined two-axis gimbal travel at 25°/s, including reversals and return after locking. Static authority/advisory queries still evaluate the commanded direction without moving the actuator. Mutate the existing gimbal state instead of replacing it. Preserve D-THROTTLE's liquid ignition spool-up and 0.1 s running-engine cuts; reset the ignition transient on explicit shutdown/reignition. Solid chamber pressure follows the square root of its remaining local grain in the last one full-flow second of fuel (about a two-second tail); thrust and fuel consumption decay together and terminate without a final thrust spike. No thrust/Isp/catalogue changes.
- **SAS and coast wheels:** retain the full-inertia/gyroscopic feed-forward and actual torque-per-inertia braking envelope. Rate response is 0.2 s (at least five substeps), with a 0.5 rad/s pointing-rate cap, so hydraulic slew does not produce rapid controller reversals. Coast wheel torque is a gameplay calibration, separately on each axis: target 0.16 rad/s², never below catalogue torque and at most 32× it. The multiplier scales with actual inertia and total installed wheel torque; wheel modes and electrical supply still gate applied torque, and EC consumption retains its catalogue rate. Under thrust the catalogue wheel torque returns. This is an explicit balance knob, not a claim about real spacecraft wheel sizing. A wheel-less vessel gains no authority, and RCS still uses fitted nozzles/propellant. Stock Meridian has no RCS modules; its requested RCS-enabled 90° coast test is therefore fulfilled by its installed wheel (6.96 s). Gimbal-only 90° tests disable wheels on Selene and Meridian Real (6.28 / 8.36 s).
- **Crossflow failure:** above 60 kPa and 25° folded AoA, add unresolved distributed barrel buffeting to the existing joint fatigue/load readout. Only exposed slender cylindrical parts receive this additional term; retain physical Newton–Euler loads, struts, strength ratings, crash cuts and the existing Sutton–Graves heating/shield wake. Buffeting exposure fails in 0.6–1.8 s if maintained; much larger measured loads may separate after 0.1 s. Nose-first and shield-first aligned flow are outside the envelope. Use the existing saved/replicated `structuralFatigue`, rather than introduce a second damage state. A latched `structuralWarning` event at envelope entry starts WP1's existing hull creak and a bounded camera shudder (accessibility settings remain authoritative); load-sampled creaks share the same cooldown. This event ensures a warning between 20 Hz audio samples even for a fast overload. Existing structuralFailure events retain the separation/debris feedback.
- **Keyboard:** one-second ramp to full digital attitude command, quick 12/s release. A 0.2 s tap reaches 20%; analog controls, translation, precision and trim retain their existing contracts. The powered 40 m/s tests use real FlightInput key events and include three seconds of SAS settling. Peak changes: Kestrel 1.01°, Meridian 0.14°, Selene 0.08°. Heavier stacks deliberately show more inertia.
- **Acceptance methodology:** threshold failure uses sustained 30° / 65 kPa wind-tunnel exposure (1.20 s); free-flight Mach-2 sideways Meridian at 3 km / 250 kPa fails in 0.10 s, after the warning edge. Holding exposure avoids making an automatic recovery out of the envelope count as failure. Preserve existing stock mission and every-stock SAS regressions. The assist hand-back test now samples the peak SAS correction over its initial 0.5 s because calibrated coast wheels can already have stopped a spin at the previous single sample time.
- **Performance contract:** additional steady-step work is scalar math and topology-lifetime cached wheel totals. No new per-step arrays/vectors/maps are introduced; gimbal updates remove one allocation, local solid grain reads avoid flow-group allocations, and warning events allocate only on envelope entry. Measurements and browser evidence are recorded with the WP6 progress entry after final verification.

## Flight assist QA fixes (2026-10-08, op/assistfix)

- **Landing stage.** Before the deorbit burn, Land picks the first allowed stage in firing order whose engines at minimum throttle weigh at most 95% of the craft at its estimated touchdown mass, needing thrust-to-weight ≥ 1.3 and ideally the landing Δv (1.15·√(v²+2gh)+30 m/s). If no stage hovers outright, it falls back to one whose minimum is at most 4 landing weights. The terminal phase pulses that minimum, and engine spool smooths the pulses; the challenging/real Foehn landers at 2.5–3.3× still touch down at ~1.5 m/s. Land stages down in orbit (engines idle, 4 s separation), so a full Selene drops its Chinook (≈8×) and Zephyr and lands on the Doldrum. It refuses up front with the reason when no allowed stage qualifies, or when the stages to drop contain parachutes. `StageDeltaV.minThrustVac` supplies the throttle floor.
- **Truthful touchdown.** Losing parts at or after contact (or losing the vessel) is an error, e.g. "crashed · 18.2 m/s · 3 parts lost". Tipping over after settling is also an error. Braking never plans below the minimum throttle.
- **Landing coast warp.** The braking start is solved once by bisection along the coasting conic, using the same constant-throttle braking predictor from future coast states. Warp ends 15 s before that start, and the 2 Hz trigger at 1× still decides the burn. Status counts down ("coast · braking burn in 2:14"). This cuts a 20 km lunar landing from ~400 to ~140 real seconds.
- **Node guidance.** The closed-loop aim point is the farthest point of the planned post-burn orbit, up to the planned patch's end (encounter/SOI change), 175°, 0.9 SOI or 0.45 T, instead of a quarter turn. A guided burn now cuts and trims on the Lambert remainder; energy matching applies only without guidance. A late start, such as Execute node after a quickload past the centred start, or a long low-TWR burn, now still arrives where the plan goes. Zephyr TLI: plan 30 km, before 104 km (clean) / impact (late), now 28–31 km. "N m/s off the plan" reports the guided remainder.
- **Alarms.** Nodes an Execute-node program flies are quiet (no "node in 30 s" alarm); cancelling or failing the program restores the reminder. Node alarms, fired ones included, disappear when their node is consumed or deleted. Reconciling also runs when the node array is replaced, so `nodes = []` plus a new node no longer leaves a duplicate. A node-alarm hold is acknowledged while an assist runs, and starting an assist acknowledges any hold, so an old ✓ alarm can no longer keep every later assist coast at 1×.

- **Load resumes the saved scene (2026-10-08, op/saveeva):** `SaveSlot.scene` ('flight' | 'spaceCenter', optional) records where a save was made. In-flight quicksaves/autosaves/"Save as…" are 'flight'; saves from the Space Center, editor, tracking (to hub) and the autosave written when leaving flight are 'spaceCenter'. Load/Continue enter flight directly only for a 'flight' slot whose `activeId` vessel still exists (`sceneForSave`); slots without the field (older saves) keep loading into the Space Center. The Load dialog is sorted newest-first (legacy slots included) and offers "Continue latest". An empty editor draft ("Untitled Craft", no parts) no longer counts as a ready craft on the Launch Pad tile (`launchableCraft`). Save format version is unchanged (additive slot field). Boarding refusal now names the cause (`World.boardingBlocker`: no crewed vessel, no free seat, distance to the hatch, relative speed); the EVA HUD shows it next to the disabled Board button (whole-metre values in telemetry so it does not re-render every frame).

## Map framing and planner layout (2026-10-08, op/mapux)

- **Auto-framing:** the vessel-following map frames the local orbit plus the first SOI change on the path actually flown (encounter: its point plus the encountered body's SOI; escape: the SOI edge). Planned (post-node) encounters keep WP4's local frame and explicit overview. It reframes after every SOI change (new primary), and when the flown path's first SOI change appears/changes/disappears (capture) once stable for 0.7 s with engines off. A node ahead of any SOI change leaves the path undecided: framing holds until the burn, then compares the outcome with the last decided state (so a capture planned and flown inside the SOI still zooms in). Any wheel zoom suppresses those in-SOI reframes until the next explicit or SOI-change framing. Allocation-free per frame; no prediction is started.
- **Re-encounters:** a return to a body the path has left (e.g. the uncaptured flyby's later lunar passes) was drawn around that body now, stacking phantom hyperbolas with Pe markers across the live flyby. Such patches are now drawn where the body will be relative to its parent, continuous with the parent-orbit patch and its encounter marker. The focused body's first encounter keeps the present-frame view.
- **Planner panel:** in map view the left column reserves 212 px at the bottom (navball G meter/SAS column height) alongside the staging stack; the planner shrinks first (header and node list fixed, tools scroll), and its help text shows only while there are no nodes.

## Moon return QA (2026-10-08, op/moonqa)
- **Boarding from the ground:** the stock Selene pod hatch sits 4.9 m above an astronaut standing beside the lander, beyond the 3 m board range, and the jetpack (35 N, ~0.35 m/s²) cannot lift against lunar gravity, so a crew member who walked off the lander could never re-board. While the astronaut is landed/splashed, up to `BOARD_CLIMB` = 10 m of the hatch's height above them is treated as climbed (implicit ladder; ladders stay visual per D-015). Horizontal reach stays 3 m, flying/jetpack boarding is unchanged, and the boarding hint uses the same distance.
- **Board key:** Board also accepts `NumpadEnter` (labelled "Enter"). Keypad Enter, and Firefox's automation driver, report that code, so Enter silently did nothing for them.
- **Warp to atmosphere:** with periapsis inside an atmosphere, warp-to previously offered nothing but the SOI change (Pe was hidden because rails warp cannot enter air), so a lunar return had no way to skip the multi-hour coast. Warp-to now offers "Atmosphere": the descending crossing of the atmosphere top (true-anomaly solve on the current conic), stopping 5 s before it. It is only offered while above the atmosphere.
- **Lunar return periapsis:** the transfer planner aimed every arrival at half the atmosphere height. From the Moon that skips out on every scale (standard: 35 km pass loses ~170 m/s at 0.1 g and leaves a 22,000 km orbit). Returns to an atmospheric parent now target the altitude where the vacuum-periapsis dynamic pressure is 15 kPa (`planning/arrival.ts`). Measured one-pass capture for the Selene capsule starts at 9–12 kPa on all three scales. Results: standard ≈ 22 km (~3–4 g), challenging ≈ 37 km (~5 g), real ≈ 61 km (~12 g; ballistic, no lift modelled). Outbound and interplanetary defaults are unchanged; an explicit `periapsisAltitude` still wins.
- **Flight results peak speed:** "Maximum speed" now follows the HUD's automatic speed frame: surface speed below the atmosphere top (or 5 % of radius when airless), orbital speed above. A lunar return reported 8,326 m/s because a slow coast at 38,000 km has a huge surface-frame speed from Earth's rotation. The surface-velocity chart is unchanged.
- **Recover from the HUD:** once a vessel is landed or splashed down on Earth (not prelaunch, not EVA, outside scenario runs: the same `canRecover` rule as Esc → Recover vessel), a small panel under the clock reads "Splashed down on Earth · Recover vessel". Recovery was only in the pause menu, which players did not find after splashdown.
- **Not bugs (QA round 2):** the "rocks floating in the sky" seen near 3 km AGL were a driver artifact: `scene.overrideMaterial` (wireframe) drops the scatter shader's per-cell centre offset, so cell-local instances draw around the floating origin. Real instance positions sit on the terrain at every band (day descent: rocks -346…-332 m vs ground -337 m at 2,944 m AGL). The round-1 manual Moon takeoff loss was the driver pitching hard then holding Prograde at full throttle into the ground; a clean manual ascent reaches orbit.

## Transfer windows and staged burn timing (2026-10-08, cx/windows)

- Destination selection lists estimates first; it does not replace the current maneuver nodes until a row is
  selected and the existing worker refinement/application path verifies an encounter. Both the map planner and
  interplanetary porkchop dialog show UTC departure, live wait, departure and circular-capture Δv, and flight time.
  Pin the next-orbit “Go now (with plane change)” option, rank the remaining rows by departure + capture, and retain
  it even when it is expensive. Search two synodic periods for planets, reject search-boundary endpoints as launch
  minima, and suppress adjacent ripples within 0.45 synodic periods. Bound now-option polishing/refinement to the
  next parking revolution. Capture costs remain estimates; selecting a row creates only the departure node.
- Keep list search, Lambert/ejection math, and encounter refinement in the existing planner worker protocol
  (`windows` operation). Listing has no node side effects and uses the same cancellation lifecycle as other jobs.
  The porkchop grid and list have independent cancellable requests so neither search discards the other's results.
- Move the existing stage-duration calculation to pure `sim/vessel/burnTime.ts`, with an allocation-free scan in
  firing order. Use each `StageDeltaV`'s remaining wet mass/thrust/effective Isp, include unpowered separator-stage
  activations and the executor's existing 1 s ignition/separation allowance, and report Infinity for insufficient
  propellant. Share it between Flight Data, node summary, navball duration/countdown and Execute node. Centre on
  time to deliver half the Δv, preserving the executor's existing behavior; landing-stage selection and guided
  aim-point cutoff are unchanged. The old autopilot/controller exports remain compatibility re-exports.

## Thermal sunlight uses unscaled distance; Firefox pageerror was the QA driver (2026-10-08, op/smallfix)

- **Pink fairing:** the white fairing (and any sunlit skin) glowed red because standard-scale universes compress the Sun distance by s = 0.1, so thermal irradiance from `sun.distance` was 100x real (136 kW/m²). In vacuum or thin air sunlit skins settled at 800-1,100 K (fairing: 1,023 K in the climb, over `PartHeat`'s 700 K glow threshold; red emission over white paint reads pink). `Environment.sun` now also returns `thermalDistance` (`distance / s`, the real-universe distance), and `stepVessel` heats skins with it. Solar-panel output still uses the scaled `distance`, so stock power balance and the hazard calibrations are unchanged. Result at the same ascent: fairing skin peak 301 K (was 1,023 K), no glow. Sunlit parts in vacuum now equilibrate near 320 K instead of 800 K+, so reentry and heat-shield behaviour are unchanged but sun-heated hardware is cooler than before.
- **Firefox "Permission denied to access property length":** not game code. It appears only intermittently (1 in ~20 runs) right at navigation, also on a static blank page, and only with the driver's `evaluateOnNewDocument` hook: a Firefox BiDi preload-script race. `qa-lib.mjs` now logs it as `[driver-noise]` and does not count it as a page error.

## Flight camera framing and liftoff (2026-10-08, op/camera)

- **HUD-aware framing is a lens shift, not an aim offset:** the flight camera keeps orbiting the pivot (COM) but renders through an off-centre projection window (`camera.setViewOffset`, edited in place each frame), so orbit/zoom controls, picking and projection-based effects are unchanged while the vessel sits in the clear band between the top HUD (64 px) and the navball cluster (navball size + 70 px, both × HUD scale). It replaces the old ground-only "aim below the vessel" framing and applies in every mode, on the pad and in flight. The point framed is the middle of the parts' extent, not the COM, so a tall stack with a low COM is centred as a whole (correction capped at 0.2 of the viewport). F2 drops the HUD term (eased 0.4 s); photo mode clears the shift.
- **Liftoff dolly:** the first powered departure after ≥ 2 s on the ground backs the auto/chase camera out to 1.6× and 0.1 rad lower over 8 s on a smootherstep curve (zero velocity at both ends). It is applied as a per-frame ratio on top of player input; any zoom input cancels it; reduced motion disables it.
- **Speed cue:** FOV widens by up to 5° with dynamic pressure (35 kPa saturates), fading out with the auto camera's space blend; eased τ 0.8 s; off with reduce motion or zero camera shake. Existing thrust/q rumble is now also off under physics warp.
- **Tower camera (`tower`):** offered in the mode cycle only near a solid surface; it plants a fixed eye 10 m above the terrain, 200–500 m (25 × bounding radius; closer spots sat behind pad structures and inside the exhaust cloud), on the first of eight 45° bearings (starting from the current view side) whose line of sight clears the launch-site structure meshes — a one-off raycast on mode entry, instanced vegetation excluded from the vessel's ground point on the side the camera already looked from, stored body-fixed. It tracks the vessel with a zoom that keeps it ≥ 1/3 of the half-view (down to 2° FOV) and hands back to Auto (with a toast) beyond max(1.5 km, 2 × the full-zoom distance), on a vessel switch or a body change.

## Ascent hints keyed to the craft; first-flight card (2026-10-08, op/firstflight)

- **Turn window follows TWR, not a fixed band.** The gravity-turn hint (`turnWindow` in `src/flight/hints.ts`) opens at 50 m/s and stays up for about six seconds of net climb acceleration (`6·(TWR−1)·g`, span clamped to 50–150 m/s), so TWR 1.3–1.8 sees 50–100 m/s and TWR 3.5 sees 50–200 m/s. It also needs altitude < 3 km and the nose < 6° off vertical.
- **Retire, don't nag:** the tracker marks `turn` (and `hold`) seen as soon as their moment has passed — nose ≥ 6° off vertical, speed past the window, 3 km, or apoapsis in space — even if the hint was never shown, so it cannot reappear on a later pass through the same speeds. Seen hints persist in the world save as before; the Gameplay setting "Contextual flight tips" still turns every hint off.
- **Follow-ups are conditional.** `hold` (choose Prograde) only while the turn is going, burning and SAS is not already Prograde; `maxq` (ease the throttle) only while crossflow stress is in the warn band and throttle > 0.9, so a gentle ascent never sees it; `coast` now reads "cut the engines once apoapsis reaches the height you want". One hint at a time (`hintFor` returns a single hint, `maxq` first).
- **First-flight card:** the non-modal `QuickStartCard` is trimmed to four rows (stage, throttle, steer, map), a pointer to the Training lessons on the main menu, and the full controls sheet one click away. Still gated by the persisted `wsp.help.seen.v1` flag, so it appears on the first flight only and never for tutorials, scenarios or multiplayer.

## Firefox / Zen performance (2026-10-08, op/ffperf)

- **Firefox imagery strips are pixels, not bitmaps.** Its 2D-canvas-copied `ImageBitmap`s (needed because Firefox ignores bitmap crops on upload) were read back synchronously on every `texSubImage2D`. The decode worker now returns packed `Uint8Array` rows in Firefox (red only for single-channel masks); Chrome/Safari keep cropped bitmaps. Merged imagery is byte-identical to the previous path (read back from the merged target).
- **Imagery streaming budget is a credit.** Same 6% of the frame interval (1–3 ms; 4 ms until the first level is shown), but a unit that overran is repaid by skipped frames instead of one unit running every frame. Each unit is charged at least the running estimate, because Firefox's 1 ms timer reads most units as 0.
- **Sky environment re-bakes reuse their PMREM target** by overriding `PMREMGenerator`'s private `_allocateTargets` for the call (fixed 128 px size). Falls back to a fresh target if three renames it. Avoids a render-target allocation per bake and every PBR material re-resolving its program on the bake frame.
- **Array uniforms are cached per program** (`render/core/uniformCache.ts`): wraps three's `PureArrayUniform.setValue` for float/vector/matrix arrays with a compare-before-upload cache, lazily when three first asks for a program's uniforms. Depends on three's internal uniform tree shape (`seq`, `type`, `size`, `setValue`); the test pins it — recheck on three upgrades.
- **Opaque draw order unchanged.** A program-major sort saved ~4% of Firefox GL calls but cost ~0.1 ms of Chrome GPU on the pad (over the Medium budget); dropped.
- **Terrain/ocean use `BatchedMesh` even without `WEBGL_multi_draw`** (Firefox): three's per-chunk fallback still shares one program setup and vertex array.
- **Settled deployables join a second static batch** (superseded: deployables now stay merged through rigid node slots, op/vesselbatch) after 30 still frames; any deploy motion restores the individual meshes first. Drills (posed every frame) are excluded.
- **Navball redraw tolerance 2e-4** (unit vectors; < 0.1 device px at the rim) instead of 1e-6, so a coasting orbit redraws a few times a second rather than every frame. Small edit in the HUD area.
- **Off-screen bake/merge programs compile in the flight warm-up** against an empty scene (three puts light counts in every program key; these passes draw lightless scenes).
- **Not changed, by choice:** the launch site's 200 km hide distance (the orbit test scenario starts above the pad, so the site's ~28 draws stay in orbit benchmarks), `ChunkBatch` per-instance frustum culling (re-uploads the batch's indirect texture every frame; the quadtree already culls) — both in `render/site` / `render/planet`, owned elsewhere — and bloom mip count (changes the look).

## A sense of place (WP5, 2026-10-08, op/wp5)
- **One site material instead of ~25.** The launch complex is drawn as four meshes (shadow casters within 300 m of the pad, the complex's other casters, ground-hugging non-casters, the 2048² pad deck) plus the animated dish, pad equipment and vegetation. Every surface carries its look per vertex: `color` (linear tint) and `aSite` = (texture layer, roughness, metalness, flags: emissive class + assembly-building highlight). Textures are layers of one 512² sRGB `DataArrayTexture` filled on first draw with `renderer.copyTextureToTexture(canvasTexture, array, null, layer)`: canvas → layer on the GPU, so privacy modes that blank canvas read-back still get correct textures. Decals and runway ends are alpha-cut layers of the same material (log depth already disables early-Z, so the `discard` costs no extra on Apple GPUs). Lamp posts are merged statics instead of two instanced meshes. Site draws per pad frame fall from 22 (main pass) + 11 (shadow pass) to 5 + 3, pad equipment included. Casters are split by distance because the shadow cache tracks only casters inside the vessel-hugging light volume and scales its rotation tolerance by a caster's reach: one site-wide caster mesh made Earth's rotation redraw the pad's shadow map continuously. Trade-off: non-square source textures (signs, logos, door, runway ends) are resampled to 512² (signs lose half their horizontal resolution; still legible at their viewing distance).
- **Paying for the pad (GPU):** paired runs showed the pad at +0.15 ms after the first version, all of it in the launch-site subtree (equipment ≈ 0.08 ms: clamps and hoods are new pixels right beside the default camera; static site ≈ +0.05 ms). Fixes, all in render/site: (1) the site's aerial perspective is integrated per vertex and applied per fragment, like the terrain's (with logarithmic depth there is no early-Z, so every overdrawn site/vegetation fragment paid for the integration); (2) the merged site stays indexed (shared vertices shaded once) with byte-packed tint/surface/normal attributes (~32 B per vertex, as before the per-vertex surfaces); (3) Earth keeps its original rock budget (80-face rocks and rock shadows only on airless bodies, where rocks are the ground cover). Result in the pad A/B below.
- **Pad equipment is fitted to the vessel, not modelled per craft.** `padVesselProfile` samples the held vessel's silhouette from part shapes (the build frame equals the pad frame while clamped). Four hold-down clamp arms on pedestals at the flame-hole corners reach the lowest non-engine structure (aft skirt) and fall back over their pedestals when the hold-down releases; three tower swing arms stand at the vessel where it is present and narrow enough, with umbilical hoods telescoping to its skin, and retract when the launch stage fires. One draw: the ten pieces are posed on the CPU into a single vertex buffer with the site material (three instanced meshes cost their own program and ~0.06 ms on the pad). Vertices are rewritten only while a piece moves (a few seconds around liftoff): a vertex upload invalidates the shadow-map cache. The mesh has fixed bounds covering every pose and is frustum-culled; unculled, it stayed in the shadow-caster list in orbit, and because the site moves relative to the vessel there, it forced a shadow redraw every frame.
- **Deluge steam is the site's own effect** (render/site, not the flight FX pool): one instanced draw, GPU-ballistic puffs boiling out of the open trench, rolling off its exit apron and rising around the hole while the engines fire over the pad, fading as the vessel climbs (40–220 m). Puff ages use a local clock — absolute UT (~1e9 s) has a 64 s float32 resolution. Capacity follows particle quality (40/96/160/200).
- **Trench readability:** the "black void" was mostly albedo — the soot texture averaged ~0.06 linear. The trench is now scorched concrete (~0.18 linear) with soot runs and deluge streaks; the deflector steel is lighter. No extra light or pass.
- **Buildings:** stronger cladding ribs/laps/grime, precast window façades with sills and dirt runs, textured roofs, a grating layer for platforms/arm decks, and a baked base-occlusion term in the vertex tint (walls split at 3.5 m so it stays at the foot).
- **Moon close-up:** (1) procedural crater micro-relief below ~3 km camera distance on airless terrain (`CRATER_DETAIL`): three scales (96/24/6 m cells, at most one crater per cell, rim and ejecta inside the cell), hashed in absolute body-fixed metres so the pattern neither seams at chunk borders nor repeats; perturbs the shading normal and brightens fresh rims; collision terrain unchanged. (2) Non-Earth terrain and airless rocks sample the vessel's shadow map (`SURFACE_SHADOWS`, direct light only); airless bodies extend the shadow depth range to 6 km so the lander's shadow reaches the ground from altitude; receiver bias is 0.3 m over the light camera's depth range; ground receivers skip the lookup whenever the ground is beyond that range (orbit). (3) Rocks are sunk 18 %, carry vertex base occlusion and get a sun-directed contact/cast shadow decal per rock batch (multiplicative blend, shares the rocks' instance data, length = height / tan(elevation), capped) instead of a shadow-map pass over thousands of instances. (4) A radial dust sheet (`surfaceDust`, one draw) races out under the exhaust on airless/thin-air bodies from ~45–160 m (scaled by thrust), thickening as the vessel descends.
- **Backlit vessels:** the baked sky environment adds, above thin air only, a faint cool fill and a broad lobe around the Sun (rim light on grazing hull faces). IBL bake only: no light, program or per-frame cost; the pad and thick air are unchanged.
- **Found, not changed (render/core):** on the pad the shadow map is redrawn ~5×/s on main and here alike, triggered by the launch-site vegetation: the cache's rotation tolerance divides by a caster's reach from its own origin (cells are 1.4 km), so Earth's rotation alone exceeds a quarter texel. Measuring reach against the light volume would let the pad cache for seconds.
- **Not done here:** Earth coastline distance field (the 2026-10-07 imagery mask already replaced the stair-stepped land/sea mask; see the orbit comparison in PROGRESS), multi-layer clouds/speed cues/Mach effect (ascent atmosphere: clouds are a budgeted GPU family in ascent/orbit and the Mach cone lives in render/fx, owned by WP1). The Suicide Burn mission lands with the Sun ~88° high, which hides the lander's shadow beneath it and flattens the regolith; a lower Sun there is a scenario/gameplay change left to its owner.
- **Crater micro-relief only on High/Ultra** (`terrain.craterScales`: Low/Medium 0, High/Ultra 3; round 4, 2026-10-09). Measured on the 3060 Ti at 2940×1840, 40 m above the Moon: the three scales cost +0.25 ms of the +0.35 ms moonLow regression on Medium, ≈0.08 ms per scale. Cheaper forms did not help — a texture-lookup cell, a polynomial rim, loop instead of unrolled planes/scales, shorter fades and a single triplanar plane all measured within 0.04 ms of the original (log depth defeats early-Z; the cost scales with evaluations in the already heavy terrain shader, not with their maths). Medium = 1 (the 96 m scale) would cost ≈ +0.09 ms if wanted.
- **Earthshine strong enough to see** (round 4). The Moon's planetshine colour came from Earth's *terrain land colour* (`surface.colors[1]`, dark green 0.13), so it was green and ~3× too dim; it now uses Earth's whole-disc reflectance (0.29/0.31/0.36, `discAlbedo`). The displayed ratio is 8·√(physical) (≈11 % of sunlight for a full Earth, ~6 % at quarter phase; cap 0.15): on the real pipeline √ alone and 4·√ still render the night side at 0–2/255 under the ACES toe; 8·√ gives ~5/255 with crater rims readable. The extra fill on the Earth-facing day side is ≈3 % of sunlight (not visible in the day shots).
- **Launch site hidden beyond 60 km** (was 200 km, which an earlier entry above kept by choice; round 3): past 60 km the 1.2 km complex spans a few pixels, so ascent and low orbit no longer pay its draws.
- **moonLow bench case teleports to 40 m** instead of flying a scripted descent: the Suicide Burn mission now ends after 2 s of hovering above 100 m, which froze the old descent at ~1.5 km.
- **Round 5 re-check after merging main (vessellight, ctxloss, workerinit), 2026-10-09.** Chrome/3060 Ti, Medium, 2940×1840, fenced GPU, 3 interleaved reps (`docs/performance/perfgpu/ab-wp5r5.md`): pad 2.43 → 2.45 ms (+1 %, within noise), orbit 2.06 → 2.03 ms, moonLow 1.61 → 1.69 ms (+0.08 ms; +50 k triangles: rocks, rock and lander shadows, dust). CPU steady (`perfcpu2/round2/wp5r5-cpu.json`, 4× throttle, 2 reps): pad 12.47 → 11.31 ms, ascent 18.19 → 16.75 ms, orbit 10.43 → 9.96 ms; draws pad 163 → 146, ascent 248 → 228, orbit 129 → 101.
- **Found, not changed:** the Moon's regolith shows a diagonal checker pattern from about 8 km up (day side, Medium). It is identical on main, so it comes from the regolith texture tiling and not from this branch's craters. `r5-chrome-moonDay.png` and `r5-chrome-main-moonDay.png` in `C:\wsp-tools\shots\wp5\` show it.

## Terrain and texture heap (2026-10-08, op/heapfix)

- **One index pattern.** Land and ocean chunks carry no index arrays; every chunk of a quadtree shares one
  `BufferAttribute` over `chunkIndices(res)`. Evicted geometries detach it before dispose so its GPU buffer survives.
- **Cache budget in bytes.** `terrain.cacheMB` (Low 16, Medium 32, High 64, Ultra 96) caps CPU bytes of *stale*
  chunks (not visited by the selection walk for 30 frames); `cacheSize` now counts land + ocean meshes. Chunks in
  use (selected, their ancestors and out-of-frustum siblings) are never evicted: on the pad they are the bulk of the
  cache, and only denser packing or Ultra density (owner's call) reduces them. Stale chunks are evicted during a
  reused selection too (only those the last walk did not visit) and while the planet is drawn far.
- **Own multi-draw batch instead of three's BatchedMesh.** BatchedMesh keeps a full JS copy of the batch and only
  doubles. `ChunkBatch` is a Mesh drawn through three's batching program path (`isBatchedMesh` + matrices/indirect
  textures) over GL buffers it owns (`GLBufferAttribute`): slots are written from the chunk arrays, resizes copy
  GPU-side, growth ×1.5, shrink to 1.5× the recent peak after 8 s at ≤ 40 % use, release when idle. Index buffers
  are typed as element data inside a private VAO; all writes use COPY_* targets. Depends on three internals
  (`_multiDraw*`, `_matricesTexture`, `_indirectTexture`): re-check on three upgrades (tests/chunk-batch.test.ts).
  The per-draw fallback without WEBGL_multi_draw (Firefox) uses the same fields.
- **Dropping uploaded pixels.** `render/texturePixels.ts`: owners drop DataTexture pixels once their renderer holds
  them; an upload that still needs them only allocates and `onUpdate` refills asynchronously. Flight drops the far
  bake and the part textures it uploaded; at flight end part textures revert to 1×1 placeholders and reload through
  the worker/IndexedDB path so editor/thumbnail renderers never upload empty pixels.

## Docking indicator status, live key hints, no negative zero (2026-10-09, op/dockqa)
- **Docking indicator headline explains why the ports will not latch.** `dockingStatus` (`src/flight/hud/TargetPanel.tsx`) mirrors the sim's capture test (`findDockingCandidates`): `CAPTURE` only when range, relative speed and angle are all inside the envelope; otherwise `TOO FAST`, `MISALIGNED`, `REARMING` (a port disarmed by an undock until the ports drift 2× capture range apart), `ALIGN` (out of range) or `SIZE MISMATCH`. Previously it said `CAPTURE` on range alone. `DockingTelemetry.armed` carries the disarmed state.
- **Key hints follow the player's bindings.** The indicator footer and the `?scenario=rendezvous` message read `bindingLabel(...)` instead of hard-coded I/K/J/L/H/N/R.
- **No negative zero in readouts.** Docking readouts use `fixed()`; `formatSpeed` prints `0.0 m/s` for |v| < 0.05 (a target drifting apart at 0.01 m/s used to show `-0.0 m/s`).
- **Map hover ignores the HUD on top.** `MapView` counts the pointer as on the map only when the window `pointermove` target is the map canvas (`pointerOnMap`). A closest-approach marker under the navball speed button used to show its "Click to pin" tooltip while clicks went to the button.

## Docking UX follow-ups (2026-10-09, op/dockux)
- **Headline `APPROACH`:** `dockingStatus` out of range says `ALIGN` only when the axes are off by more than the capture angle or the lateral offset exceeds the capture range; a lined-up craft at 5 m reads `APPROACH` (dim, like `ALIGN`).
- **Docking mode ends on dock:** `dockingModeAfterEvent` (`src/flight/dockingMode.ts`) turns the flag off when a `docked` event involves the active vessel; re-enable with the button or `?scenario=rendezvous` as before.
- **One closest-approach lead:** `CLOSEST_APPROACH_LEAD = 60 s` (`ui/map/mapActions.ts`) is used by both the vessel menu and the closest-approach marker menu (`pathPointWarpTime`); other markers keep their 10 s lead. Fixed, not speed-scaled.
- **Total Δv readout** is `white-space: nowrap` (stays on one line at 1280×720; 21 px high).
- **Pad map "Landing: hold attitude …" was a mislabel.** The row is the landing-prediction toggle (default on), but the predictor never runs for a prelaunch/landed/EVA vessel, so the toggle and its "Unpowered · drag, heating…" hint described nothing. `landingPredictionApplies` now hides both unless the vessel is flying; the driver uses the same predicate.

## WebGL context loss (2026-10-09, op/ctxloss)

- **Recovery.** three.js re-creates programs, geometry and any texture backed by CPU data after `webglcontextrestored`, but GPU-only content comes back blank: the Earth imagery (strip-uploaded night/water textures and the merged day+water target), the baked cloud and Milky Way cube maps, PMREM environments (flight sky, hangar, hub, thumbnails, hangar reflection probe), the light shadow depth (`ShadowMapCache` kept skipping redraws) and the navball canvas (unchanged-frame skip). New `render/core/contextRecovery.ts` (`onContextRestored`, `RestoreHook` for owners that only see the renderer in `onBeforeRender`) lets each owner reset its own state; callbacks only drop stale GPU objects and queue work, so recovery runs through the existing budgeted streaming/bake paths and nothing was added per frame. Earth imagery re-streams the bundled preview first, as at start: decoded strips still held (or shared with another renderer) are reused without decoding, otherwise they are fetched again from Cache Storage / the service worker precache (no network when cached). **Rejected:** keeping decoded 8k/16k strips alive after upload just in case (128 MB+ of CPU memory for a rare event). The cloud source is reloaded the same way for the re-bake; `uCloudShell` is zeroed until it finishes. Bake/stream steps are skipped while `isContextLost()` so they cannot "complete" against a dead context. `GpuTimer` drops its invalid queries and re-enables the extension (the pending queue otherwise stayed full and `gpuMs` froze). Remaining known gap: a context lost *during* the first load of a never-rendered object is covered by its normal first-use path.
- **The imagery merge pass is kept across a restore** (three recompiles its program; disposing it would also orphan its off-screen warm-up registration from op/ffperf).
- **Verified (production build, Chrome and Firefox, forced `WEBGL_lose_context`):** in orbit over Earth, main comes back with no imagery or clouds; the branch restores both, and the cloud and Milky Way cube read back byte-identical to before the loss. In the editor, main's frame darkens after a restore (lost studio environment / hangar probe) while the branch's mean colour matches the pre-loss frame exactly. Not exercised in a browser: the hub scene and the part-thumbnail renderer.

- **Vessel ground bounce and sea glint (2026-10-09, op/vessellight):** The flight sky environment's planet disc is tinted by the body's *darkest* palette colour (Earth's ocean, lunar maria at 0.055) with irradiance ≈ 1, so a hull landed on a bright, sunlit Moon received roughly a tenth of the light the visible regolith reflects, and its shadow side went black. An additive `uBounce` term in the existing PMREM bake (no new pass or program, and re-baked under the same quantised key) adds local ground radiance = albedo × 3.2/π (the hull's own sun irradiance) × the disc's Lambert term, × 1.3 regolith backscatter on airless bodies. Albedo comes from the mid palette colour on land and the darkest over liquid. It scales with eclipse visibility and the sun's colour, and fades between 0.3 % and 3 % of the radius above the datum, where the local albedo stops representing the disc. The shared water BRDF soft-compresses its sun glint to ≲ 4 (`s/(1+s/4)`) instead of hard-clamping at 200. Near the sea at grazing view, a wide glitter path sat at the clamp, and bloom smeared the low-sun orange over the frame as a brown veil (the "murky splashdown"; aerial perspective and camera height were ruled out by shader probes). Glints seen from orbit (≲ 1) are essentially unchanged.
- **Map markers under HUD panels are nudged clear (op/mapmarkers).** Option A: an orbit marker (Ap/Pe, encounter, escape, impact, AN/DN, closest approach) whose true point is within 6 px of a HUD block is drawn at the nearest spot ≥ 10 px outside every block and inside the viewport, joined to the true point by a 1 px leader line (65 % opacity, marker colour). Picking, hover and pinning use the drawn position, so the marker is clickable again. Nudged spots are reserved so two covered markers do not stack; if nothing clear exists the marker stays put. A caption that would run under a block flips to the glyph's left (right-aligned via `right:`), and is dropped if that side is covered too (pinned details stay). Pure logic is `render/map/hudAvoid.ts` (tests/hud-avoid.test.ts). Option B (fade + edge chip) was rejected: it needs a second marker widget and loses the position. HUD rectangles come from `HudRectCache` (`render/map/hudRects.ts`): a selector list (`flight/hud/hudBlocks.ts`, mirrors the `pointer-events: auto` rules in hud.css, plus `.nb-speed` and `.stg-dv` which overflow their parents) is measured with `getBoundingClientRect` only after a ResizeObserver / MutationObserver (child list, class/style) / window-resize signal, at most every 250 ms, never per marker; rows scrolled out of a clipping list are clipped to it. Per frame: no allocation except the leader's transform string while a nudged marker moves. Maneuver-node sprites and the gizmo are not nudged (a node under a panel can still be reached by moving the camera; the node menu lives in the HUD).

- **Terrain chunk vertices packed to 20 B (2026-10-09, op/vtxpack).** Positions are stored relative to the chunk's 1024 m-aligned origin instead of its centre: the local position then *is* the detail-texture coordinate, which drops `aDetail` (12 B), and the offset grows by at most ~1.8 km, so float32 stays sub-millimetre. `quadtree.place` translates by the origin; bounding spheres (and the batch frustum test, which now applies the slot matrix to the sphere centre) keep the true centre. Normals are octahedral int16×2 normalised (`octEncode`/`octDecode`, < 0.01° error; int8 would save 2 more B but at ~0.7° steps, not tried, since int16 keeps the 4-byte alignment anyway). Colour is rgba8 with the alpha unused, so each attribute stays 4-byte aligned for ANGLE/Metal; ocean keeps f32 depth. 39/40 → 20 B/vertex, roughly halving the terrain chunk cache (Ultra pad 341 → 174 MB) and cutting batch GPU memory by about 30 % (indices unchanged). Measurements are in docs/PERFORMANCE.md. Verified in Firefox (no WEBGL_multi_draw) and CDP Chrome: pad close-up, 20 km lunar orbit and lunar surface show no seams, and Earth pad frames are pixel-identical to main. A forced context loss restores both batches to their full draw counts.
- **(Resolved by op/moonctx below; the texture guess was wrong.) Known, pre-existing (not this branch): after a forced context loss in low lunar orbit, the Moon renders blocky/low-detail** (same on main 711e5ede, Firefox; Earth pad is fine). Probably a Moon data/bake texture whose CPU pixels were dropped and that has no restore hook. Shots: C:\wsp-tools\shots\vtxpack\ctx-ff-{A,B}-moon-{before,after}.png.

## Vessel draws once per material (2026-10-09, op/vesselbatch)

- **Rigid node slots.** Every merged vessel vertex carries `wspNode`; a shared 384×64 RGBA32F texture (`render/core/rigidNodes.ts`) holds each moving frame's 3×4 transform relative to the vessel frame. Moving frames are gimbals, control surfaces, gear joints, brace stages and every `userData.deploy` node (`isMovingNode`). Their leaves merge in the node's own frame, so a vessel draws once per material (and vertex layout) while engines gimbal and arrays deploy. Plumes (exhaust anchors), lamp lenses (per-part material) and EVA limbs stay individual. Slot 0 is the identity for rigid geometry and every unbatched mesh, so one program serves both. This supersedes the settled-deployable second batch and the per-node individual draws of `isAnimatedNode`.
- **Why a shared texture, not uniforms:** part materials are shared by every vessel, so a per-vessel uniform could not tell vessels apart (three only refreshes material uniforms when the material changes). Each vessel reserves whole rows of 128 slots (64 rows), so its changes upload as one `texSubImage2D` range per row. Out of rows → that vessel's moving frames draw individually (old behaviour).
- **Node transforms are rigid + uniform scale** (rotation, translation, the chute canopy's uniform scale), so the vertex shader maps normals with the 3×3 part; a hidden node (`visibleAbove`) gets a zero matrix (degenerate triangles). A new non-uniform-scale animation would need a normal matrix.
- **Node patch lives in the thermal part variant** (`thermal-v3`), and `thermalGeometry` always adds `wspNode` (an unbound attribute would read whatever generic value another program left at that location). One program family: no new programs to warm, and staging's unbatched frames use the same programs as the batch. Hand-written override shaders (photo DOF depth) use `NODE_POSITION_GLSL` with a default attribute value of 0.
- **Shadows:** merged meshes get a node-aware `customDepthMaterial` (one shared, plus one per alpha-tested source). The shadow cache cannot see shader-side motion, so pose changes over 1e-4 bump `userData.casterVersion`, which joins the caster key. Meshes with moving frames are `frustumCulled = false` (deployed geometry leaves the rest-pose bounds).
- **Only re-posed parts rewrite slots:** each part remembers gimbal a/b, gear compression/steer/spin and deploy; unchanged → no matrix work and no upload. A new animation input in `animatePart` must be added to that pose vector.
- **Repeats are flattened, not instanced.** An instanced draw needed its own `#inst` program variant and material setup, which cost more GL calls than its vertices. Selene gains ~12 k vertices (+12%); Selene-real ~+4 k. Multi-material leaves (fins, flaps) are split by geometry group instead of drawn individually. Supersedes the instancing part of "Batched part heat".
- **Packed ORM bound once:** flight part variants whose roughness/metalness/AO maps are the same texture drop the metalness and AO maps and read B and R from the roughness texel (three's own chunk math). This means two fewer texture binds per material switch and two fewer fragment fetches. It follows the variant's current maps: restoring them returns three's path (used for the same-frame A/B, pixel-identical).
- **Context restore:** the node texture is CPU-backed, so three re-uploads it, but pending update ranges would make that upload partial. Every renderer that compiles a node program subscribes to its restore; the callback clears ranges and forces one full upload; ranges resume after three's `onUpdate`.
  Verified in Firefox and Chrome with a forced loss: batched and individual meshes still match after the restore and after a post-restore re-pose (docs/PERFORMANCE.md).
- **Not done:** merging colour-only material variants (accent/anodised families) into vertex colour would save ~3 more draws on Selene; skipped for now (small, and clearcoat/normal parameters differ in most families).


## Planet shader clock wrap (2026-10-09, op/seaedge)
- **Cause of the stair-stepped glint edge near splashdown:** not cloud shadows, masks or depth. Flight passes absolute UT (~9.6e8 s) as `uTime`, and a float32 uniform at that size has a 64 s step. The ocean's wave drift `(vDetail + uTime·k) / scale` reached ~2e9, where float32 steps are 128 m, so wave normals were constant over 128 m squares aligned to the body axes. Inside the glint that showed as tilted blocks with stair-step edges (and, at 500 m, a checkerboard). The waves also only moved once a minute. This has been present since flight first used the planet renderer (`a5269c94`).
- **Fix:** `shaderTime()` (`render/planet/uniforms.ts`) folds the clock to 1e5 s on the CPU before upload (planet uniforms, the Sun, surface features). This gives 8 ms resolution. 1e5 s leaves the gas-giant `mod(t, 1e5)` unchanged and is a whole multiple of the 4000 s and 12500 s effect cycles; the other animations jump once per ~28 h of game time. LaunchSite already wraps its wind clock (`t % 4096`).
- **Visible result:** the sea near the camera now shows the designed wave glitter (sparkling glint path) instead of a flat sheen with blocks. Orbit views are unchanged (Chrome mean pixel difference 0.16/255).
- **Cost (Chrome fenced GPU, medium, A/B/A/B):** pad and orbit equal within noise. On the sea view the frame rises from ~2.44 to ~2.54 ms; almost all of that is `UpscalePass`, whose flat-footprint early-out no longer covers the now-detailed water (0.117 → 0.228 ms). The scene pass rises by +0.02 ms.
- **Rejected:** fading wave octaves by texture footprint. It hid part of the symptom; the blocks persisted with mipmapping disabled, and the real cause was the time precision.

## Colour-only vessel material variants (2026-10-09, op/variantmerge)

- **Explicit compatible families:** accent paints, anodised metals and gold/silver foil use a shared white material
  per family when batched. Each family's coloured and white materials come from the same factory, preserving
  maps, normal scale, roughness, metalness, clearcoat and anisotropy. Other families remain separate; similarly
  named white/charcoal paints have different surface settings, and status LEDs have different emission.
- **Bake the linear albedo into existing vertex colours at batch construction, after AO/weathering/soot.** Only
  batch-owned geometry changes. Source meshes keep their materials and vertex colours for individual rendering
  between staging and re-batching, and for stress overlays. Editor highlighting clones do not inherit family
  registration. Thermal variants carry the same family registration and retain independent heat/node slots.
- **No palette texture or new shader variant:** the existing `color` attribute already does the multiplication.
  No new per-frame work, allocations, attributes, texture fetches or recovery hooks. CPU-backed batch geometry
  restores through three.js; the existing full-upload-on-restore contract in `rigidNodes.ts` remains authoritative.
  This supersedes the deferred colour-variant item under “Vessel draws once per material”.

## Maneuver nodes under HUD panels (2026-10-09, op/mnodehud)
- **Approach: move the drawing, not the node.** A node whose true screen point is under a HUD block (same `HUD_BLOCKS` rectangles as the orbit markers) is drawn and grabbed at the nearest clear spot, with a thin node-blue leader line to its true point on the orbit. The node's time and Δv are untouched, so the burn, the planned orbit and the node menu all stay correct.
- **The selected node carries its gizmo.** It stands `HANDLE_OFFSET + 16` px (76 px) clear of every panel, so all six handles are reachable as well. If that cannot fit, it falls back to 14 px. Other nodes stand 14 px clear. The cover test and the clearance use the same distance (`nodeClearSpot`), so a node sliding towards a panel is pushed along the panel edge continuously and never jumps at a threshold. Nudged spots are reserved (gizmo-sized for the selected node), so later nodes and the orbit markers do not land on them.
- **Drags act on the true point.** A node grab records the offset from the drawn icon to the true point. The slide projects cursor + offset onto the orbit, so a nudged node moves 1:1 with the mouse and can be slid deep under a panel (pointer moves over the HUD still reach the window listener). The icon then tracks the panel edge and the leader shows where the node really is. The offset stays fixed for the whole drag. Re-deriving it each move would loop: the nudge depends on the point being solved for. Handle drags and Alt+wheel use the drawn gizmo, whose centre and handles are moved together, so their screen directions stay consistent.
- **Create.** You still cannot click the covered stretch of orbit itself (the panel takes the pointer). To put a node there, place it on the visible part and slide it under the panel, or use Add node on a nudged Ap/Pe/marker menu.
- **Cost:** for each node, one rectangle scan per frame (a few dozen comparisons). A nudged node adds an unproject and a leader-line transform string, rebuilt only when its angle or length changes. HUD rectangles are now refreshed once at the top of the map update rather than in the marker pass, so nodes see them first. No new per-frame allocation.
- Verified in CDP Chrome (1470×920): a node under the navball cluster. Before the change, a click at its point hit `DIV.nb-burn`. After it, the click lands on the map canvas and opens the node menu, the prograde handle pull gives 0 → 48 m/s, and the slide moves the true point 110 px under the panel while the icon follows the panel edge.

## EVA fixes and polish (2026-10-09, op/eva)
Supersedes the D-011 jetpack numbers and the "jetpack cannot lift against lunar gravity" note under *Boarding from the ground*.
- **Jump was routed to staging:** Space was the `stage` action, and `requestStage()` refuses an astronaut (showing the staging refusal), so the jump never reached the sim. New EVA-context action `evaJump` (Space; gamepad A is a tap on EVA, not the 0.75 s stage hold). `stage` is no longer shared with the EVA context, so Space can never stage the craft the astronaut left.
- **Jetpack numbers:** 35 N / 600 m/s (≈0.35 m/s², 31 m/s) could not be felt and could not leave the ground anywhere but asteroids. Now 300 N and 2,200 m/s exhaust (hydrazine-class monopropellant, ≈225 s), same 5 kg load: ≈3 m/s² and ≈113 m/s. It flies on the Moon (1.62 m/s²), not on Mars (3.71) or Earth. Boarding still refills it.
- **Jetpack switch:** the RCS key (R) toggles the jetpack on EVA; `ControlInput.rcs` carries it to the sim (no protocol change). A new EVA starts with it on when the host was flying/in space and off when the host was landed, splashed or on the pad, so walking off a ledge does not burn gas. Off: no thrust at all. On: translation fires whenever the feet are off the ground; holding up on the ground lifts off only where the jetpack beats local gravity (elsewhere Shift still runs, no gas spent).
- **Control frame:** near a surface (where `ground()` answers) controls use the camera heading levelled to the local horizon (forward stays level, up is straight up, whatever the camera pitch); in space the full camera attitude. Walking speed no longer drops when the camera looks down.
- **Facing:** the astronaut turns (6/s) toward the walking direction, or the camera heading while thrusting, and otherwise holds still — previously it spun to follow the camera even when standing.
- **Step-down:** a walking astronaut follows terrain that drops away by up to 0.3 m per step (crests, downhill), so running over bumps no longer flickers between landed and flying (walk animation snapping, the jump key dropping out). Jumping or lifting off disables it for that step.
- **Implicit ladder down (exit) as well as up (boarding):** leaving a landed/splashed/pad vessel used to drop the astronaut from the hatch (6 m Kestrel, 15 m Meridian, 24 m Selene; 10–21 m/s impacts, survived only by the 4 cm contact band catching the fall) and Meridian/Selene could not then be re-boarded from the ground (4.2 m / 12.9 m beyond reach). Now the astronaut is placed on the ground straight out from the hatch, past every part across their path (fins, wider stages, legs, clamps) plus 0.6 m, upright and facing the vessel. Boarding from the ground measures horizontal distance to that same spot, at any hatch height, for grounded vessels; the BOARD_CLIMB rule remains for other cases. Exit/boarding in flight and in orbit is unchanged (hatch position, COM/momentum conserved).
- **Pad flame pit:** collision terrain is flat over the pad's open flame hole/trench (render only), so an astronaut could appear standing in mid-air over it. The exit spot avoids it: hatch side first, else the side needing the shortest walk out past the pit edge (`LAUNCH_PAD_PIT`, now shared by the 3D pad and the game). Walking over the pit afterwards is still possible (pre-existing collision gap, not addressed).
- **EVA HUD:** the astronaut card shows the jetpack switch (clickable, R), a gas gauge, and one line of the controls that apply right now (on the ground / falling with the jetpack off / flying / empty). Hops no longer toast "Landed on …". Limbs ease in and out of the stride instead of snapping.
- **EVA lesson lander:** `placeOnSurface` at the fixed default direction put the Selene training lander on a 12° lunar slope, where it toppled within 7 s (the lesson opened on a capsized lander). The lesson now uses `levelSite` (the most level point of a 9×9 grid within ~1.7 km, judged over a 4 m footprint): 0.9° slope, settles at 1.6°.
- **EVA strafe keys:** A/D only. The Q/E duplicates made every EVA key hint and lesson text read "A / Q", and Q/E are roll keys a veteran expects to mean something else. Saved custom maps keep whatever they store.

## Blocky Moon after a context restore (2026-10-09, op/moonctx)

- **Cause: adaptive resolution, not lost GPU data.** Every Moon texture, chunk and batch slot came back after the restore (probes: near mode, same chunk count, batch draws = live slots). The blocky look is the *far sphere* (2048-px bake, ~2.7 km texels), and it also appeared before any loss: in the vtxpack "A" run the Moon was already blocky because adaptive resolution had dropped during loading. The near/far switch (`wantsTerrainLod`: projected radius > bake width / 5) used `lodViewportHeight`, which includes the adaptive scale. In a 20 km lunar orbit the projected radius sits close to that threshold, so a drop to 0.55 put the Moon on the far sphere. The restore triggers this because every program recompiles over a few seconds of slow (< 250 ms) frames, which adaptive treats as overload. It recovered only once adaptive climbed back, which Firefox (no GPU timer queries, frames rarely at the target) often never did.
- **Fix.** The near/far decision uses `RenderPipeline.lodSwitchViewportHeight` (`lodViewportHeight` with the adaptive factor removed; `switchViewportHeight` on the planet update, flight only). Chunk refinement (screen-space error) still follows the adaptive scale, so a GPU-bound drop still sheds geometry (42 instead of ~70 chunks at 0.5), but the body no longer swaps to the far bake. Behaviour at adaptive scale 1 is unchanged. Separately, `AdaptiveQuality.hold(5000)` runs on `webglcontextrestored`, so the recompile stall is not judged as load (sustained slowness afterwards still is). Hub, map and portraits keep a single height (no adaptive scaling there that matters).
- **Launch site after a restore (found while checking the pad, also pre-existing on main):** the trench walls and floor, the building facades and the gantry base disappeared for good (stars showing through the trench). `SiteTextureArray` layers only ever existed on the GPU (`copyTextureToTexture` from canvases), so three re-allocated the array empty and every textured site surface hit its alpha discard. The array now keeps its source map (the canvases are already held by the site texture cache and `LaunchSite.track`, so no extra memory) and a `RestoreHook` queues every layer again; the next site draw re-runs the normal `fill`.
- **Rejected:** hysteresis on the switch (it would still go to far after a large enough drop and needs tuning per body); re-uploading or re-baking Moon data (nothing was missing).
- **Verified (production build, forced `WEBGL_lose_context`; adaptive scale forced to 0.5 six seconds after the restore for a deterministic A/B):** Firefox: main went to far and stayed there (blocky); branch stayed near. CDP Chrome: main went to far while at 0.5 (back to near only when the scale recovered); branch stayed near. Unforced Firefox Moon, plus Earth 150 km orbit and the pad in Firefox and Chrome, stay near through the restore; the pad's site surfaces come back in both browsers (main: missing after 40 s). Driver `C:\wsp-tools\drv-ff\moonctx-ts.mjs`; shots `C:\wsp-tools\shots\moonctx\` (`ff-{base,fix}-force-*`, `cdp-{base,fix}-force-*`, `*-fix-{moon,orbit}-*`, pad `cdp-base-pad-*` vs `{cdp,firefox}-fix2-pad-*`). Cost: one extra `tan` per planet per frame for the switch height; no allocation.

## Regolith detail tiling (2026-10-09, op/moontile)
- **Cause of the diagonal grid on the Moon's day side (≲8 km, Medium and up):** the terrain detail texture, not the WP5 craters, rocks or dust. Its texture coordinate `vDetail` is chunk-local and repeats every 1024 m, and the coarse albedo octave tiled a 256 m copy of a 256² value-noise tile. That tile has strong large features (a dark "cross"), so 20+ repeats per view read as a grid running diagonally across the screen. Turning off only that octave's albedo removed the grid at 8 km and 2 km. At 40–200 m the 32 m and 4 m octaves showed a weaker regular blob lattice.
- **Fix (`createTerrainMaterial`, same 6 + 3 + 3 fetches as before):** the coarse pair samples absolute body-fixed metres (`transpose(uBodyRot) * rel`; float32 error ≤ 0.25 m, invisible at these scales) at prime periods 1531 m and 263 m instead of 1024/256 m. Each finer octave (263 m, 32 m, 4 m) blends between two independent channels of its own fetch (A↔R) under a region mask taken from the next coarser fetch, with a polynomial variance correction. Neighbouring tiles therefore differ and there is no long-range lattice. The 32 m and 4 m octaves stay on `vDetail` (no precision change near the ground).
- **Cost (Chrome / 3060 Ti, Medium, 1600×900, fenced, old and new shaders swapped in the same scene, 3 interleaved reps):** 8 km +0.004 ms, 2 km +0.006 ms, 200 m +0.007 ms, 40 m +0.010 ms. Projected to 2940×1840 that is ≤ ~0.04 ms. A direct measurement at that size was within its ±0.1 ms clock noise. Low has `detail: false` and is unchanged.
- **Rejected:** (1) Domain warp of the 256 m octave by the coarse fetch. It removed the grid but gave marbled or wood-grain streaks, and still +0.015 ms. (2) A second incommensurate 409 m octave (+3 fetches). It was clean but cost +0.02–0.03 ms at 1600×900, about +0.05–0.066 at 2940×1840. (3) The same without the 1531 m layer: the 263/409 lattices share axes and beat into a fine row pattern at 8 km. (4) Skipping triplanar planes with ~0 weight to pay for extra fetches: not reliably faster on ANGLE, sometimes slower.
- **Visible result:** the Moon's mottling looks the same in kind, with no grid at 8 km, 2 km, 200 m or 40 m (Chrome and Firefox). Earth's pad is unchanged. From 3 km Earth's green/brown mottling is a little less blocky. Shots: `C:\wsp-tools\shots\moontile\shot-{before,after}-*.png`, `ff-{before,after}-*.png`; driver `scripts/bench/moontile-shots.mjs`.

## QA of last night's merges (2026-10-09, op/qa)

- **Launch-site texture array is refilled after a context restore.** `SiteTextureArray` (wp5) fills its layers with `copyTextureToTexture`, so they exist only on the GPU. It came after op/ctxloss and had no restore hook. After a forced `WEBGL_lose_context` the layers were blank (alpha 0) and the site shader's decal cut discarded every textured surface: in the hub and on the pad, the assembly building walls, apron, roads, tower panels and trench walls vanished (stars showed through the trench). It now keeps its layer sources (the cached site canvases, already held in memory) and re-queues the fill from a `RestoreHook` attached on first fill. Nothing is added per frame. Verified in Firefox with the hub camera pinned (`?hubCam`): after two restores the frame is pixel-identical to before the loss (main: mean difference 1.21/255, with surfaces missing).
- **Part thumbnails retry after a context loss.** During a loss every queued part failed immediately and was cached as a failure, so 14 of the 24 visible palette cards stayed placeholders for the rest of the session (Firefox, loss mid-generation). The queue now pauses while the context is lost and resumes on `webglcontextrestored`. A failure during a loss is re-queued, not cached. A render whose context is lost by the time its PNG is encoded is not accepted (it could otherwise persist a blank image to IndexedDB). With the fix, all 24 render and the reload serves all 24 from IndexedDB, none blank. Not covered: `renderCraftThumbnail` (synchronous, load-dialog previews) still returns whatever the canvas holds if called while lost.
- **Ocean drifts repeat whole tiles per shader-clock period.** With `shaderTime()` wrapping at 1e5 s, each wave layer jumped by a fraction of its tile at the wrap (e.g. 1.3 m/s × 1e5 s / 64 m = 2031.25 tiles). For one frame the glint pattern changed as much as a random jump: mean sea-pixel difference 13.6 vs 0.4–1.7 for a normal 1/60 s step and 16.7 for a random time. `loopingSpeed()` nudges each drift (by under 0.1 %) to a whole number of tiles per period. The Titan rain phase gets the same treatment. Measured after the fix: 0.47 across the wrap vs 0.77 for an ordinary frame.
- **The sea strobed at high warp (fixed 2026-10-13, op/coopsea; see "Sea wave clock" below).** One frame's clock step at ≥10 000× (≥167 s of drift) decorrelated the waves completely (sea difference per frame 6–14, as large as a random jump); at 1 000× it was partial (4–8). This predated the clock wrap: the old 64 s-step clock jumped the same way. The owner chose a separate wave clock capped at ~4× real time.
- **Firefox "Permission denied to access property "length"" is driver noise.** It appears on a `data:` page with no game code, 31–38 ms after launch while the tab is still `about:blank`, and only when puppeteer preload scripts (`evaluateOnNewDocument` → BiDi `script.addPreloadScript`) are registered: 2 of 6 runs with preloads, 0 of 3 without. `qa-lib.mjs` already filters it.
- **Firefox A/B for wp5 r5 (pre-wp5 main `711e5ede` → wp5 r5 tip `a3f7b16b`).** Windows Firefox, RTX 3060 Ti, 1600×915, fresh profile per run, 2 interleaved reps, 10 s steady state, `__perf` CPU ms per frame (Firefox has no GPU timer). Medium: pad 3.48 → 3.34 ms (draws 310 → 260), ascent 5.24 → 4.92 ms (draws 158 → 230: the site is still drawn at 19 km under the 60 km rule), orbit 3.62 → 2.65 ms (draws 185 → 153), moonLow 2.60 → 2.73 ms (draws 200 → 204, +50 k triangles). High: pad 3.42 → 3.08 ms, moonLow 2.47 → 2.48 ms (triangles 2.74 M → 3.32 M). No regression beyond noise, which is about ±0.4 ms between reps. Frame intervals cannot tell the builds apart: Firefox under automation paces at ~30 ms p50 in both. Log: `~/.t3/projects/wsp-traces/qa/ab.log`. Shots: `C:\wsp-tools\shots\qa-ab\`.

## EVA round 2 (2026-10-09, op/eva2)
- **Hatch distance through hops:** off the ground the reading switched from the on-foot measure (horizontal distance to the spot below the hatch) to the straight line to the hatch, so a 0.3 m hop beside the Meridian read 4 → 16 → 4 m. Now the on-foot measures add the feet's height above the terrain in quadrature and the straight line still counts (min of the two): continuous, and high above the ground the straight line wins as before.
- **Hatch marker:** during EVA the nearest free hatch within 250 m gets a small diamond and caption ("Hatch · 12 m", "Board · Enter" in reach) in the flight label layer — a DOM element, so no draw call or shader program (no mid-flight compile). Target and caption update at telemetry rate (10 Hz); the position is projected every frame from the render-interpolated vessel without allocation and written only when it moves ≥ 0.5 px. Off screen it sits on the view's edge (below the top bar) with an arrow; behind the camera the direction tilts toward the bottom edge by the depth behind (continuous across the camera plane, so a hatch overhead does not flip between top and bottom). Dimmed when the hatch faces away (behind the hull).
- **Locked camera on EVA:** the locked camera rode the astronaut's attitude while the astronaut turned toward the (camera-relative) walking direction, so strafing spun both round on the spot (~85°/s in Chrome) and any orbit offset did the same walking forward. On EVA `locked` now keeps the horizon frame and the astronaut turns to face the view (`ControlInput.evaFaceView`): A/D sidestep, mouse/arrow keys turn the astronaut. Hint: "Astronaut faces where you look". Other modes unchanged.
- **Pad flame pit — covered, not dug:** the hole and open trench are now spanned by a walkway grating flush with the deck (bars 0.4 m apart on cross beams, in the existing site batch: no extra draw, ~70 boxes), instead of making collision follow the pit. Rockets stand 5 cm above the deck by placement (`bottomOffset`), so nothing about launch changes; rovers and landers set down on the pad keep a floor; an astronaut cannot fall 11 m onto the deflector and be stuck in a trench with walls and no exit. The deflector, trench and deluge steam stay visible through the bars. The exit spot still avoids the grated pit (it is right under the engines).
- **Astronaut vs hull:** after each physics step, every astronaut near a simulated or clamped vessel is tested with three spheres (r 0.35 m: shins, waist, helmet) against each part's collision shape (box, or cylinder/cone — the same shapes as aero and pad placement), pushed out the shortest way, and its velocity into the hull (relative to the vessel) removed. On the ground the push is horizontal only (stopped by a hull, never lifted onto it or squeezed under one); in flight/space it is full 3D. The vessel is not pushed (100 kg against tonnes; no reaction torque). Deployed legs/wheels use their stowed shapes. Cost (Node, Zen-class core): 0.5–1.7 µs per astronaut-step beside a 16–28-part vessel, ~0.03 µs elsewhere (bounding-box reject); vectors pass through a Float64Array by offset because doubles passed to a non-inlined call (and `Math.hypot`) are boxed by V8 — the remainder is a few bytes per step, against ~150 B for `stepEva` itself. Multiplayer clients do not predict it (the room corrects).
- **Firefox EVA QA (drv-ff/eva-ff.mjs):** pad, Moon and orbit phases pass in Firefox. A background-launched Firefox never gets OS focus on Windows, so the flight input (correctly) drops held keys — the driver emulates `document.hasFocus()`, as Chrome over CDP does. The old orbit script thrust toward the ship first and relied on flying through it; it now backs away first. Pad frame time with the marker on vs off, and branch vs main, is the same within run-to-run noise.

## Context recovery follow-ups (2026-10-09, op/ctx2)

- **Load-dialog craft previews:** use a cancellable request on the same idle queue as part thumbnails. A lost context suspends the request until restoration without holding up unrelated idle jobs; reject a loss during draw/readback before publishing or caching the PNG. Pending craft requests keep the shared renderer alive across its four-second idle timeout; closing the dialog removes its retry subscription. No per-frame work or additional renderer. Framing/lighting and the bounded content cache are unchanged.
- **Planet switch-height audit:** the hub *does* run adaptive resolution (correcting the earlier moonctx note). It now passes `lodSwitchViewportHeight` just like flight, while chunk refinement still follows the adaptive height. The ordinary hub camera is inside Earth's unconditional near band (<1.1 radii), so it cannot reproduce the lunar-orbit switch at its usual location; the photo camera is capped at 2 km and safe too. The contract is now consistent even for distant dev cameras. Map planets and encyclopedia/menu portraits explicitly use `farOnly` (no quadtree/switch); map height is CSS viewport height and its pipeline uses map resolution, and planet portraits never update adaptive quality. Crew portraits are Canvas2D, not planet/WebGL renderers. No changes needed for those paths.
- **Regression evidence:** the thumbnail scheduling suite covers suspended craft requests, draw/readback loss, restoration, independent idle work and cancellation. Removing only the lost-context guards makes all four new cases fail, including acceptance of a blank PNG; restoring them passes.

- **Chrome verification:** hub surfaces are pixel-identical after two restores; pad RGB difference 0.019/255. Part thumbnails recover 24/24 and reload entirely from IndexedDB; craft previews recover 27/27 after 6.5 seconds lost, with no blank images. Sea wrap difference 0.055/255 versus 0.054 for a normal frame. Controlled Moon/Earth motion and Mars/Mercury 8 km/200 m views show no regolith grid/swim. Mercury's small crater cutoffs survive a same-scene pre-tiling shader swap; kept as a separate terrain-generator/LOD follow-up rather than changing shared physical terrain. Details and limits: `docs/performance/ctx2.md`.

## Crater cut-offs, pad grating vs exhaust, deployed gear on EVA (2026-10-09, op/leftovers)
- **Cause of the cut-off crater rims (Mercury, also Moon/Mars):** the crater generator, not LOD seams or the detail shader. Each crater centre is hashed inside a 3D cell and then projected onto the unit sphere, which moves it radially by up to half a cell; a third of all craters end up outside their host cell. The search visited only cells adjacent to the query point (reach 1.45 radii), so wherever a crater's host was further away its contribution vanished along a cell plane: straight cliffs across big crater walls, rims and ejecta ending in a straight edge. About 0.3–0.6 % of surface points were wrong (vs a brute-force ±2-cell reference).
- **Fix (`CraterField.height`):** search the swept window that can hold a host (lateral reach 1.6 radii, which also stops the old ejecta clipping, plus 0.5·|x_i| per axis for the projection shift), with pre-sqrt rejects (radial slab, shell, lateral dot test). That alone cost +60 % per Mercury vertex, so each octave now keeps the craters of its last cell window: the first query in a new window tests cells directly; a second *different* point in the same window lists the window once and later queries reuse it; an identical repeat (colour after height) reuses the point's own list. Results are bit-identical to the reference in any query order (tests). Terrain changes only where craters had been cut. Existing saves and landmarks are unaffected except at those spots.
- **Cost (Node, `buildChunk` res 32 / `bakeEquirect` 512, ms):** Mercury L2 8.0→7.2, L6 6.9→5.5, L10 6.0→3.8, L14 5.8→3.0, L17 5.6→2.9, bake 845→775. Moon L2 5.4→6.4, L6 4.7→4.7, L10 3.9→3.0, L14 3.6→2.2, L17 3.6→2.1, bake 545→645. Mars L2 6.7→7.7, L6 5.5→5.7, L10 5.1→4.2, L14 4.6→2.8, L17 4.4→2.6, bake 665→800. Near-ground chunks (what streams during a landing) are 20–50 % cheaper; Moon/Mars coarse chunks and far-sphere bakes, where most octaves are finer than the sample spacing and miss the cache, cost +15–20 % worker time (Medium 1024 bake: ≈+0.4 s once per body). None of this is main-thread frame time. Rejected: dropping craters whose projected centre leaves the host cell (33 % of all craters, a visible change everywhere); a sheared column enumeration and a lateral cell cull (no measurable gain; ~11 hashed cells per octave is near the minimum for a correct search).
- **Pad grating vs exhaust: no change needed.** CDP Chrome, Meridian ignition → liftoff from side, along-trench and overhead views, against a build from before the grating (`41c9eeb5^`). The engine glow and exhaust core show between the bars (the bars catch the engine light), the deluge steam and trench billows are unchanged, the liftoff plume is identical, and there is no z-fighting at the hole edges or moiré from the tower camera. The exhaust particles were already faded at the deck plane (the flat collision ground) before the grating, so it hides nothing new.
- **Astronaut vs deployed legs and wheels:** a deployed landing leg adds a strut capsule (hinge → foot, radius 0.3 × pad) and a foot-pad sphere; a fully lowered wheel adds a strut (mount plane → hub) and a tyre-radius sphere. Gear still swinging (deploy < 1) keeps the stowed shape, as for ground contact. `LandingLegModule` gains optional `strutTop`/`footRadius`, filled from `landingLegLayout` via `landingLegModule()`. Cost (Node): Selene with 4 legs down, astronaut beside a leg, 0.93 → 1.50 µs per astronaut-step; Meridian (no legs) 0.70 → 0.86 µs. Still allocation-free.
- **Evidence:** `C:\wsp-tools\shots\leftovers\` — `site-*` (same body-fixed point, sun ~35°, main vs branch at 8 km / 2 km / 200 m; `cmp-site-mercury-30-*` shows the straight cliff on main), `map-*` (Node top-down albedo + hillshade, before/after/diff), `pad-*`/`padz-*` (pre-grating vs current). Driver `scripts/bench/leftovers-check.mjs`.

## Invisible vessel on the second launch (2026-10-12, op/invisship)
- **Cause:** the vessel node-transform texture (`rigidNodes.ts`) tracked "already on the GPU" in one module flag, but GPU textures are per renderer and every flight creates a new renderer. Once the first flight's renderer had uploaded it, the next flight's vessel queued per-row update ranges before the new renderer had uploaded anything, and three applies pending ranges to a texture's first upload (`texStorage2D` + range `texSubImage2D` only). Slot 0 (the identity used by every rigid and unbatched hull vertex) stayed zero, so those triangles collapsed to a point. Parts under moving nodes (engine gimbals, deployable arrays) had their own slots in the uploaded ranges, and plumes/FX don't use node programs: they stayed visible, as reported. Any flight → editor/hub → flight did it; orbit, reentry and landing were incidental.
- **Fix:** a renderer's first node-program compile (`patchNodeVertex`, already tracked per renderer for context-restore subscriptions) now runs the same full-upload reset as a context restore: clear pending ranges, stop queueing ranges until the next upload, mark for update. Compiles always precede that renderer's first draw, both for prewarm (`compileInSlices`) and lazy compiles. Cost: one full 393 KB upload per new renderer; nothing per frame.
- **Evidence:** regression test in `tests/vessel-deploy-batch.test.ts` (fails on main). CDP Chrome and Firefox, Meridian on the pad, flight → editor → flight: on main the second launch shows only small bits of the vessel; with the fix it matches the first launch. Screenshots `C:\wsp-tools\shots\invisship\` (`before-*`, `after-*`, `ff-before-*`, `ff-after-*`), drivers `C:\wsp-tools\drv\invisship.mjs`, `C:\wsp-tools\drv-ff\invisship-ff.mjs`.
- **Remaining gap (not hit by any current flow):** two live renderers that both draw node programs, where the second compiles, the first uploads and queues new ranges, and only then the second draws. Only VesselView queues ranges, and only the flight renderer draws vessels, so this does not arise today.

## Engine interstage skirts (2026-10-12, op/shroud)
- **Owner report:** an upper-stage bell hung bare between stages and sat on the next stage's taper ("there would be a casing around an engine that tapers in to make it look like one smooth solid rocket"). This is stock Selene on main: Zephyr → Snap Ring 1 → Taper 1-2 → 2.5 m booster.
- **Automatic, no new part:** a bell engine (`mesh: 'engine'`) with a part stacked on its bottom node gets a skirt. It is a frustum from the radius of the part above (never narrower than the mount) to the radius of the part below (never narrower than the nozzle envelope), with a smoothstep profile so it meets both stages tangentially. `sim/vessel/shroud.ts` `engineShrouds()` is pure topology, shared by the editor, flight `VesselView` and craft thumbnails. A per-engine editor toggle "Interstage skirt" (`PartTweaks.shroud`, editor-only, default on) is an additive craft/save/protocol extension like the other tweaks. Rejected: a separate interstage part. Players would have to know to add it, and stock crafts would need rebuilding. Existing tapers already cover size changes.
- **Covering a narrow decoupler and taper:** when a chain of at most three decouplers/separators/adapters below the engine contains an adapter, the skirt runs down to the last adapter's far end (`EngineShroud.length`). Small engine → small decoupler → taper → wide stage is then one cylinder instead of an hourglass. Plain decoupler chains end at the engine's bottom node, so the hazard ring stays visible as the staging cue.
- **Who keeps it:** neither stage. The skirt holds while the first decoupler it covers or sits on is unfired. When that decoupler fires, the skirt splits into fairing-style panels: two, or three at ≥ 1.8 m radius. The existing `FairingPanels` effect (render-only) peels them about the lower edge, and the upper stage flies on with its nozzle exposed. As before this change, the decoupler ring stays under the upper bell, and a taper stays with the lower stage. The skirt stays in the engine mesh and is hidden, not rebuilt, so heat, soot and plume state carry over. A skirt with no decoupler (e.g. engine → taper → decoupler) is permanent structure of that stage.
- **Simulation unchanged:** the skirt counts toward the engine's catalogue dry mass (thrust structure). Drag is unchanged because `computeExposedAreas` already treats stacked axial faces as covered, and the engine's side area is already its shape cylinder. Mass, drag, heating and staging stay deterministic and identical, so no stock flight/balance test moved.
- **Cost:** the skirt is part of the engine's rigid (batched) mesh and uses only materials a stacked rocket already draws: tank skin (`whitePanel`), `aluminium` flanges, `gunmetal` seam rails and the decal atlas. The interior is the same lathe wound inwards in `darkMetal` rather than a back-side material. CDP Chrome (RTX 3060 Ti, High), main vs branch: Firstlight pad 99 → 99 draws, after staging 88 → 88; Selene pad 104 → 104; shader programs 90/91 unchanged. Geometry: +2.8 k triangles per tapered skirt for 0.625–1.25 m engines, +4–5 k for 2.5–3.75 m engines. Skirts are rebuilt only on topology change, never per frame.
- **Evidence:** `C:\wsp-tools\shots\shroud\` holds `{before,after}-editor-*` (Firstlight, Selene, Zephyr, Wisp→Snap Ring 0→Taper 0-1), `{before,after}-pad-*` and `after-stage-*` (staging moment with panels). Driver: `C:\wsp-tools\drv\shroud.mjs`.

## UI/UX audit and UX-1 navigation foundation (2026-10-12, op/uiaudit)
- **Audit:** `docs/audits/2026-10-12-ui-ux-audit.md` (every screen walked in CDP Chrome; shots in `~/.t3/projects/wsp-traces/uiaudit/`). It splits the redesign into UX-1…UX-10 with exclusive file ownership so they can run in parallel after UX-1 merges.
- **One Escape stack (`src/ui/nav/escape.ts`).** A single window capture listener runs only the top entry (layers screen < panel < modal < capture, then most recent). An empty stack lets Esc fall through untouched, so the flight pause menu and editor "drop held part" keep their own handling; flight and editor were not rewired. Layers exist because React runs child effects before parent effects, so plain push order is wrong when a panel and its screen mount together. The first Esc in a text field only blurs it. Settings, Modal and map context menus now use the stack instead of their own capture listeners (two capture listeners on window run in registration order, which made "who wins" accidental).
- **Facility switcher instead of breadcrumbs.** The hub is only one level deep, so a breadcrumb would say only "Space Center ›". `SceneHeader` gives a back control (also Esc) plus direct links to the other facilities, so Research → Missions takes 1 click instead of 2 plus a hub reload. Facility names come from `src/ui/nav/scenes.ts`.
- **Keyboard:** geometric arrow-key focus (`arrowNav`) for menu grids rather than a roving tabindex: it follows the actual layout, including irregular ones like the main menu, and needs no per-screen index bookkeeping. Hub number keys 1–6 match the tiles' order and are ignored while a dialog, Settings, photo mode or a text field is active. Opening a panel focuses its primary action (New Game → Start, so Enter starts).
- **Not changed (left for packages):** flight exit still opens the Flight Log (UX-3/UX-7); the flight pause menu, app windows and F3 results still use the flight controller's Esc chain (UX-7); `window.prompt`/`confirm` remain in the editor and flight pause (UX-6/UX-7). `ConfirmModal`/`PromptModal` are ready for them, and the hub "Save as…" already uses `PromptModal`.
- **Cost:** nothing per frame. One keydown listener (O(stack) on Esc only), arrow navigation reads layout only on an arrow key press, and hub keys use one listener.

## Stowed arrays and antennas, air-load tearing, extend above atmosphere (2026-10-12, op/panels)

Supersedes the "retractable solar arrays/antennas default extended" sentence of the part interaction layer entry.
- **Default stowed.** Tracking arrays and antennas launch retracted unless the editor's "… extended at launch" is on. A craft
  file or pad save with no `extended` tweak takes the new default. Flight saves from before this change (no
  `panelDeploy` on the part) keep hardware extended as it was flying; `persistence.ts` migrates them on load.
- **Extend above atmosphere** (`autoDeploy` tweak, editor and flight, **on by default**): new players are not punished,
  and the tearing only bites when someone extends by hand. It acts on transitions with hysteresis: extend when
  q < 10 Pa and static pressure < 100 Pa (≈ 40 km on a standard-scale ascent); stow when q > 100 Pa or pressure > 1 kPa.
  A manual extend or retract holds until the air next crosses a threshold. The first evaluation only ever extends, so
  a craft spawned in vacuum opens up and hardware the player set out at launch is not stowed behind their back.
- **Tearing.** Each part has a `maxQ` on its solar/antenna module: Sunfold 3 kPa, Sunwing 2 kPa, Sundial/Solstice
  1.2/1.0 kPa, Thread aerial 6 kPa, Lattice relay 3 kPa, Arcwatch 2 kPa, Horizon 1.2 kPa (3 kPa default for anything
  without one). A stock ascent peaks near 10 kPa, so extended arrays go in the first ~20 s (Meridian: ~600 m, 3.1 kPa);
  slow drifting near the ground (40 m/s ≈ 1 kPa) does not. While moving, the rating halves. An extended part also tears
  when its hottest skin face reaches 80 % of its temperature limit. Stowed and fairing-enclosed hardware is immune.
  A tear goes through `breakJoints` (the part leaves as debris); the `structuralFailure` event carries `cause`, so
  FX/audio/flight log treat it as a breakage, and World posts "<part> was ripped off by the airstream" (or "burned
  through and tore away"). A torn part (`panelTorn`) never extends, generates or links again.
- **Deploy motion is simulated** (`panelDeploy`, 2 s travel); the renderer follows it instead of animating on its own.
  Tracking arrays generate only when fully extended, in physics and on rails (rails generation previously ignored the
  extended flag).
- **Stowed antennas keep a near-field command link** (rating 1 m → ≈ 2.8 Mm to a ground station). Without it a probe in
  Science/Career (control needs a connection) could not even stage off the pad. Science transmission and relaying
  still need the antenna extended.
- **Warnings.** `telemetry.deployableLoad` (worst load fraction) drives a HUD caution "PANELS EXPOSED nn% · RETRACT" from
  70 % and a red "PANELS TEARING" from 90 %; on the Meridian the caution leads the tear by ~2.4 s. The editor preflight
  flags hardware extended at launch outside a fairing, and the part palette lists the extended air-load limit.
- **Cost.** `stepDeployables` runs per substep over a topology-cached list of retractable parts; no allocation unless a
  part tears or the automation flips. Measured 60–100 ns per substep (2–4 retractables) against ~100–140 µs per World
  step; the before/after ascent benchmark (`scripts/bench/deployables.ts`) is within run-to-run noise.

## UX-8 Map & maneuver planning (2026-10-12, op/ux8)
- **Keyboard node editing (`src/ui/map/nodeKeys.ts`, used by `FlightMap`).** In map view, with at least one node: ↑/↓ prograde ±, →/← normal ±, Alt(Option)+↑/↓ radial out/in, Shift ×10, the node editor's Fine tune ÷10 (base step 1 m/s; held keys repeat). Alt+→/← steps to the next/previous node in time order and opens its editor. Delete now removes the selected node even when its editor is closed. The keys edit the open editor's node, else the gizmo's node, else the next burn. Why arrows: in map view they only orbit the hidden flight camera, so they collide with nothing the player can see. The listener runs in the capture phase and consumes these keys, so the flight camera no longer drifts while you edit. Letters are all taken by flight controls that still work in map view (steering, RCS). PageUp/PageDown and numpad do not exist on a MacBook keyboard. Ctrl/Cmd+arrows belong to the OS (macOS switches desktops). The keys are fixed, not added to `bindings.ts`, because a new "map" binding context would touch Settings (UX-10) and the conflict checker. That can follow if the owner wants them rebindable. Alt+← does not navigate back: the keydown is cancelled, verified in CDP Chrome. Firefox was not checked.
- **Esc stack:** the node editor and the map info card register as `panel`, and the transfer-window chart as `modal`. A Δv field being edited registers as `capture`, so Esc reverts the field, then a second Esc closes the editor, then a third pauses. Before, the node editor had its own window capture listener, and Esc in a field was handled ad hoc. The planner panel itself is **not** on the stack: it is a persistent map column rather than a window, so Esc with only the planner open still pauses.
- **Planner visible by default when a node exists.** It opens on mount if nodes exist, and whenever the node count goes 0 → >0 (a new plan from a click, the context menu or keys). A collapse the player makes is stored as '0' and holds until the next new plan. Lessons still force it open.
- **Slimmer map readout:** focus path + Frame + `?` on one row, then period/e, landing toggle and status. The permanent gesture paragraph and the landing caveat moved into the `?` popover and a tooltip (~210 → ~130 px tall at 1600×900). The `?` popover lists the gestures and every node key and closes on Esc.
- **Naming:** the planner selects are "Plan transfer to…" (lists departures; matches the transfer lesson text) and "Transfer window chart…" (Δv map). They were "Transfer windows to…" and "Explore transfer windows…", which read as the same thing. Map context actions now read "Focus" and "Fly", the same labels as Fleet Tracking's vessel buttons (was "Focus view"/"Switch to vessel"). `mapContextActions` gained `info: false` for callers with their own info panel. Tracking (UX-5) can drop its `switch → 'Fly'` relabel and pass `info: false`; it was not edited here.
- **Cost:** nothing new per frame. One extra keydown listener (early return outside map view). Nudges do what the editor's +/− buttons already did (`world.nodes = [...]`). Readouts keep their existing 4–8 Hz timers.
- **Evidence:** CDP Chrome, `C:\wsp-tools\shots\ux8\{before,after}-*.png`, driver `C:\wsp-tools\drv\ux8-map.mjs` (orbit scenario). On main the arrows leave the node at 0/0/0 and the first Esc pauses. On the branch, 5×↑ + Shift↑ + 2×→ + 3×Alt↑ gives prograde 15 / normal 2 / radial 3. Alt+→ opens node 2 then wraps to node 1 with the URL unchanged. Esc goes field → editor → pause, the chart closes on Esc without pausing, and there are no console errors. Tests: `tests/map-node-keys.test.ts`, plus label/`info` cases in `tests/map-maneuver.test.ts`.

## UX-2 front door & saves, UX-10 settings (2026-10-12, op/ux2)
- **One-click Continue.** With any save, the main menu's first (wide, primary) button is Continue: it resumes the newest save across all programs (into the flight if it was made in flight) and says what it will resume ("Career program · In flight · Meridian I · Moon · 12 min ago"). It has focus when the menu opens, so Enter continues. With no saves it is not shown and New Game takes its place; "Load…" stays, since it is also where saves are imported. Rejected: a disabled Continue (a dead control on every first launch).
- **Load lists programs, not slots.** One card per program, newest first: a picture of the save's active vessel (or the editor draft at the Space Center), "Career program · started 3 Oct" instead of `career-1791833768019`, mode badge, scale, in-game date, vessel count, and the newest save's name, place and age. Resume loads the newest; "All saves (n)" expands the rest (Load/Export/Delete each). Deletes, including a whole program, now go through `ConfirmModal`. The thumbnail reuses the editor's idle craft-preview queue (one shared offscreen renderer, cancellable, context-loss safe) and is imported lazily, so three.js loads only when Load opens. Program names are derived, not stored: no save-format change. Imported programs whose id is not `<mode>-<ms>` show as "<Mode> program".
- **Import is a drop zone** (drop a `.wsp-save.json` on the Load panel, or click it to browse) with a success line, replacing the bare native file input.
- **New Game is a form.** Enter anywhere (including on a scale choice) starts with the current choices; mode uses the shared `Segmented` control; inline styles moved to `menu.css` tokens. Menu "Scenarios · Missions" is now **Challenges** (UX-4b owns the page title). The 2D menu backdrop stops its animation loop once the live planet is shown, draws once per resize under reduced motion, and no longer builds a colour string per star per frame.
- **Cost of reading saves on the menu:** Continue needs the newest slot, so the menu parses the save index when it opens (and after Load closes); never per frame. Chrome, 4.5 MB index (67 programs): `JSON.parse` 13.5 ms; spaceCenter → menu to first frame 30–36 ms in total.
- **Settings search** filters every tab at once (label, hint, section name; all words must match), with section headings; explanatory notes are hidden in results; Advanced graphics opens itself when it has matches. Search has focus when Settings opens; the first Esc clears a search, the next closes Settings. Rows are filtered by a React context (`settingsModel.ts`), not DOM text scanning.
- **Per-tab reset** ("Reset audio…" etc., bottom left, with a confirmation). Graphics reset re-runs first-launch GPU detection (Low for weak GPUs, else Medium, adaptive resolution on, no frame cap, overlays off); Controls also restores all key bindings; Gameplay keeps the per-save options (precise gravity, Lagrange points). `defaultSettings()` is now exported from `store.ts` (minimal edit outside the package).
- **Binding conflicts inline.** A control that shares a key with another in the same context is marked on its row ("Same key as Stage, Eva Jump") with a count at the top, instead of a collapsed list. Shares already present in the default layout are not flagged. A changed binding has a one-click "Reset" on its row; keys show as labels (Shift, Ctrl, W) rather than codes. After rebinding, focus stays on the binding instead of jumping to the dialog.
- **Layout:** Advanced graphics is collapsed by default ("· customised" on its summary when changed); Done is at the bottom as well as the top; the dialog has a fixed height so tabs and search never move under the pointer. Gameplay's duplicate "Show FPS" row was removed (it is in Graphics; search finds it). Reduce motion already disabled every CSS animation/transition (`[data-reduce-motion]` and the OS media query); its label now says so and notes when the OS setting already applies.
- **Multiplayer setup** remembers the last host URL and display name.

## UX-4 facility and library screens (2026-10-12, op/ux4)
- **One header for library screens.** `src/ui/nav/MenuScreenHeader.tsx` (new, append-only) reuses the `SceneHeader` classes: back control top-left with the destination's name ("Main menu", or for Spacepedia the screen it was opened from) and Esc, kicker/title/subtitle, right-hand aside for progress. Training, Challenges and Spacepedia now leave from the same spot as the facilities; the old bottom-left/inside-the-card/top-right back buttons are gone.
- **Selection follows focus on cheap screens, not on Spacepedia.** In the Research graph and the Challenges list, arrow keys move focus and the dossier/briefing follows; Enter acts on the focused item (research / fly). Click still only selects, so a mouse can never research or launch by accident. Spacepedia keeps click/Enter-to-open, because every article mounts a 3D preview with its own render pipeline and arrow-key auto-repeat would build and drop several per second.
- **Training progress** is derived from the existing completion store: the first uncompleted lesson in course order is "Recommended next" and receives focus, so Enter from the Training screen starts the next lesson. Minutes are estimates kept next to the screen (`tutorial/trainingProgress.ts`), not lesson data.
- **"Scenarios" screen is titled "Challenges"** (audit naming: "Missions" collided with Mission Control). The main-menu label belongs to UX-2.
- **Missions defaults to "Open"** (active + offered, active first). Declined offers are stored as `failed` without a deadline; the UI calls them "declined · no penalty" instead of "failed" and files them under "Declined / failed". Abandoning an active commission (which costs credits and reputation) asks via `ConfirmModal`; declining an offer does not, since it is free.
- **Flight Log knows it was reached from flight** through `src/ui/nav/sceneHistory.ts` (one store subscription comparing the scene on each `game.set`; imported once from `App.tsx`). Arriving from flight shows a banner with the flight name, the recovery summary (`game.notice`, consumed here so the hub does not repeat it) and focus on "Continue to Space Center": the old detour is now one Enter. When UX-7/UX-3 send flight exits to the hub, the banner simply stops appearing.
- **Part quick look instead of leaving the scene.** Leaving the editor for Spacepedia would drop undo history, and leaving flight is not possible, so the shared inspector (`src/ui/inspector/Inspector.tsx`, `InspectorContent.partId`) shows a book button that opens `PediaQuickLook`, a dialog with the part's article and specifications without the 3D turntable (no extra renderer). Focus starts inside a `data-settings-modal` container, so flight/editor key bindings ignore keys while it is open (verified: Z does not change throttle). Full deep links (`openPedia(from, { kind, id })`) are used where leaving is free: Research Lab part names.
- **Cost:** none per frame. The scene-history listener does one comparison per store `set`; the Spacepedia "/" listener exists only while that screen is mounted; all other handlers are on interaction.
- **Evidence:** CDP Chrome, `C:\wsp-tools\shots\ux4\` (`before-*` from the audit, `after-*`), driver `C:\wsp-tools\drv\ux4.mjs`: Training focus lands on the recommended lesson, Esc → menu; Challenges ↓↓ switches the briefing, Esc → menu; Spacepedia `/` focuses search, Enter opens the first match, ↓ moves in results; Research opens focused on the next node, Enter with 25 science researched it (25 → 15); part link → Spacepedia with "← Research Lab", Esc returns; Missions Abandon… → confirm, Esc cancels; Flight Log empty state is single; after flight → Flight Log, focus on "Continue to Space Center", Enter → hub; flight part quick look opens, Esc closes it without pausing. No console errors.

## 2026-10-12 — UX-6 editor shell (op/ux6)
- **Toolbar groups get small captions** (File · Edit · Tools · Symmetry · Overlays · Mode) above the icon groups instead of text buttons: the bar stays one row and no wider, but the groups can be read. The exit is now a labelled "← Space Center" button at the far left, where every facility's back control sits (it used to be an unlabelled icon after Launch). Esc is still *not* an exit in the editor: it cancels a held part, closes inspectors and leaves action groups. Mapping it to "leave" would throw players out while they drop parts.
- **One shared, imperatively positioned tooltip** for the bar (`data-tip` + live key binding from `bindingLabel`, ⌘ on macOS) replaces native `title`s. It shows after 350 ms on hover, at once on keyboard focus, and never on mouse-click focus. It costs no React state and nothing per frame. The tooltip and the Share/More menus are positioned against the bar, not inside the clipping tool row, so they are never cut off.
- **Sharing moved into the File group** as a "Share ▾" menu (Copy share code · Export file · Import…). The share code shows in a `Modal` instead of a floating inline-styled panel. Below 1500 px the File and Overlays groups fold into the existing More menu, as before.
- **Stats readouts wrap instead of clipping.** Order is Δv, Mass, Parts, Height. Readouts that don't fit wrap onto a hidden second line, so a whole readout disappears instead of being cut in half. Δv is the last to go.
- **Unsaved indicator (`SessionView.dirty`, small edit to `src/editor/session.ts`).** The baseline is the craft and name as last loaded or saved. The deep compare runs only when the craft object or name changes; hover and UI touches reuse the cached result. Undoing back to the baseline counts as clean, and empty crafts are never dirty. A craft carried in from the hub or a flight counts as clean only when the library holds an identical entry (checked once on mount). New craft, library Load (except Merge) and Import ask for confirmation only when dirty. Before, New always used `window.confirm` and Load/Import never asked.
- **Craft library uses the shared `Modal`**, which brings focus trap, focus restore and Esc. Saved vehicles are listed first; search matches all words across stock and saved craft; sort is recent/name/part count. Stock craft for other scales are hidden behind "Show other scales (N)", and a badge appears only for a craft that doesn't match the current scale (the old "Standard scale · current" badge on every card is gone). Rename uses `PromptModal`. Folder and Tags use a local `FieldModal`, because `PromptModal` cannot submit an empty value (unfiling or clearing tags). Delete now asks for confirmation (before, it deleted on one click).
- **`/` focuses the part search** (not while typing or with a dialog open). In the search box, Esc clears the text first, then leaves the field.

## UX-7 flight shell: pause menu, app windows, results, exit to hub (2026-10-12, op/ux7)
- **Pause menu (`flight/hud/PauseMenu.tsx`).** Header shows vessel + situation; Resume first (focused, Enter resumes);
  then groups Flight (revert to launch / revert to editor / recover) · Program (quicksave / save as / quickload) ·
  Options (photo / controls / settings) and "← Space Center" last. Arrow keys move between buttons. Reverts ask with
  `ConfirmModal` except after the vessel is lost (nothing left to lose); "Save as…" uses `PromptModal`. Lessons and
  challenges show one "Restart lesson/challenge" (previously both "Restart lesson" and "Revert to launch"), no recover,
  no revert to editor and no saves. Group contents are a pure function (`pauseMenuGroups`, tested).
- **Esc is the shared stack in flight too.** Pause menu, Help, F3 results and the post-loss report register as
  `modal`; part-detail panels as `panel`. A handled Esc never reaches the controller, which fixes F3 + Esc
  closing results *and* pausing. The controller's `onExit` now only runs when the stack is empty (Esc → pause) or for
  the gamepad menu button. Esc now also opens the menu after the vessel is lost (it used to do nothing).
- **App windows and Esc: engaged/disengaged rule, not "always close first".** Many players keep apps open while
  flying; making Esc close those first would cost an emergency pause one press per window. So Esc closes app windows
  (most recently opened first, with an `Esc` hint on that window) only while the pilot is working with them: after a
  click in the toolbar or a window, or the flight-data shortcut. A click in the scene or any flight key hands Esc back
  to the pause menu (`appEscapeEngaged`, tested). Listeners are input events; the HUD re-renders only when the state flips.
- **App column layout is CSS only.** Docked windows shrink to share the column between the toolbar and the crew/MAP
  dock (body scrolls, min 110 px) before the column itself scrolls; long readouts give up height first
  (`HudApp.shrink`: flight data 8, science/target 3). Five windows fit at 1600×900 without reaching MAP/AUTO.
- **Toolbar:** instant hover/focus labels (`data-tip`, CSS) instead of the delayed native title; Mission alarms and the
  Engineering strip had the Flight data glyph (three identical icons), now an alarm clock and a Δ glyph.
- **First-flight card** hides during EVA and in map view (it is about launching).
- **Leaving flight lands on the hub.** `exitTo('spaceCenter')` sets `scene: 'spaceCenter'` and a hub notice from
  `flight/exit.ts` (`flightExitNotice`): "<vessel>: flight report in the Flight Log (max altitude …)", appended to a
  recovery summary. Seam for UX-3: the report id is `World.latestReportId`, saved in `game.resumeWorld` (the Flight Log
  already opens it); a debrief card can read it from there and replace the notice (drop the `notice` line in `exitTo`).
- **Cost (CDP Chrome, F8 `hud` section, Meridian, Resources + Flight data docked, 12 s windows, two runs each):** pad
  0.025–0.028 ms/frame before → 0.030 after (second run; first run 0.041 is warm-up), orbit 0.025–0.026 → 0.024.
  Within run-to-run noise; nothing new runs per frame.

## UX-9 docking & stations (2026-10-12, op/ux9)
Owner: getting around a docked complex felt clunky ("navigating the space stations").
- **Station & modules app** (new HUD app, `StationPanel.tsx`): the active vessel split into its docked modules
  (`sim/vessel/station.ts` `stationModules`: cut at every port-to-port joint; names are what undocking would restore,
  root module = vessel name). Per module: crew with one-click moves (inline "→ module" for ≤ 2 destinations, else one
  dropdown), EVA from that module's hatch, control points, ports (free/partner, named Undock), supplies; plus every
  vessel within 5 km with Target / Fly. Hovering a module, port or destination rings it in 3D. Computed from the World
  on telemetry ticks only while the window is open.
- **Crew transfer** (`{ kind: 'crew' }` command) moves an astronaut to any free seat in the same rigid vessel. No
  hatch/connectivity rule: a docked complex is one pressurised vessel here (simpler than KSP; revisit if we model
  unpressurised parts). Mass properties update (COM shifts a few cm).
- **Control from here** (`{ kind: 'control' }`) rebases the vessel's body frame onto the part's control frame (pods,
  probe cores; ports look out of the docking face; cabins without flight control are excluded). Every part pose is
  rotated by C⁻¹ and the orientation by C, so nothing moves physically, and pilot input, SAS, RCS translation, the navball
  and camera follow without any per-step cost. `VesselState.controlUid` records the choice (saved; MP topology key
  includes it so replicas resync). The World drops render interpolation for that step. Known limits: RCS per-axis masks
  are in body axes and therefore reinterpret after a rebase; an undocked half keeps the rotated frame (its control part
  shows "as built" if the part left).
- **Docking port picker**: Target port (Auto / numbered with diameter) and Your port (Auto / numbered) in the Target app;
  size mismatches struck through; hover rings the port in 3D; "Control from this port" next to it. The controller keeps
  `ownPortUid` (reset on vessel switch); the docking pair prefers it.
- **Docking readout beside the navball** (was top-left), with the port pair named; the chosen ports carry permanent
  "Your port"/"Target port" rings while docking mode is on. `PortHighlight` is DOM rings, allocation-free projection
  (`controller.partScreenInto`), styles written only on ≥ 0.5 px moves, and no frame loop when nothing is marked.
- **Vessel switching** without blind `[ ]`: "Fly" in the Target list (vessels < 5 km) and the station app's Nearby list.
- **EVA board prompt**: a hatch marker on screen but under the top bar is parked below it with an up arrow; the inset
  grew to 108 px (altimeter + lamps).
- `?scenario=station` (dev): a three-module outpost (`flight/stationFixture.ts`, original names) with the launched craft
  60 m away; the same fixture backs `tests/station.test.ts`. `Builder` in `stockCrafts.ts` is exported for it.
- **Cost** (CDP Chrome, profiling build, rendezvous in docking mode, React render per 10 s): main 43.5 / 43.6 ms,
  branch 47.0 / 43.7 ms (0.30 ms/commit both, noise). Station app open on the outpost: 74 ms / 10 s (0.50 ms/commit),
  only while open.

## UX-5 Fleet Tracking & vessel switching (2026-10-12, op/ux5)
- **Header:** one compact bar. It has the same "← Space Center (Esc)" control and facility switcher as `SceneHeader` (same `scene-back`/`scene-switcher` classes and the `facilities(mode)` source), plus the clock and warp. `SceneHeader` itself was not used: its large title block and bottom rule are made for document pages and would cover about 130 px of the 3D view. The switcher goes straight to any facility through `leaveTracking`, which now accepts editor/research/missions; it stops warp and autosaves first. Spacepedia joined the switcher row. The Signal links and Lagrange toggles moved to a small "Map overlays" panel on the right.
- **Vessel kinds are derived from parts, not stored** (`ui/tracking/fleet.ts` `classifyParts`). The rules: EVA → astronaut; no controllable command module → debris; ≥2 docking ports → station (base if landed); an intake, or wheels with ≥2 lifting surfaces → plane; ≥2 wheels → rover; landing legs → lander; seats → crewed ship; otherwise probe. Planted flags are listed as a kind of their own (Focus only). A docked complex becomes a station on its own, and there is no save-format change. The trade-off is that the player cannot override the kind (KSP lets you); that would need a new `VesselState` field. Kinds are cached per vessel state until the part count or the landed flag changes.
- **List:** search (name, body, kind, situation; every word must match; `/` focuses it), kind chips with counts (debris hidden by default, the chip shows how many), group by Body (solar-system tree order) / Type / None, sort by Next event / Name / Launch order. View choices persist in `localStorage` `wsp.tracking.v1` (per browser, not per save). "Next event" is the earliest of: the active vessel's nodes, the vessel's alarms (automatic node alarms are shown at the burn time as "Maneuver", not the 30 s-early ring time), and its rails event (SOI change, atmosphere entry, impact). Vessels with nothing scheduled sort last, by name.
- **Selection vs focus:** clicking a row selects it and focuses the view on it. Double-click flies. ↑/↓/Home/End/PgUp/PgDn move only the selection, F focuses the view, Enter flies, F2 renames, Delete asks to terminate. Focusing a vessel from the 3D view selects its row. Actions (Focus · Fly · Rename · Recover · Terminate) show on the selected row only, which keeps rows two to three lines tall. The list takes keyboard focus on entry, so ↑↓ Enter work at once. Esc in the search box only blurs it, then leaves.
- **Rename** uses `PromptModal`, collapses whitespace and caps names at 60 characters. It changes `state.name`, which is saved with the world on leave. Flight Log records keep the name the vessel launched with (history).
- **Terminate** now uses `ConfirmModal` (Enter confirms, Esc cancels) instead of a hand-built modal. The context menu uses UX-8's `info: false` and drops the old 'Fly' relabel; its subtitle shows the vessel kind.
- **"Fly left the camera far away" (audit shot 49) is not a camera bug.** Re-run on main in CDP Chrome (orbit scenario → node → hub → Tracking → Fly): the camera sits at 26.9 m (`framingDistance` of the 8.4 m bounding radius) at 0, 2 and 6 s, and the vessel is framed normally. In shot 49 the two "streaks" are exactly where the Meridian's solar arrays are: the hull had not drawn yet, because the audit driver took the screenshot 8 s after the click without waiting for `sceneReady`. The real defect in that shot was the "Drag the colored node handles…" hint showing in flight view. That hint is now only offered in map view (`flight/controller/telemetry.ts`, one condition; outside UX-5's files).
- **Cost:** nothing per frame. The list is rebuilt on Tracking's existing 4 Hz UI refresh: one orbit summary per flying vessel (previously two) plus one pass over alarms.

## Planner declutter: less text, more visuals (2026-10-12, op/lesstext)
- **Why:** owner: the transfer planner "can look bloated… I don't wanna read all that text. Especially with the bad line wrapping". Every line is listed with its verdict in `docs/audits/2026-10-12-planner-text.md`.
- **Chips, not sentences.** Times are the two most significant units (`86d 7h`, `22m 37s`, `52.0s`, `src/flight/hud/plannerFormat.ts`). Numbers use tabular mono figures and never wrap; text columns shrink with an ellipsis. The full value (UTC date, all units, the Δv split) is in the tooltip. Node Δv keeps 0.1 m/s; transfer estimates show whole m/s.
- **Visuals** (`PlannerBits.tsx`): a Δv budget bar (remaining stages in firing order, vacuum, against what the nodes need plus a hatched capture estimate; red "short N m/s" when it does not fit), in the planner and the node editor. A plan card with a now → burn → arrival timeline. Stops are evenly spaced because the waits differ by orders of magnitude. One primary **Warp to burn** button.
- **One transfer select.** "Transfer window chart…" is gone. The chart opens from an icon in the departures header (planets only), so charting Mars takes two picks (Transfer → Mars, then chart) instead of one; in exchange the panel loses a full-width control. "Show whole transfer" is an icon button.
- **Departures**: two lines per option (name/★ best · wait · total Δv; departure+capture bar · trip time), down from 4–6 wrapped lines. The bar is scaled to the dearest option.
- **Transfer chart**: real axes (flight-time range, first/last departure date), a legend with its m/s range, a ring on the cheapest cell, an outline on the hovered cell, and a fixed-height hover readout. The hover state is now a cell index, so moving within one cell does not re-render.
- **Node editor**: axis rows show the navball glyph in the handle colour. The key-help line moved to the header tooltip (it is also in the map `?`). Burn is `52.0s start T−30m 26s`.
- **Layout:** the planner has no fixed widths. Label column 74 px, rows are grids, and `container-type: inline-size` adds dates to the departure rows from 360 px. Checked at 262 (the HUD column), 280 and 480 px. Styles live in `src/flight/hud/planner.css`; `hud.css` is untouched.
- **Tutorial text** (`src/tutorial/lessons.ts`) now matches: "choose Circularize → Ap", "pick Moon under Transfer, then a departure". Button aria-labels keep the old names ("Circularize @ Ap", "Node @ Ap").
- **Cost:** update rates unchanged (planner 4 Hz, node editor 8 Hz). The budget reads the cached vacuum stage Δv (`nodeInfo.vacuumStages`), and the node editor reuses the call `nodeSummary` already made. F8 in CDP Chrome, 1600×900, orbit, map + planner, 3×10 s per build. HUD (React): node only, 0.040 → 0.043 ms/frame; with the node editor open, two interleaved A/B pairs, 0.058 → 0.056 ms/frame. CPU avg is within noise (1.44 → 1.43 ms).

## UX-3 Space Center hub (2026-10-12, op/ux3)
- **Post-flight debrief card replaces the exit notice.** `exitTo('spaceCenter')` (and Recover) builds a `FlightDebrief`
  from the report named by `World.latestReportId` (`flight/exit.ts` → `ui/hub/debrief.ts`, pure and tested) and hands it
  to the hub through a one-slot module variable (not the store: it holds a craft and is never persisted). The card shows
  outcome and where the vessel was left, max altitude, furthest reach (other worlds beat Earth, landed > orbit > flyby),
  flight time, science / credits / reputation gained since the flight was set up (after the launch cost; mode-aware),
  recovery value (career), crew aboard at exit, and any queued notice. Buttons: Open Flight Log (focused; the Log already
  opens the latest report), Launch again (only for a flight that launched a craft; same launch rules), Dismiss (Esc).
  The card is shown once: leaving the hub drops it. "Credits earned" excludes the recovery refund so it is not counted
  twice. Kicker wording matches the Flight Log arrival banner ("Back from flight · recovered"); that banner no longer
  appears, because no exit goes to the Flight Log any more (code left in place, UX-4a's file).
- **Every facility has a building.** Integration Hall = assembly building, Launch Pad = pad, Fleet Tracking = tracking
  dish, Flight Log = operations offices, Research Lab = workshop hangar, Mission Control = launch-control blockhouse
  (`ui/hub/facilities.ts`; `LaunchSite` pick boxes, `SiteObjectId` widened). Buildings for facilities closed in the
  current mode still label themselves ("Mission Control · Career programs only") and a click explains instead of
  entering. The pad's ground ring now moves and scales to whichever building is hovered (the assembly building keeps its
  glow); site meshes have frozen matrices, so the ring's matrix is updated by hand.
- **Hover label next to the pointer**, not anchored to the building: no per-frame projection. Picking runs only after a
  pointer move, at most every 50 ms, against six boxes; clicks pick again at the click point. Known trade-off: if the
  pointer rests while the slow camera pendulum drifts (≤ ~15 px/s), the label can be stale until the next move; the
  click itself is always right. Hovering or focusing a tile rings its building (UI → `HubScene.highlight`).
- **Launch Pad tile/pad click opens a quick picker** (lazy chunk): the Integration Hall's vehicle first, then saved
  designs (newest first), then stock craft for this scale; stock that needs research waits behind one "Show N" toggle.
  Rows show parts · mass · vacuum Δv, a lift-off TWR warning, and blockers (no control, research, funds — the editor's
  rules). Enter/click flies; "Edit" opens it in the Integration Hall. Launching something else while the Integration
  Hall holds a draft that is in neither the library nor stock asks first (Save draft and launch / Launch without
  saving / Cancel). Saved craft from the hub: tile → row = 2 clicks (was 5 through the editor). No thumbnails: they
  need the editor's offscreen WebGL renderer, a second context next to the hub scene.
- **Esc on the hub opens a menu** (Resume first and focused, Program: Save as… / Load…, Options: Settings /
  Spacepedia, Leave: Main menu) at the `screen` layer, so the debrief (`panel`) and dialogs close first and photo mode
  keeps its Esc. The bottom row is now Menu (Esc) · Spacepedia · Photo mode · Settings; Save as… and Main menu moved
  into the menu, Load… is new on the hub (the main menu's load panel in a dialog).
- **Hub profiling:** HubScene feeds the shared `frameProfiler` (`window.__perf`, same as flight's F8): render, planets,
  input sections. Cost when off: one boolean check per call.
- **Cost (CDP Chrome, 1600×900, medium, `?scene=spaceCenter&hubCraft=stock-meridian`, 10 s windows, 2 runs × 2
  builds):** `input` (hover picking) idle pointer over the scene 0.022 → 0.002 ms/frame (no ray while the pointer
  rests; before it raycast every frame), sweeping 0.008–0.013 → 0.014 ms/frame (six boxes at ≤ 20 Hz). Frame CPU
  before 2.6–3.2 ms, after 2.7–2.8 ms idle / 2.8 ms sweeping: run-to-run noise, `render` dominates (2.0–2.6 ms).
- **Evidence:** `C:\wsp-tools\shots\ux3\after\` (driver `C:\wsp-tools\drv\ux3-verify.mjs`, perf `ux3-perf.mjs`): hover
  labels found for all six buildings; clicks on dish → tracking, blockhouse → missions, offices → flightlog; Esc menu
  (focus on Resume), Save as… prompt, Load dialog, Esc closes each; key 2 → picker (focus on first launchable) → Enter
  → flight in 2.5 s; fly 10 s → pause → Space Center → debrief "In flight over Earth · 1064 m · Earth · suborbital ·
  crew"; Esc dismisses it before the menu; recover on the pad → "Recovered on Earth · Recovery value 5,067 cr";
  Open Flight Log → Flight Log. No console errors.

## Resizable HUD windows (2026-10-12, op/winresize)
- **App windows resize from the edges that face the scene.** Docked windows (the right column is right-aligned) have
  left-edge, bottom-edge and bottom-left-corner grips; floating windows have right, bottom and bottom-right grips.
  Width and height are independent: a width-only drag leaves the height natural (CSS). Docked windows still shrink
  in a full column (flex), so a tall chosen height never pushes others under MAP/AUTO; the body scrolls.
- **Limits per app** via `HudApp.limits` (defaults 200–560 × 110–900 HUD px; Flight data min width 240). The map
  planner column is 240–480 px (the CSS width, 262 / 236 px, stays the default). The planner contents belong to
  the map package (op/lesstext was rewriting them), so the grip sits on a new `.mp-host` wrapper in `Hud.tsx` and
  resizes the `.hud-left` column only in map view; the panel already reflows through its container queries.
- **Remembered per window** in `localStorage` `wsp.hud.winSize.v1` (`flight/hud/windowSize.ts`, defensive parse).
  Open/position state stays in sessionStorage as before.
- **Reset:** the ⤡ header button (shown only when a size is stored), double-click on a grip, Home on a focused grip,
  or double-click on a docked window's title (on a floating one the title double-click still docks it).
- **Keyboard:** the corner grip (and the planner grip) is focusable (`role="separator"`). Arrows move the grip
  (16 px, Shift 64 px), each key changing one dimension from the stored size, so a window the column squeezed does
  not ratchet smaller. While it has focus, flight and map-node keys are ignored: `[data-key-owner]` was added to
  `TYPING_SELECTOR` in `input/bindings.ts` (a one-selector edit outside the package).
- **Clicking a docked title no longer undocks it.** UX-7's move handler committed a float position on every
  pointer-up, so a click (or the first half of a double-click) detached the window where it stood. A move now needs
  more than 3 px.
- **Cost:** nothing per frame. Pointer listeners act only during a drag; the drag writes `style.width/height` at most
  once per animation frame and commits React state on release. A CDP Chrome A/B with UX-7's profiler driver (pad and
  orbit, two apps open, 4 × 12 s each) gave a HUD React section mean of 0.028 ms on main and 0.029 ms on the branch,
  with the same CPU avg/p95 (noise).

## G needs several presses (2026-10-12, op/gearfix)
- **Root cause: the gear request was dropped on frames with no physics step.** `World.tick` latches `stage` and queued commands until a step consumes them, but `ControlInput.gear` was passed through for the single frame it was set; the controller clears `gearPending` after every frame. With physics at 50 Hz and a 120 Hz display, roughly 58% of frames run zero steps, so that share of G presses silently did nothing (while "Gear down" was shown). `World` now latches `gearRequested` the same way (consumed by the next step, dropped on control loss / vessel switch). Unlike staging and commands it is discarded during rails warp rather than stopping it: autopilots hold `gear` every tick, and treating that as "the pilot wants to fly" froze `world-moon` in an endless drop-to-1× loop. A human G press during rails warp is therefore still ignored, as before.
- **Direction comes from legs and retractable wheels only, and "all down → raise, else lower".** `gearState` used "any bay/leg/wheel down", so an open bay (or one stray leg) made G send "up" to a vessel the pilot expected to lower. Bays still follow the toggle (the cargo/service bay descriptions say so) but only decide the direction on a vessel with no legs or wheels.
- **Rapid and paused presses alternate.** `toggleGear` remembers its last request until the vessel state reflects it, so presses made before the sim applied the previous one (zero-step frames, pause menu) flip each time instead of repeating the same direction. The message follows the direction actually sent (group-only vessels always said "Gear up" before).
- Not changed: multiplayer. The client already sends the frame's `gear` immediately and the host applies it on its next tick; the host path has no zero-step frames.

## Firefox QA of 2026-10-12 merges; HUD windows stay on screen (2026-10-12, op/ffqa)
- **Docked app windows stop above the map readout.** The map readout card (`.map-readout`, screen px, above MAP) sits outside the
  scaled HUD, so a tall docked window (Flight data) ran under it at 1440×900. The card now publishes its height as
  `--map-readout-h` on `<html>` (ResizeObserver: fires on size changes only), the HUD root carries `--hud-scale`, and in map
  view `.hud-right.map .crew-dock` grows to cover the card (`(h + 66px) / scale − 10px`, MAP stays at the bottom), so the
  column's flex shrink keeps every docked window above it. Floating windows are the player's choice and are not pushed.
- **Floating windows stay fully on screen.** Dragging clamps the whole window (was: down to 40 px of the title, and the
  right edge only for the starting width). After a move, a resize (size change), on load (a position saved in a larger
  window) and on browser `resize`, `clampPos` (`windowSize.ts`, tested) pulls the window back in; when it is larger than the
  viewport the top-left wins so the title bar stays reachable. Not while a drag or resize is in progress. The clamp is not
  undone when the browser grows again (the window keeps the clamped spot). Nothing runs per frame.
- **Firefox walkthrough (Windows Firefox, production build, 1440×900 and 1600×900): everything on today's list passes.**
  No console errors in any run. Drivers `C:\wsp-tools\drv-ff\ffqa-*.mjs` (lib `ffqa-lib.mjs`), shots and
  `results.jsonl` in `C:\wsp-tools\shots\ffqa\`. Alt+Left/Right in the map cycles nodes and leaves `location`/history alone.
- **Driver limits found (not app bugs):** in this puppeteer/Firefox BiDi setup a synthesized Enter or Space never activates a
  focused `<button>`, even on a blank `data:` page, so "Enter on a focused button" (Launch Pad row, Esc-menu items) is not
  testable there; Enter handled in `keydown` (search fields) works. `page.setViewport` logs an unsupported
  `setScreenOrientationOverride` error but does resize the viewport. Pointer moves outside the viewport throw.
- **Known Firefox difference, not changed:** Firefox sends no pointer events to disabled buttons, so the editor's disabled
  Undo/Redo show no toolbar tooltip on hover (Chrome does). Small; would need a wrapper or a hit test.
- **Perf (F8 overlay open, Medium, 1600×915, 10 s, 2 reps):** pad 3.54 / 2.76 ms CPU per frame, 244 draws; orbit 2.42 / 3.01 ms,
  126 draws. wp5's Firefox A/B recorded pad 3.34 ms / 260 draws, orbit 2.65 ms / 153 draws: within the ±0.4 ms noise between runs.
  Firefox under automation still paces at ~30 ms p50.

## Cross-origin isolation and the sea wave clock (2026-10-13, op/coopsea)
Owner decisions 2026-10-13 (both recommended options).

- **COOP/COEP so workers share one Earth grid.** `vite.config.ts` sends `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` from `server` and `preview`. `public/_headers` (copied to `dist/`) carries the same pair for Netlify/Cloudflare-Pages-style hosts; no hosting is configured today. `earthLoader` already installed a SharedArrayBuffer when `crossOriginIsolated`; now that path is live, so the 3 terrain workers (Medium) and the 2 planning/landing-prediction workers all get the one 16 MiB buffer instead of materialising their own copies from the Blob.
- **`require-corp`, not `credentialless`:** every fetch, worker, font and image is same-origin (the only `http` URLs in `src` are comments and `target=_blank` source links), so `require-corp` blocks nothing, and Safari supports it (Safari does not support `credentialless`). Any future cross-origin asset (CDN, analytics, embedded media) must send CORP or CORS, or it will be blocked. Links opened with `target=_blank rel=noreferrer` still work (they open in a new browsing-context group). The multiplayer WebSocket is not affected by COEP.
- **Isolation needs a secure context.** Chrome ignores COOP on plain-HTTP non-localhost origins ("origin was untrustworthy"), so playing over a LAN IP (e.g. `http://172.x:port`) stays non-isolated and uses the Blob fallback. `localhost` and HTTPS are isolated. The fallback is unchanged and tested (`tests/earth-loader.test.ts` covers both paths; a real Chrome run over the LAN IP built pad terrain normally with Blob messages).
- **Verified:** CDP Chrome and Windows Firefox, production `vite preview` on `localhost`: `crossOriginIsolated === true`, every `earthData` worker message carries a `SharedArrayBuffer` (3 on the pad, 4 after a descent), pad terrain ready, reentry descent over Earth OK, no console errors. `vite dev` likewise (HMR socket and module workers fine, 0 errors). PWA: with the service worker allowed, after a reload the page is SW-controlled and still isolated.
- **Memory (CDP Chrome, Medium, pad, renderer-process private bytes from Windows `Get-Process` for the tab's new renderer PID, the same build served with vs without the headers, 2 interleaved reps):** ready+10 s 534/531 vs 613/612 MB; ready+25 s 545/541 vs 626/622 MB: **~80 MB less** (5 workers × 16 MiB). Later samples are dominated by GC timing (ready+70 s: 377/372 vs 396/423 MB). `performance.measureUserAgentSpecificMemory` (isolated only) attributes the shared buffer to every worker (16.6 MB each), so it cannot show the saving. Load time unchanged (ready 5.2–5.3 s vs 5.3–6.2 s).
- **Old service-worker caches on a future host (not tested):** responses precached before the host sent the headers keep their old (header-less) copies until the precache revision changes, so the first visit after enabling the headers may still be non-isolated. Harmless (fallback path).

### Sea wave clock
- **Change:** the ocean shader's waves (and Titan's rain ripples on the same surface) read `uWaveTime` instead of `uTime`. `WaveClock` (`render/planet/uniforms.ts`, one per `PlanetRenderer`) follows render UT but advances at most `WAVE_RATE_CAP` = 4× the frame's real `dt`; the skipped warp accumulates in a float64 `lag`, and the uniform is `shaderTime(ut - lag)`. Up to 4× it is exactly `shaderTime(ut)` (lag stays 0), so the existing wrap at 1e5 s and the whole-tile `loopingSpeed` drifts still apply. Backward jumps (revert, quickload) are limited the same way. Everything else on `uTime` (gas giants, Sun, aurora, plumes) is unchanged. No allocation; two subtractions and a compare per planet per frame.
- **Cosmetic only:** in multiplayer or a replay, two clients can now show different wave phases after warping. Nothing reads waves for physics.
- **Verified (real frames, sampled every rAF):** Chrome 1× and Firefox 1× and 4× physics warp: wave clock equal to the old UT clock on 115/115 and 85/85 frames (the cap never engages up to 4×). Rails 1 000× and 10 000× (Chrome and Firefox): UT advances 1 000/10 000 s per real second, waves exactly 4.0 s per real second (max per frame 4.0×).
- **Sea difference for one 60 Hz frame of clock step (old `qq-sea` method: paused, fixed scene, ocean clock offset by the step, mean |Δ| of the sea pixels, CDP Chrome, Medium):** 1× step 1.15; capped 4× step (what every warp ≥ 4× now shows) 5.02; old 1 000× step 14.7; old 10 000× step 20.2; random jump 24.5. At 120 Hz the per-frame step halves. Driver `C:\wsp-tools\drv\coopsea.mjs` (modes `iso`, `sw`, `sea`), Firefox `C:\wsp-tools\drv-ff\coopsea-ff.mjs`; shots `C:\wsp-tools\shots\coopsea\`.

## Mid-climb GPU: the sky march follows the ray's density (2026-10-13, op/climbgpu)
- **"3D scale 0.70" on Medium is not an adaptive drop.** Medium renders at a 0.7 Retina scale and the edge upscaler
  rebuilds device resolution; `effectiveRenderScale` (internal / device) is 0.70 with adaptive at ×1.00. The owner's
  pad and mid-climb snapshots (0.70) were at the preset; orbit with the map read 1.00 because the map draws at
  device resolution. The F8 overlay and copied report now show the adaptive multiplier separately
  (`3D scale 0.70, adaptive ×1.00`), so a real reduction is visible as ×0.9 etc.
- **Where the mid-climb GPU time went** (RTX 3060 Ti, Chrome, 3488×2048 canvas = the owner's Mac, Medium, adaptive off,
  Selene paused under the ascent assist at 30 km, material families hidden in turn): sky shell 0.68 ms of 2.35, post
  chain 0.58 (SMAA 0.32, upscale 0.20, bloom 0.17, tone map 0.06), terrain 0.44 (479k tris), ocean 0.23 (261k tris),
  clouds 0.17, glare 0.10, vessel 0.04, shadow map ≤0.03 even when forced to redraw every frame. The sky grows with
  altitude (0.58 → 0.71 ms from 10 to 40 km) because more of the screen is sky and every sky pixel marched 16 steps.
- **Sky steps follow the density at the ray's lowest point.** For rays that do not hit the ground, steps =
  `clamp(ceil(16 · 6 · exp(−h_low / 2H)), 4, 16)` where `h_low` is the altitude of the ray's closest approach within
  the segment and `H = max(Hr, Hm)`. Full 16 steps whenever the ray reaches within ~3.6 scale heights of the
  ground (all rays from the pad and low climb, limb rays from orbit). A numeric check of the shader's integrator
  (Earth, standard and real scale, camera 0.2–110 km, sun −4°…60°, 6,000+ directions) puts the change within
  0.3% of the brightest sky value (≤ 2% relative where the sky is brighter than 5% of that), and it adds no error
  against a 400-step reference beyond the existing 16-step march. Same-frame captures: max 2/255 at 30 km, 1/255
  at 40 km and in orbit. Thick hazes (`uStepScale > 1`: Venus, Titan) keep the full march.
- **Rejected after measuring or checking:** a coarser LOD for chunks fully under deep water (Earth's selected chunks
  at 30 km nearly all contain land or end at the datum, so it never fired); quadratic step placement around the
  perigee (more accurate with fewer steps, but it visibly changes the approved low-altitude sky); terrain Low LOD
  at altitude (−0.26 ms, half the triangles, but visibly coarser relief and per-vertex colour); shadow-map
  changes (≤0.03 ms).
- **F8 per-pass GPU timing.** While the overlay is open, each composer pass has its own timer query (scene incl.
  shadow map, bloom, tone map, SMAA/FXAA, upscale) instead of the frame query; `gpuMs` is their sum and adaptive
  keeps working. The report gains a `GPU passes (ms)` line so a Mac snapshot shows where its time goes. Off when
  the overlay is closed; no per-frame allocation (closures are made once per composer).

## Assembly hall: set aside, insert between, bigger hall, camera box (2026-10-13, op/editorbench)
- **What the owner saw**: picking up the lower stack (it rides on the cursor; it could not be put down off the craft)
  left the stage that fired its engine behind, empty, so pre-flight said "First stage has no engine". Picking up now
  re-stages the rest of the craft (empty stages removed in manual staging), and held parts lose their stage numbers so
  they are staged fresh when attached again.
- **Set aside**: clicking empty space with a held part or assembly parks it in the hall (`EditorSnapshot.detached`,
  craft frame). It is not part of the craft: staging, Δv, stats, pre-flight and launch ignore it. Parked pieces are
  ghosted (translucent blue-grey) with a "Set aside · won't launch" badge; the staging panel adds one line
  ("1 set-aside piece · won't launch"). Click a piece to pick it up (the clicked part becomes the held root), Del deletes
  the hovered piece (with Undo). Launch with pieces set aside warns once ("…stays in the hall… Press Launch again"),
  like the other launch warnings. Undo/redo cover park, pick-up and delete.
- **Set-aside pieces are not saved** (kept for the session, through undo/redo; gone on load/new/exit/launch). Saving
  them would need an editor-only field in the craft file format; left for later.
- **Pick up just one part**: Ctrl+click (⌘+click on macOS; Ctrl+click is right-click there) takes only the part plus
  what is surface-mounted on it, when it hangs by a stack node and holds at most one stack; the stack below/above it
  closes the gap onto the parent's node. Otherwise it falls back to the whole subtree with a short note. Hover shows
  which parts a click takes. Plain click is labelled "pick up with attached" (tooltip and hint bar).
- **Insert between**: dropping a held part/assembly on an occupied stack joint splices it in: it takes the parent's
  node and the part that sat there (with its subtree) re-attaches to the held part's far node (the free stack node most
  opposite the attaching one, same part preferred), pushed out of the way. One undo step; symmetric parents splice every
  counterpart. While hovering, the pushed parts move to their new place, the joint marker pulses and the cursor reads
  "Insert here". A free node at the same distance wins over a joint.
- **Bigger hall** (owner: "make the whole int hall bigger"): 160 × 160 × 120 m (was 72 × 68 × 56). Crafts stay true
  size. Same meshes and materials (hall: 24 draw calls before and after in the same view; ~30k vs ~12k triangles, no new
  lights). Floor textures cover the central 84 m at the old texel density and mirror-repeat outward (markings kept
  inside the tile). Catwalks/props stay people-sized; door, gantry and crane scale with the hall.
- **Camera box**: the orbit distance is clamped by a ray against a box inside the hall (clear of side catwalks and wall
  props, in front of the rear gantry, under the crane). Continuous in yaw/pitch, so orbiting stays smooth; wheel
  zoom-out stops at the box. Max distance 170 m. Fog starts beyond the camera distance.
- **Frame (F, toolbar button)** fits the craft plus set-aside pieces, centres on them and keeps a gentle pitch. If the hall is too
  small to back off (the ~75 m real-scale stacks), the field of view widens (45° → at most 68°) instead.

## Part windows stay put; gauges instead of text (2026-10-13, op/popout)
- **Root cause of the left/right jump (reproduced, Firefox and CDP Chrome).** `InspectorLayer` re-placed every window every
  frame from its part's projected position: "flip to the left near the right edge" had no hysteresis, and "try the other
  side if it overlaps an earlier window" re-ran per frame too. A part sitting at the threshold (`x > W − 350 − 264 − 46`,
  1124 px at 1784 wide) or two windows whose overlap toggled as the camera zoomed/shook flipped the window 350–540 px,
  several times a second. Recorded per frame (Selene in orbit, side-on, zoom with a 9 Hz shake, 14 s): 4–17 jumps per
  window at 1440×900 and 1784×1056 in both browsers, e.g. anchor 1117 → 1124 px moved the window 1163 → 814 px in one frame;
  with the anchor still at 871 px a second window went 562 → 1089 → 560 px within 100 ms. Dragging "fixed" it only because a
  manual offset skipped the avoidance pass. Fixed build: 0 jumps, 0 moved frames in the same runs (pad, ascent, orbit,
  zoom, pitch, three windows). Drivers `C:\wsp-tools\drv-ff\popout-ff.mjs`, `C:\wsp-tools\drv\popout.mjs` (+ `popout-page.js`);
  results and shots in `C:\wsp-tools\shots\popout\`.
- **A window is placed once, when it opens, and then stays in screen space** (`src/ui/inspector/placement.ts`, tested). Beside
  the part, right side first (left if the right is under the HUD margins), then stacked beside already open windows; when the
  free area is full, a one-off scan picks the spot covering least of other windows (×8), real HUD boxes (×8, the same selector
  as the HUD pointer-events rule) and the inset margins, then nearest the part. Only a drag, the window's own size change or a
  viewport change (clamped back on screen; growing again does not move it back) move it. The leader line (ring on the part
  plus a line to the nearest window edge, brighter for the topmost window) follows the part instead. Chosen over "follow the
  part with hysteresis": a following window shakes with the ascent camera and is hard to click.
- **Esc closes the topmost window** (the last one opened or clicked), through the shared Escape stack; Esc pauses only when no
  window is open. Previously it closed the last opened one.
- **Less text:** one-line header (name, ×N symmetry badge, manufacturer in the tooltip); one-line gauges (label | bar | value)
  for temperature (K), load, thrust and every resource, with the full reading in the tooltip; small tags for Isp, ignitions,
  flame-out, parachute phase, docked, stored science, radiation damage; two-state systems (engine, extend/retract, drill,
  converter, tweak toggles such as crossfeed or gimbal lock) are On/Off buttons that show the state; actions that do not
  apply now are hidden instead of "— unavailable". The editor's windows share the layer, header and toggles.
- **Cost (CDP Chrome, Selene in orbit, three windows, 10 s, two interleaved A/B runs at 1440×900 and 1784×1056):** the HUD
  (React) section, which now also counts the part windows' renders and per-frame loop (instrumented first, on both builds),
  fell from 0.49–0.56 to 0.055–0.075 ms/frame; CPU avg 1.98–2.37 → 1.49–1.64 ms. The old loop read `offsetWidth/Height` of
  every window each frame (a forced layout); the new one only projects part positions (allocation-free `partScreenInto`) and
  rewrites the SVG path when something moved by ¼ px. Window bodies are memoised on a signature of their displayed values, so
  the 6 Hz refresh skips unchanged windows (at least one refresh a second for slower state).
- Not done: windows that the viewport shrink clamps can end up overlapping each other (they stay fully on screen).

## Zen/Firefox ascent at 120 Hz (2026-10-13, op/zenascent)
- **Why Firefox drew ~2× the calls:** Firefox exposes no `WEBGL_multi_draw` (Windows Firefox 143 lists 14 WebGL 2
  extensions, Chrome 31), so three's batched-mesh fallback issued one draw (plus a `_gl_DrawID` uniform) per terrain
  and ocean chunk: 64 of the 136 draws at 10 km, 146 extra on the pad. The rest of the scene is identical.
- **Chunk slot from `gl_VertexID`.** ChunkBatch indices are absolute (slot k = vertices [kV, (k+1)V)), so the chunk
  shaders read the slot as `gl_VertexID / CHUNK_SLOT_VERTS` (define set by ChunkBatch before the first compile)
  instead of three's per-draw indirect lookup. Adjacent visible slots merge into one draw range; the per-frame
  indirect-texture upload is gone (1×1 placeholder, three binds one anyway). Rendering unchanged (Firefox and
  Chrome screenshots, same triangles).
- **Compaction keeps live slots contiguous:** each frame up to 4 of the highest live slots move into the lowest free
  ones (GPU `copyBufferSubData` within the buffer + the 16-float matrix). LOD churn otherwise left 9 terrain ranges
  for 40 chunks. Result: terrain and ocean are one draw each in Firefox, as in Chrome.
- **Triangles: no bug.** At the same canvas and altitude Firefox and Chrome select the same chunks (733,253 tris
  at 10 km, 1600×915). The owner's 1.42 M (Zen) vs 963 k (Chrome) come from canvas height (LOD follows device
  pixels) and altitude (Chrome snapshot at 20–40 km; 10 km is 1.21 M at 3488×2048).
- **Adaptive resolution targets the display rate when uncapped.** It used a fixed 60 fps budget when uncapped, so
  a 120 Hz stream alternating 8.3/16.7 ms (~100 fps) was "within budget" and never reacted — in any browser,
  not because GPU time is n/a in Firefox. Now: the budget is the display interval, estimated from the 20th
  percentile of each window's intervals (a lone short catch-up interval no longer tightens it).
  - Chasing >60 fps never lowers the scale below ×0.75 (`highRateMin`); below 60 fps the full range to ×0.5 applies.
  - Above 60 fps the GPU timer does not decide over/headroom (the Mac's Chrome read 10.2 ms per frame while
    holding 120 fps — Apple timer queries overlap pipelined frames); it still sizes steps and detects CPU-bound frames.
  - After 8 windows over budget at the ×0.75 floor, a 3-window trial at ×1.00 compares steady mean intervals: no
    more than 7% worse → keep ×1.00 and pause reductions (20 s doubling); else back to the floor, next trial after
    30 s doubling to 10 min. Reason: a loading transient during the reduction made the episode check believe it
    helped, stranding ×0.75 where resolution did not matter (seen in Firefox).
  - Owner-visible: on a 120 Hz Mac that misses vsync on GPU load, the 3D resolution now drops (×0.9…×0.75) to hold
    120; if the misses are not pixel-bound (compositor), it tries a reduction, sees no gain and returns to ×1.00,
    with brief retries spaced 20 → 160 s apart. A frame cap of 60 keeps the old behaviour.

## Ascent smoke column (2026-10-13, op/smoke)

- **One chained column, still one draw.** The ascent trail is no longer a row of 30–60 m round cells (which left
  a gap behind the flame at speed, filled the chase camera with a flat grey blob and read as a uniform rope).
  Each trail particle is now a camera-facing ribbon *segment* from its node to the next, younger node; the
  newest segment is re-stretched to the thrust-weighted nozzle centroid every frame, so the column is attached
  and gap-free at any speed or frame time. Nodes are deposited on a time cadence sized to the reserved trail
  region (Medium ≈ 0.27 s, Low ≈ 1.1 s) once the vessel has moved half a column width through the air, so
  hovering does not stack puffs and solar translation is still ignored. All rocket engines feed one column
  (thrust-weighted position, colour and opacity); jets and ion engines do not.
- **Look.** Each end grows with its own age (fast billow-out over ~2 s, then steady spread) and fades as
  1−life²; thin air spreads and dissipates faster (life 90 s at sea level → ~30 s near 0.03 kg/m³) and the
  column fades out between 0.03 and 0.004 kg/m³ (nothing in vacuum; the plume remains). Opacity by
  propellant: solid 1, kerolox .75, methalox .55, hydrolox .35; solids are alumina-white and wider. Smoke is lit
  by the sun colour/intensity (wrap diffuse on a tube/sphere normal, forward scatter at thin edges looking
  sunward) plus a sky ambient that follows daylight, air and a low sun's tint; the engine light's colour glows
  on smoke younger than ~0.2 s, damped in daylight. Billows are 3D value noise (arithmetic hash, no `sin`) in
  the smoke's own frame, seeded per node by its float64 offset from the column's first node (continuous across
  joints, immune to anchor rebasing). Octaves fade by `fwidth` before they alias; end-on segments drop the
  along-axis noise component so stacked caps share one ragged silhouette instead of banding.
- **Joints.** Long segments overlap by 0.6 radius and cross-fade as 1−(1−a)^w, which sums exactly to the
  segment opacity under "over" blending (a linear cross-fade left a visible thin band). Short/end-on segments
  get round caps; a window guarantees zero alpha at every quad border (no hard cuts).
- **Overdraw bound.** Segment ends are clipped to ≥ 2 radii in front of the eye and fade from 4 to 2 radii, so no
  particle can fill the screen when the camera sits in or behind the column (old cells did). Uploads use
  separate dirty ranges for the burst and trail regions; the only per-frame upload is the head segment.
- **Cost.** CDP Chrome (RTX 3060 Ti, 2940×1840): draws unchanged (one particle draw); scene pass ascent
  1.841→1.827 ms, climb10 1.914→1.896, climb20 1.48→1.478 (noise). Particle draw cost (fenced, shown minus
  hidden) worst view 0.30 ms before / 0.31 ms after, chase 0.04–0.07 ms both. Firefox ASAP climb, medium,
  scale 1: mean frame interval 9.38/8.92 ms before vs 9.73/7.26 ms after (run-to-run noise), `fx` CPU section
  ~0.1 ms both. No per-frame allocation (`trailStyle` writes into a reused object). Scripts:
  `scripts/bench/smoke-shots.mjs` (checkpoint screenshots), `scripts/bench/smoke/{cost,pool}.js` (gpu-passes
  `--eval`). Pad liftoff billows, ground dust and pad steam are unchanged apart from the new lighting.


## Static Saturn title-screen art (2026-10-13)

- Owner questioned whether the menu should render a planet at all; use a high-resolution still for this almost-static composition. Supersedes the live-menu crossfade in “Spacepedia / Saturn portrait”; Spacepedia retains its interactive renderer.
- The old menu forced Low quality (DPR capped at 1, renderScale 0.5, browser stretch), plus the pipeline's initial GPU-tier adaptive multiplier without ever updating/resetting it. At DPR 2 the inspected 1280×800 menu rendered into 384×240 on the weak-tier preview GPU (0.3 internal pixel ratio), explaining the enlarged pixels.
- Export the original Saturn/Titan/Enceladus scene once at 3840×2400 with Ultra geometry/detail, native resolution, MSAA + SMAA; freeze time and wait for moon surface bakes. Ship the 175,998-byte WebP as public/menu/saturn.webp. scripts/art/menu-portrait.html and .ts reproduce the asset with the game's own renderer, without third-party imagery.
- MenuBackdrop is a decorative high-priority image with right-aligned cover cropping. No menu WebGL context, shader compilation, worker bakes or animation loop; the existing PWA precache includes the image. Reduced motion is intrinsic to the still. GPU buffer-size limits only apply during art export.
- Verified in the collaborative Chromium preview at DPR 2, 1280×800 and 1728×1024: decoded image 3840×2400, zero canvases, no planetPreview/PlanetRenderer/chunkWorker module requests. No claim of owner-device or Firefox testing.

## Career playthrough fixes (2026-10-13, op/career)

- **Parachutes open at their rated load, then stay reefed until slow.** An armed chute used to open at 1.5× its
  rated dynamic pressure, which is exactly the cut threshold, so on a fast descent it opened and was cut on the
  next step. It now opens at ≤ 1× `maxQ` and goes from reefed to full only below `deployAltitude` **and** ≤ 0.2×
  `maxQ` (a full canopy at the reefed load tore the chute off its joint). Cut stays at 1.5×. No part ratings
  changed. Measured: the stock Kestrel flown straight up at full throttle (420 km apex) went from crew lost
  to recovered.
- **Capsules trim heat-shield first.** Aerodynamic forces act at part centres, so nothing gave a capsule its
  real blunt-body stability: every capsule tumbled to apex-first, fell at ~250 m/s and hit the sea before the chute
  could open (SAS held it only until ~65 kPa). A heat shield whose axial face leads now carries a blunt-face drag
  along the flow through its sphere centre, 2 shield radii behind the face (`BLUNT_CENTRE`; real capsules ≈ 2.4),
  blended in between 30° and 70° off the axis. A spent stack decoupler left under the shield (decouplers stay with
  the upper stage) is folded into the shield's face for drag only (`cache.aeroExposed`, built at topology
  rebuild; heating still uses `exposed`). No per-step cost beyond one module check per part. Result: the Kestrel
  flown straight up (315 km apex) with SAS off comes down shield-first and lands under its chute.
- **Lunar-return entry corridor 25 kPa** (`ENTRY_DYNAMIC_PRESSURE`, was 15 kPa): a stable shield-first capsule
  has less drag than the old tumbling one and skipped out on Real at 15 kPa. 25 kPa captures in one pass on every
  scale at 3.7 / 4.9 / 7.8 g (Standard / Challenging / Real).
- **Kestrel carries the starter heat shield** (+600 cr, +120 kg; 5,248 → 5,848 cr), so the first craft has a
  blunt face; it is also listed as stock on Challenging and Real (ids `stock-kestrel-challenging`/`-real`), which
  had no launchable stock craft at the start.
- **Contract desk.** (1) A splashdown counts as landing (`landed` progress event), so the Earth test flight
  completes on a sea recovery. (2) Offers never duplicate an active commission (kind + body + biome): three
  identical Earth test flights used to all pay out on one hop. (3) Offers are drawn for a capability key
  (orbit / lunar / landing / advanced); when it changes (milestone, research) unaccepted offers are replaced
  automatically, and opening Mission Control fills an empty desk. Stored as optional `Progression.offerKey`.
  (4) Abandoning or failing forfeits the advance (`penalty = advance`); before, accept-then-abandon netted
  +2,000 cr per orbit offer and +1.4 M cr per Real flyby offer. (5) Home-planet test flights and field surveys
  no longer get the scale credit multiplier: they use the same 6 k rocket on every scale but paid 300 k
  (Challenging) / 3 M (Real) per hop. Orbit, Moon and far-body offers and milestones keep D-016 scaling.
  Contract values and starting funds are rounded (614,399.99… → 614,400).
- **Free return.** `planFreeReturn` (also `TransferOptions.freeReturn`, and a "Free return" button in the
  maneuver planner's Moon departure list) searches the flyby periapsis so the Moon bends the path back into the
  one-pass entry corridor (`arrivalPeriapsisAltitude`). Coarse: log-spaced flyby periapses for a sign change in
  return perigee, retrying the planner's other departure options when the default passes the wrong side;
  then bisection; fine: bisection on the departure burn's prograde component until the return perigee is within
  500 m. 3–12 s in the planner worker. Reason: the default 30 km periapsis slingshots a Meridian into solar
  orbit and a Meridian cannot capture and return, so the first crewed Moon flyby stranded its crew.
- **Guidance.** A "Next goal" card on the hub (pure `nextGoal()`: first commissions → sounding hop → orbit →
  Moon flyby → Moon landing → planets, naming the stock craft, the research nodes and science still missing).
  The Science app's toolbar button lights (and its title says "N new here") when an experiment aboard would pay
  in the current situation; refreshed at 2 Hz of real time, not per frame. Run buttons show the value; the
  situation reads "Flying low · Grasslands" instead of `flyingLow`. Commission cards say which hardware counts.
- **Debrief recovery value is the hardware refund** (`World.lastRecoveryRefund`); a contract reward paid by the
  recovery (e.g. the Earth test flight) shows under credits earned instead of inflating "Recovery value".
- **Not changed (owner's call):** science income and tech costs (a diligent player lands on the Moon on flight 5
  on Standard), funds as a constraint (nothing to spend surplus on), larger-scale science grind, bare-pod
  aerodynamic trim. See the career report in PROGRESS.md.

## Real lunar probe, probe flight computer, Entry trim (2026-10-13, op/lunartrim)

- **Pebble Probe Core moves to Remote Navigation (guidance-1)** from Precision Attitude (guidance-2). No part stats
  change. The Standard and Challenging routes do not buy guidance-1, so their progression is unchanged (headless
  playthrough: Challenging identical to main; Standard identical through the Moon flyby).
- **Tern Lunar Probe** (stock, Real, `stock-tern-real`): Pebble core, Gyre 0 wheel, Spindle tank and Wisp engine (a
  kick stage that stays with the probe: finishes the TLI, captures, trims), Thread antenna, thermometer, battery,
  two Sunfold arrays, on the same three launcher stages as the Meridian Real. 83,698 cr, 14,446 m/s vacuum, research
  = the Real orbiter's 280 + guidance-0/1 (325). The core's own 300 N·m wheel cannot turn the 4.8 t upper stage for
  the transfer burn, hence the Gyre 0 (same node). No new parts. The hub's Real "Fly to the Moon" goal now names it.
- **Probe flight computer (amends D-015).** Problem found while flying the Tern: on Real, Earth hides all three
  ground stations ~400 s after launch, ~9 minutes before apoapsis, and a disconnected probe gets zero throttle, so no
  uncrewed craft could circularise or fly a TLI (the same holds for any probe in low orbit on every scale, e.g. the
  Ringrunner Real). Rule now: the maneuver nodes a vessel has while it has command authority are *uploaded*; out of
  contact, a node-execution program (Flight assist → Execute next node, or the headless `executeNode`) flying an
  uploaded node keeps throttle, attitude and staging. Manual input stays locked; a node added offline is not
  uploaded until the next contact (the planner shows its index in amber with an explanation). Mechanism:
  `ControlInput.program` (node id) set by `executeNode`, `World.uploadedNode`, authority check in `World.tick`/
  `physicsStep`; the flight scene keeps such an assist running on signal loss. Not saved: after a reload out of
  contact the probe waits for the next pass. Light-time delay is still not modelled.
- **Entry trim** (maneuver planner, worker operation `entry`, `game/planning/entry.ts`). The button appears when the
  trajectory (after any planned nodes) comes down into an atmosphere: an arrival from another sphere of influence or
  an eccentric return with periapsis below 2× the atmosphere height, or any orbit whose periapsis is in the air (a
  parking orbit is not an entry). Corridor model: a point mass flying the conic's energy and angular momentum through
  the body's atmosphere with drag only, using the vessel's hypersonic C_d·A/m from the flight aero model in a
  retrograde attitude, measured on a copy with every remaining stage fired (what enters is the capsule, not the
  stack). Skip edge = highest periapsis that still gets deep; steep edge = 10 g peak. No fitted constants: it matches
  the rigid-body integrator's skip edge for the stock capsule within 0.5 km (Standard/Challenging/Real 23.8/38.0/
  59.1 km vs measured 24.2/38.3/~60) and peak g within ~10%. The planned point is the 25 kPa lunar-return design
  pressure, clamped to [steep + 25 %, shallow − 15 %] of the corridor: a 29 kPa point (25 % below the skip edge, the
  first version) overheated the Meridian's side-mounted thermometer and lost 49 science on the Standard flyby;
  heating itself is not modelled. Burn: minimum-norm Newton solve over prograde/normal/radial at three candidate
  times (two minutes after the last existing node, ten minutes into the arrival sphere, the return leg's apoapsis);
  the cheapest wins; existing nodes are kept and flown first. The card shows Δv, a corridor gauge (steep · safe ·
  skip, current periapsis hollow, planned solid) and the timeline. ~0.25 s in the worker (Chrome and Firefox).
- Measured: Moon returns 15 km too shallow / 8 km too steep need 0.4–1.3 m/s; flown with the real integrator they
  capture in one pass on every scale with hypersonic peak 3.3 / 4.7 / 7.8 g (Standard / Challenging / Real). The
  8 g reading after that on Standard is the parachute opening below 1 km/s, unrelated.
- Headless career script (`scripts/career`): the free-return flyby uses the Entry trim instead of the old perigee
  bisection; probes plan circularisation at engine cutoff (still in contact) and the TLI during a station pass;
  transmissions coast on rails while the Moon blocks the link; a probe arriving below 50 km (the course correction
  left one on an impact course) raises its lunar periapsis with a radial burn before capture. Crewed flights are
  flown exactly as before.
- **`warpToward` no longer spins on a held clock.** Headless only (`runAutopilot`): when a pending mission alarm (here
  the impact warning) caps rails advancement at the current time, the tick made no progress and the loop never
  ended. It now acknowledges the alarm and lets the program step at 1×. The flight scene's assist driver was not
  changed (not reproduced there).

## Facility upgrades: the career money sink (2026-10-13, op/facilities)

- **Four upgradable facilities, three levels each** (`sim/science/facilities.ts`, pure; stored as optional
  `Progression.facilities`). Every level adds a perk; level 1 is what careers had before, except the two launch
  limits:

  | Facility | Level 1 | Level 2 | Level 3 | Price L2 / L3 (Standard) |
  | --- | --- | --- | --- | ---: |
  | Launch Pad (pad and runway): heaviest wet launch mass | 20 t / 100 t / 300 t | 150 t / 1,000 t / 6,000 t | no limit | 40 k / 180 k |
  | Integration Hall: parts per vehicle | 30 | 100 | no limit | 25 k / 120 k |
  | Mission Control: active commissions | 3 | 4 | 5, offers drawn at L3 pay +25 % reward | 40 k / 150 k |
  | Research Lab: bonus on credited science (recovery, transmission) | +0 % | +15 % | +30 % | 60 k / 200 k |

  Pad masses are per scale (Standard / Challenging / Real). Prices multiply by the D-016 career credit multiplier
  (`(s/0.1)²`: ×10.24 Challenging, ×100 Real), like starting funds and Moon/orbit contracts. The lab bonus is not
  written into the subject archive (diminishing returns keep using base values) and does not apply to milestone
  science. Skipped: Tracking Station (no perk that is not a nerf today: ground stations already reach Saturn) and
  crew (no hiring system). Hall perks are a part limit only; action groups and editing stay available at every
  level (nothing players use today is taken away).
- **Level 1 flies the Moon route up to the first flyby on every scale** (Kestrel, Firstlight, Meridian; Meridian
  Challenging 75 t, Meridian Real 220 t). The Moon landers need a level-2 pad (Selene 53 t; Selene Challenging
  670 t / 35 parts and Selene Real 4,792 t / 92 parts also need a level-2 hall). Those upgrades cost 40 k on
  Standard (flight 5 has ~280 k), 666 k Challenging, 6.5 M Real — inside what each route has earned by then.
  Heavy Standard stock (Hearthlight, Homeward, Atlaswake, Alembic ~240 t) needs a level-3 pad.
- **Enforced in `launchProblem`** (research → facility limits → funds), so `World.launch`, the editor, the hub
  picker and debrief "Launch again" share it. `launchProblem` takes the scale preset (default `'standard'`);
  `facilityProblem` returns `{ facility, level, reason, message }` for UI. Launch mass is computed in
  `data/technology.launchMass` exactly like the editor's `craftStats` (test checks every stock craft).
- **Modes:** sandbox and science read every facility at level 3 (no limits) and get no lab bonus or Mission
  Control perk; upgrades can only be bought in careers. Multiplayer rooms are sandbox worlds, so the server needs no
  change; `World.launch` is still the single authority if career rooms ever exist.
- **Old saves:** a saved progression without `facilities` loads as pad 3, hall 3, Mission Control 1, lab 1
  (`LEGACY_FACILITIES`): no saved design stops flying and nothing is gained for free beyond that. The pure readers
  treat a missing record the same way. New programs start at level 1 everywhere.
- **UI.** Hub: a Facilities card (career) with level pips, current → next perk and a price button per facility
  (confirm dialog: pips before → after, perk before → after, balance before → after); level pips on the tiles and
  in the building hover label (with the current perk). Clicking a building still enters the facility (the ux3 flow
  and number keys are unchanged); the upgrade lives on the card. Editor: a compact warn button (icon, pips, price)
  appears left of Launch, the over-limit Mass/Parts stat turns amber, and Pre-flight lists "Can't launch: 53 t,
  over the Launch Pad's 20 t limit." with the full button. Launch Pad picker: blocked rows carry the same button;
  stock rows only hide behind "need research" when research blocks them. "Next goal" names the upgrade (price and
  shortfall) when a facility is the blocker and its primary button buys it. Every button opens the same confirm and
  buys all levels needed in one autosave. Mission Control shows "n / slots active".
- **Playthrough** (`scripts/career/playthrough.ts`): buys what a launch needs right before it, then invests in the
  lab, then Mission Control, while funds stay above a reserve of 40 k × multiplier. Standard: Moon landing still
  flight 5, day 6.8 (unchanged); 290 k spent on upgrades, 77 k left after the landing (was 335 k). Tables in
  docs/BALANCE.md.
- **Low-end laptop pass (2026-10-14, HD 520):** Soot bake uses per-seed streak tables, an exact exp-free cutoff
  test and lazy normals (bit-identical, ~5×). Flight holds adaptive resolution until 2 s after `sceneReady`;
  weak GPUs on a ≤ 0.5 render scale start adaptive at 1.0. Numbers and open findings in
  `docs/performance/hd520/README.md`.
- **Gated audio layers (2026-10-14):** pooled continuous Web Audio layers are disconnected from the mix while
  silent and reconnected on the first audible update; their filter/pitch params are only automated while
  connected. Silent connected loops cost ~25 % of a core on an HD 520 laptop. Vegetation LOD skips repacking a
  level whose cell lies wholly inside its band and was already fully packed.
- **Procedural cube bakes compile asynchronously (2026-10-14):** `ProceduralCubeMap.step` starts `compileAsync`
  against its cube target on first use and draws no strip until the program is linked, so no scene blocks on
  the bake shaders (the Space Center warm-up does not cover off-screen passes; it froze ~2 s at reveal on an
  HD 520).
- **Night vision and ascent map view (2026-10-14):** Night vision (NIGHT VIS lamp by the altimeter, or F7;
  off by default, not persisted) is render-only: a camera headlight plus a stronger hemisphere fill, both scaled by
  `1 − sunVisibility`, so it does nothing in full sun and is safe to leave on. Planet terrain shaders ignore it.
  The flight map centres between the active vessel and its apoapsis from the ground until the periapsis clears the
  atmosphere top (the surface on airless bodies) or the path escapes; a suborbital vessel only enters this view
  while climbing below that height, so deorbits and entries keep the orbit view. Opening the map in this phase looks
  from beside the orbit plane, tilted above the vessel's horizon (camera outside the body at any zoom); zoom reaches
  0.15 R from that centre.

## Stale build after a service-worker update (2026-10-14)

- **Bug:** opening a production build after a rebuild ran the old cached build; the auto-updating service worker
  (skipWaiting + clientsClaim) took over seconds later and dropped the old hashed chunks, so the next lazy scene
  (Integration Hall, Tracking, ...) failed with "Failed to fetch dynamically imported module" and the crash screen.
  Reproduced headlessly: build, load, rebuild, reload, wait, enter the Integration Hall.
- **Fix** (`src/ui/staleBuild.ts`): when a replacement worker takes control while the player is on the main menu,
  reload at once; elsewhere, a failed chunk (`vite:preloadError`) reloads the page onto the new build (back to the
  main menu) instead of crashing. The error boundary renders nothing while that reload runs. A second chunk
  failure within 10 s of such a reload shows the crash screen (offline or broken deploy, not a stale build).
  Mid-flight scenes never auto-reload on the worker change alone.

## Launch region terrain: Florida height patch and footprint plateau (2026-10-14, op/capefix)

- **Problem:** the launch plateau (3 km flat disc + 3.5 km blend at +10 m, centred at 28.5° N, 80.6° W) sat in the
  Banana River lagoon. The disc is in playable metres, so on the Standard scale (s = 0.1) it covered ~65 km of real
  Florida and raised a round island into the Atlantic (the "tumor" east of the Cape). The 9.8 km global grid also
  had no Cape Canaveral or Merritt Island at all.
- **Regional heights:** `public/earth/height-cape.i16` holds native ETOPO 2022 15 arc-second pixels (~460 m) for
  24.25–31° N, 87.75–79.5° W (all of Florida), 1980 × 1620 int16 = 6.4 MB (2.2 MB gzipped), CC0. Built by
  `scripts/earth-data/patch.mjs` from two pinned tiles (URL + SHA-256 in the manifest). Hosts concatenate it after
  `height.i16` into the one buffer `installEarthData` already takes, so the worker / SharedArrayBuffer path is
  unchanged (+6.4 MB per non-isolated worker). `EarthGrid.sample` uses the patch inside its bounds, easing to the
  global grid over a 0.25° margin (height and roughness blend; seams are tested). The coast flags (`coastal` for the
  Shores biome, `shore` for beach colour) stay on the global grid: the patch's one-pixel coast ring drew blocky sand
  outlines from altitude (finer than the terrain vertices) and shrank Shores to a 460 m line. Outside the bounds
  the global path is the previous code, bit for bit.
- **Coast lift (all of Earth, all scales):** below ~4 km the ocean mesh draws the coast, moving its shoreline by up
  to ±2 m of noise. Scaled relief (s^0.8: ×0.16 Standard, ×0.40 Challenging) put low coasts inside that band, so
  the patch's real Florida lowlands (Merritt Island, the mainland shore, lagoons 1–3 m deep) rendered as speckled
  shallow water and bared lagoon floors; deltas elsewhere (Netherlands) did the same before the patch. Heights now
  add `coastLift(metres)`: +2.5 playable m on land and −2.5 m on sea floor, ramped in over the first 1 real m, so
  the coastline (height 0) stays where the data puts it and only ground within 1 m of sea level is left to the
  noise. Biomes and the cover palette subtract the lift exactly, so biome boundaries do not move. Cost: Cape-region
  chunk builds +6% (shared box, noisy), others unchanged.
- **D-006 amendment, site move:** the pad moves 0.23° west to **28.5° N, 80.83° W**, the mainland shore of the Indian
  River (22 km in real geography; 2.2 km of playable distance on Standard). Latitude, and so launch inclination,
  is unchanged. No spot on Merritt Island or the Cape works on every scale: on Standard the runway's east end and
  the assembly building would reach the Atlantic (searched 28.2–28.8° N with the actual footprint at all three
  scales). Here the whole complex stands on real land on Real and Challenging; on Standard ~19% of it crosses the
  Indian River (the runway becomes a causeway) and nothing reaches the Atlantic.
- **Footprint plateau:** only the complex's own ground is flat: capsules for the pad hub (520 m), crawlerway +
  assembly building, service road, taxiway and runway with blast pads (`SITE_GROUND`, `siteClearance`). Within
  400 m of it, land eases toward the plateau; water keeps its depth, so the site never adds coastline. Plateau
  height is land at 6 real metres including the coast lift (`launchPlateau`): 3.45 m on Standard, 4.9 m on
  Challenging, 8.5 m on Real (was a flat 10 m), clear of the ocean's shoreline noise where the Standard runway
  crosses the Indian River. Site vegetation skips water; the planet scatter exclusion keeps its 3 km disc
  (`LAUNCH_SITE.sceneryRadius`).
- **Compatibility:** saved vessels landed at the old pad position are now beside the Banana River (they keep their
  body-fixed coordinates). Comms station, 'Launch Complex' biome, recovery distance and runway spawn all follow
  `LAUNCH_SITE`. The gravity-off golden trace in `tests/nbody.test.ts` was regenerated: it starts from the pad
  launch orientation; restoring the old longitude reproduces the old hash exactly.
- **Imagery water mask:** with the patch, the Natural Earth/Blue Marble water mask agrees with the terrain sign on
  99.9% of non-coastal 8k mask pixels over Florida (34 disagreeing pixels, was 198); the best alignment shift is
  zero, so no coordinate fix was needed. From altitude the coast follows the mask, so the Indian River under the
  Standard-scale runway still reads as water from orbit and as land on the ground.

## Regional flight ground imagery (2026-10-14, cx/groundlook)

- Stream one static Gulf/Caribbean colour patch (100–60°W, 10–35°N, 4096×2560,
  ~1.09 km north/south samples) from NASA GIBS Blue Marble Next Generation. This gives
  ~4.5× the linear detail of global 8k with bounded texture storage, instead of raising
  the global resolution or shipping twelve large 500 m monthly tiles. Global seasonal
  imagery remains the fallback and the distant view. The patch is a static composite.
- Natural Earth v5.1.2 urban polygons locate urban fabric; NASA Black Marble 2016 supplies
  regional night brightness. Procedural blocks/streets and vegetation are illustrative
  texture detail, not surveyed buildings or a scientific land-cover classification.
- Keep this in flight terrain shading, with no map UI, simulation elevations, coastline
  geometry or launch-site edits. No 3D city instances: they would add streaming/draw cost.
  Reuse the imagery decoder and frame-budgeted strip upload, restore and disposal paths.
- First real-GPU images rejected the initial bright, broad city grid and overexposed
  night glow. Use small filtered roofs, green suburbs and Black Marble core density;
  dim the diffuse glow and resolve narrow streets only while the footprint permits.
  Inside the regional patch, one planar canopy fetch replaces six coarse triplanar
  noise taps; retain the finer nearby normal detail and blend continuously at edges.
- The initial paired shader measurement still found a small GPU regression. Move the
  regional spherical coordinate calculation to terrain vertices, keep the global
  antimeridian-safe path outside the patch, and share the reflectance curve between
  global and regional colour. A body-fixed hemisphere guard rejects interpolated UVs
  across date-line triangles. Hidden seafloor returns before regional lookups; rural
  fragments skip roof/street arithmetic. No extra per-frame CPU work or allocation.
- Diagnostic A/B separated the remaining costs: regional imagery was unintentionally
  bringing the distant imagery water treatment onto near terrain, and procedural
  roofs/streets added fragment arithmetic. Preserve the original distance-based water
  handover (including the launch site's coarse-grid land fallback). Bake an original
  256² urban tile (2.5 KB) for roofs, yards and intermittent lamps; hardware mipmaps
  filter it instead of per-pixel grid hashes. Global coast/height data is unchanged.
- Reject regional work over water with a vertex-sampled global water mask. This keeps
  the launch plateau's close-range palette and avoids decoding/shading an unused
  regional land colour behind opaque site/water surfaces. The regional mask remains
  render-only; terrain/science/physics and the global ocean mask are not edited.
- Regional imagery fades in from 250–750 m viewing distance, preserving local pad/
  scatter detail below that range. The small urban tile uses a diffuse city glow plus
  brighter intermittent lamps; night brightness is illustrative, not calibrated radiance.
- Final packing: merge regional colour with urban density in alpha using the existing
  frame-budgeted sRGB merge pass; keep regional night light luminance in an R8 texture.
  Interior land takes one regional fetch (global colour/water is only needed at blend
  boundaries), and the night map is sampled only on the night side. This reduces
  steady regional GPU storage from about 107 MiB to 67 MiB including mipmaps. Urban
  edge coverage and core density share the alpha channel and are visual approximations.
- Final acceptance is **not met**: paired production Medium GPU medians on RTX
  3060 Ti are pad 2.415→2.453 ms, 10 km 2.131→2.253, 30 km 1.765→1.700 and orbit
  2.019→2.124. The repeated 10 km regression prevents a no-slowdown claim. Keep
  the implementation/evidence on `cx/groundlook` for the lead; do not waive the
  performance requirement or silently move the feature to a different quality.
  Method, screenshots and remaining acceptance: `docs/performance/groundlook.md`.

## Map biomes, objective targets, cities, near-surface map (2026-10-14, op/mapbiomes)

- **Biome overlay = the science rules, sampled.** `sim/science/biomeMap.ts` classifies an equirectangular grid with
  `biomeAt` at cell centres (Earth 2048×1024, ~2.6 s; other bodies 512×256, ~2 s; slope rules cost ~15 µs/sample)
  in one lazy worker (`game/biomeMaps.ts`, session cache per body and scale). Regions are 4-connected components;
  labels sit at the most interior cell (chamfer distance). Earth's launch complex disc (2.5 km) gets a region at the
  site even when no cell centre lands in it.
- **Smoothed display off Earth.** Moon/Mars/Titan/generic biomes switch on slope every few hundred metres, which
  at map scale was speckle. Those grids get a 3×3 majority filter (two passes): colours show each area's main
  biome, the legend says so, and hover runs the exact `biomeAt` at the cursor. Earth's grid is unfiltered.
- **One shader, no seams.** The overlay is a 128×64 shell at 1.003 R per body sharing one `ShaderMaterial` program
  (warmed with the map), R8 cell indices fetched from the body-fixed direction (no UV seam), bilinear-majority
  contours, derivative outlines. Objective biomes (`uMask`) pulse gold with outlines even with the overlay off.
- **Objectives.** `game/biomeObjectives.ts` lists biomes named by accepted contracts (only science contracts carry
  biomes). The generator only draws from `BIOMES` (Earth: Oceans, Shores, Grasslands, Deserts, Mountains, Ice Caps,
  Launch Complex, Forests, Rainforests, Tundra); there is **no "marsh"** biome or contract anywhere. "Show" focuses
  the body and looks down on the target region nearest the active vessel (largest otherwise).
- **Cities.** `data/earthCities.ts`, generated by `scripts/earth-cities/build.mjs` from Natural Earth populated
  places (public domain): the 400 most populous plus capitals ≥ 300k (464, 20 kB). Labels appear by rank as the
  local surface scale grows and take part in the existing label collision after body labels and markers.
- **Near-surface map camera.** Replaced on 2026-10-15 (op/mapzoom, below): the focus no longer slides to the vessel
  and the camera no longer turns to the local horizon as you zoom.
- **Map Earth imagery** follows the flight texture setting instead of always Low (2k): Medium+ now gets the bundled
  4k level (farOnly cap), ~+24 MB GPU for the map's own copy; sharing the flight renderer's 8k imagery was not
  done because the flight layer disposes it when Earth is far away.

## Regional ground review, round two (2026-10-14, cx/groundlook)

- Keep the regional BMNG colour resolution. Replace the saturated grey city overlay
  with imagery-tinted roofs and a softened Natural Earth coverage mask weighted by
  Black Marble brightness and source water/vegetation colour. The original 384 m
  repeating grid is replaced by an offline 2048px irregular parcel/street texture
  over 3072 m: variable blocks, unbuilt parcels and sparse curved arterials.
  Road lighting is intermittent and density-weighted; individual streets remain
  illustrative, not geographically surveyed. Explicit gradients filter the detail.
- Remove the vertex water-mask rejection of the regional pack: it excluded the Cape
  rural comparison entirely. Regional colour owns the close land handoff even when
  the coarse global water mask disagrees. The existing distance-based water shading
  and physical coast geometry remain unchanged. Stop the old procedural emission
  inside the covered region; its coarse grid created the detached glowing crosses.
- Bump the regional asset directory to `gulf-v2` so Cache Storage cannot serve the
  old footprint/detail under new shader semantics. No additional per-frame CPU work.
- Round-two results supersede the round-one rejection above; see the current handoff.
- Round-two shader cost: use a bounded polynomial projection in the Gulf instead of
  vertex atan/asin (Chebyshev interpolation of atan(t)/t over t² = 0..0.58² and
  asin(z + 0.38) over z = -0.26..0.24). Other directions retain spherical projection.
  A real WebGL Float32 transform-feedback check against exact spherical UVs at
  16,261 Gulf positions measured at most 0.141 m error on Standard Earth.
- Canopy detail fades from 3–10 km; local roof/street detail fades with its projected
  footprint and stops sampling once unresolved. Full regional coverage beyond
  10 km bypasses the old terrain colour/normal work that it overwrites. Keep full
  regional colour to 0.12 Earth radii, then blend out by 0.16 radii (76–102 km on
  Standard), avoiding a large band that shades both global and regional detail.
- The existing planet update supplies one allocation-free camera range weight:
  regional shading fades in at 50–150 m camera altitude, preserving pad/scatter
  material below that range, and is rejected beyond the regional distance limit.
  Per-fragment 250–750 m local-material blending remains. All requested 0.5–30 km
  views receive full camera weight. This does not alter simulation or map rendering.
- GPU acceptance uses alternating baseline/current shader pairs in a frozen production
  scene. Warm the GPU at batch throughput after each F8 window before collecting
  timer queries; otherwise initial query samples include clock ramp-up. The final
  table uses eight balanced rounds, twenty 30-draw samples per variant. Acceptance
  on RTX 3060 Ti is pad −0.23%, 10 km +1.02%, 30 km +1.20%, orbit +0.64%: within
  the requested approximately 1% / maximum 2% limits on this GPU.

- Keep three prewarmed terrain programs: original global shading at the pad, outside
  the Gulf and at orbital distance; regional detail nearby; regional colour/lights
  without local detail once every visible surface is at least 16 km away. Local
  detail fades from 10–16 km before that switch. Merely branching inside one large
  shader retained measurable pad/orbit overhead, so use existing quadtree material
  switching with no added draws or frame allocations. Hidden compile proxies carry
  the same batch/attribute configuration as terrain and own only a tiny geometry.
- Minimal flight-controller lifecycle change: context restoration restarts sliced
  warmup, including inactive regional programs. A generation token cancels stale
  warmup completion after another restoration. This prevents a later terrain switch
  from becoming the first compile after context loss.
- Include the base material among hidden warmup representatives too, so returning
  from a regional view after context restoration also reuses a compiled program.

## Water excludes city emission (2026-10-15, cx/groundlook round three)

- The integrated Orlando/Cape night glow came from the ocean shader adding the
  global Black Marble map at 60% strength to every water fragment. That term
  predates regional groundlook (`36ae7880`) and treated coarse coastal light
  spill as emissive water. Remove it; keep the existing reflected sky/sun light.
- Apply the already-computed water weight to procedural terrain streets and far
  sphere night lights too. Regional terrain glow already uses this weight. No
  new textures, samples, draws, allocations, coast geometry or daylight shading.
- Pale daylight lake fill/rims remain with regional groundlook disabled and in
  the unchanged ocean shader; disabling its seabed blend removes them. Keep that
  separate from this night emission fix. Diagnostic captures and GPU/validation
  evidence: `docs/performance/groundlook-r3.md`.

## Editing set-aside pieces (2026-10-14, feat/setaside-editing)
- **Owner ask**: a better way to edit set-aside pieces, see what is in them and rearrange them.
- **Set aside list** (staging panel, replaces the one-line count): one card per piece with its root part, part count,
  mass and part chips (grouped, ×count). Hovering a card or chip highlights it in the hall; clicking a chip picks that
  part up with what hangs from it. Buttons: Pick up (whole piece), Edit on stand, Delete (Undo toast).
- **Click in the hall now splits a piece**: clicking a set-aside part takes it and what hangs from it, the rest stays
  set aside (was: the whole piece, held by the clicked part). Matches "click: pick up with attached" on the craft; the
  piece's root still takes everything, and hover shows exactly what a click takes. Del deletes the hovered part and
  what hangs from it. Struts/fuel lines across the split are removed; split symmetry groups are broken.
- **Edit on stand** swaps a piece with the craft (`CraftEditor.swapDetached`, one undo step) so every tool works on it
  (attach, offset/rotate, re-root, inspector). The craft is set aside beside it (on the piece's side, bottoms level),
  keeping its stages and staging mode (`SetAsidePiece.craft`), and its card reads "Swap back". While the craft is set
  aside, Save and Launch are refused with a "Swap back" action: they would otherwise write or fly the piece under the
  craft's name (also while the craft is held). Picking the set-aside craft up whole keeps its mark (its staging
  then resets to automatic); attaching it to the stand merges it and clears the mark. Only one swap at a time (Edit on stand is disabled on other pieces meanwhile).
- Set-aside pieces are still not saved with the craft (unchanged).
- **Attach and settings in place (2026-10-17, feat/setaside-edit)**: owner picked "attach + settings only" over full
  in-place editing or a smoother swap. New parts and held assemblies snap to a piece's free nodes, surface-attach to it
  (symmetry included) and insert into its joints; right-click (Ctrl+click on macOS, long-press on touch, click in
  action-group mode) opens a part's settings, resources and action groups. Offset/rotate, re-root, struts/fuel lines
  and Alt-copy still need Edit on stand. Core: `CraftEditor.within(uid, fn)` runs the craft operation on the
  assembly holding `uid`, with the piece's parts standing in for the craft's, so each rule (symmetry, node
  checks, fairing refit) applies to pieces unchanged. Pieces are refitted but never staged. Uids and new symmetry
  groups are numbered across the whole hall, so attaching a piece to the craft later cannot merge unrelated groups.
  Attaching the held, set-aside craft to a piece moves the craft mark to that piece, so Swap back still brings the
  whole craft back.

## Map zoom and focus are predictable (2026-10-15, op/mapzoom)

Owner, in Zen on the Mac: zooming the map "starts panning and twirling", from orbit "the whole globe flips around",
and Focus on Earth "doesn't save when I go out of the map and back in".
- **Cause.** Two rules from op/mapbiomes keyed on zoom distance alone: below ~4 R the camera's yaw/pitch blended from
  inertial angles into the vessel's local-horizon frame, and below 3 R the follow focus slid from the body's centre to
  the vessel. From low orbit both fired while the wheel turned. Headless reproduction (`tests/map-zoom.test.ts` on
  main): a 65° camera turn in one frame. CDP Chrome on the prod build: 139° of total turn, 34° in one frame,
  azimuth −146° → +38°.
- **Rule now: zoom changes distance only, except towards the cursor.** Yaw/pitch are inertial at every zoom. When the
  camera looks at a body's centre (Earth focused, or following a vessel in orbit) the wheel zooms towards the ground
  under the cursor, like a map app: the point picked when the wheel turns stays under the cursor while the zoom eases
  (`pickSphere`/`aimAt` in `render/map/framing.ts`, two or three Newton steps a frame while easing, no allocation).
  Cursor off the globe or at the centre: a straight zoom. Revert or refine: refined. A plain revert would have lost
  the close regional view (Florida, cities, biomes); this keeps it with no automatic re-centring.
- **How close.** Body-centred views stop 0.1 R above solid ground (was 1.15 R from the centre for a focused body,
  0.12 R from a low vessel); 0.15 R above gas giants. Close in, a drag turns the globe about as fast as the ground
  under the cursor moves (rate ∝ altitude, capped at the old 0.005 rad/px), instead of sweeping hundreds of km.
  The orbit-line fade near the ground now keys on the camera's height above the reference body.
- **Kept:** the ascent view (owner's PR #6): from the pad until orbit the map centres between vessel and apoapsis,
  which is how a landed vessel gets its close regional view (Florida and its cities). It still reframes once when
  orbit is reached. One change: its opening angles looked from the north side of the orbit plane, so with the
  horizon frame gone the pad view opened with north at the bottom (Boston below Miami). `ascentAngles` now looks
  from the side away from the body's north pole and ~35° above the vessel's horizon (was ~17°), so north is up.
- **Evidence.** Driver `C:\wsp-tools\drv\mapzoom.mjs` (CDP Chrome) and `C:\wsp-tools\drv-ff\mapzoom-ff.mjs`
  (Firefox), orbit scenario, 40 wheel steps with the cursor on the globe; shots in `C:\wsp-tools\shots\mapzoom\`.
  Largest one-frame camera turn, main → branch: Chrome 34° → 0.7°, Firefox 64° → 1.6°; the ground first under the
  cursor drifts 635 → 23 px (Chrome) and 512 → 16 px (Firefox; Earth turns under the inertial camera meanwhile).
  Focus on Earth after close/reopen: null on main, kept on the branch. Regression tests: `tests/map-zoom.test.ts`
  (fails on main with a 65° one-frame turn). Per-frame cost: the horizon-frame maths is gone; while a zoom eases,
  `aimAt` adds at most 18 small trig evaluations. Not benchmarked.
- **Focus persistence.** A focus the player picks (Focus on Earth, a moon, another vessel) and its view (yaw, pitch,
  distance) now survive closing and reopening the map for the flight scene's lifetime. Not saved with the game: the
  map's camera is not part of the world snapshot, and a reload starts by following the vessel. Home (or Frame active
  orbit) returns to following the vessel, which reframes its orbit on every reopen as before. A focus that no longer
  exists (vessel gone) falls back to following.

## Earth biomes from measured land cover (2026-10-15, op/landcover)

- **Source.** Earth cover classes come from NASA MODIS MCD12Q1 v6.1 IGBP 2023 (NASA data, no restrictions), fetched as
  eight 0.025° GIBS WMS tiles and decoded exactly through the GIBS colormap (no Earthdata login needed). ESA CCI was
  avoided (CC-BY). Natural Earth 10m lakes (PD) mark lakes; the Caspian (sea in Natural Earth) is flood-filled from
  MODIS water. Inputs are pinned by URL + SHA-256 in `scripts/earth-data/cover.mjs`; a rebuild is byte-identical.
- **Florida uses USGS NLCD 2021 (public domain) inside the `CAPE_PATCH` bounds.** At 500 m MODIS calls Merritt Island
  and most Florida marsh savanna or water, so the pad had no wetlands. NLCD maps woody/emergent wetlands at 30 m;
  the ring 3 playable km from the pad is now mostly Wetlands on all three scales.
- **Grid.** 2880×1440 (0.125°, ~14 km), 4-bit classes, 2.07 MB, appended to the one Earth buffer as a third
  `EARTH_FILES` entry, so workers, SharedArrayBuffer, Node register and the server need no new plumbing (+2 MB per
  non-isolated worker, +2 MB first download; PWA precaches `*.u4`). Votes: 5×5 MODIS samples per cell, permanent
  wetlands weighted 2× (they are a mosaic with water at 500 m); latitude splits rainforest (evergreen broadleaf
  < 30°) and tundra (open shrub ≥ 55°, grass/barren ≥ 60°); boreal (savanna) woodland ≥ 50° is Forests; crops and
  urban are Grasslands. Sea cells take the nearest land class, then two 5×5 majority passes and a minimum region of
  40 cells (8 for lakes and wetlands, so Lake Okeechobee survives; tested). The first in-game globe shot with 3×3 /
  8 cells still read as forest/grassland speckle over Europe and Siberia.
- **Biome rules.** Lakes (new) > deep sea > Antarctica/peaks > 5500 m ice > Oceans > measured ice > Wetlands (new)
  > Shores > Mountains (> 2200 m) > measured class. The latitude snowline no longer makes science ice: it made the
  whole Tibetan plateau "Ice Caps"; it is now Mountains. The snowline stays as a render-only colour rule, so ground
  snow looks unchanged. Old hand-placed ellipses and latitude bands are gone.
- **Saves/contracts.** All ten previous Earth IDs keep their names and order; `Wetlands`, `Lakes` are appended, so
  archives, decay keys, onboard data and accepted contracts stay valid. Contract biome picks for a given seed change
  (list length grew); stored contracts keep their biome string. Every Earth biome is reachable (tested).
- **Terrain colour.** `earthPreset.colorAt` blends the four nearest cells' palette colours bilinearly instead of
  hard class edges (a step would be a 1.4 km straight colour edge on Standard). New Wetlands/Lakes colours are dark
  olive. Seen from altitude the imagery dominates as before.
- **Cost.** `earthCover` in-process paired: 42.6 → 42.7 ns random points, 34.9 → 33.1 ns spatially coherent; deep
  sea skips the lookup. Cross-process `biomeAt` and chunk-build runs were within noise (machine load 16–19).
  Earth biome-map build 6.3 → 5.3 s in Node.

## Flight night cities and lake rims (2026-10-15, cx/nightcity)

- Use Black Marble's mapped intensity for night-city cores and connecting light
  networks at all ranges. Remove the unrelated procedural street grid and tiled
  lamps from loaded-imagery emission. Nearby districts use a restrained exposure;
  unresolved lights gain brightness from 10 to 60 km. Regional and global shading
  share this curve and cloud attenuation. City emission uses the full sampled
  water mask, separately from the daylight distance blend: using that blend for
  night emission leaked light onto mapped shore water during the handover.
- Vary the daytime urban tile by reflecting and offsetting each neighbourhood,
  keeping one explicitly filtered fetch. Natural Earth/Black Marble coverage still
  controls density; reduce the illustrative roof overlay to preserve source colour.
  No new assets, downloads, draws or per-frame CPU work.
- The pale lake fill/rims came from mesh depths clamped to zero in the seabed blend,
  including where the imagery water mask lies over dry mesh terrain. Require
  positive physical depth for seabed/surf and fade resolved seabed detail with the
  existing near-water range. Keep coast geometry and imagery masks unchanged.
- Final acceptance covers 14 paired preview views and eight day/midnight flight
  cases. The largest Medium flight GPU increase is +0.55% on RTX 3060 Ti, with
  no measured regression above 1%; four Firefox smoke cases pass. Water pixel
  diagnostics confirm no emission on sampled lakes/coastal water. See
  [validation evidence](docs/performance/nightcity.md). Mac/Zen and sustained
  120 Hz remain unverified; source resolution limits close night detail.

## Close regional night streets (2026-10-15, cx/nightcity round two)

- The first round's close Black Marble exposure drew bright, square district
  texels. Use the existing irregular parcel texture's lamp channel, with filtered
  Black Marble intensity controlling occupancy and brightness. Darken the diffuse
  base and separate sodium road lamps from cooler parcel lights. Enlarge the night
  parcels to remain resolved at 10 km, then blend into the accepted mapped network
  over 14-16 km viewing distance. Keep the full water exclusion.
- The daylight urban polygon must not gate night detail: doing so leaves bright
  washed-out borders around otherwise dark street textures. Night occupancy uses
  the light map. These streets are illustrative, not surveyed data.
- Fully covered regional terrain at full night takes a direct ambient-plus-lamps
  path between 750 m and 16 km viewing distance. Global colour fetched for the
  water mask supplies the faint ambient base. Preserve sky light, planetshine,
  cloud attenuation and aerial haze; omit the planet-shadowed direct sun and
  daytime canopy/roof/material work. Twilight, pack boundaries, daylight and the
  far regional program keep the ordinary surface path. The night-light setting
  still disables lamps. No new texture assets, draws or per-frame CPU allocations.
- A shared day/night program added about 1.3% to the measured daytime 10 km case.
  Add a fourth prewarmed terrain variant for night, keeping the daytime shader
  free of the new work. An allocation-free camera/sun dot product selects it
  before sunset (0.08 sine solar elevation), while all surfaces within the 16 km
  detail range are still daylit. The existing warmup, restoration and disposal
  lists include it. This adds one program, not another texture or draw call.
- Defer Paris daytime tint: Natural Earth urban coverage is only packed in the
  regional Gulf asset at runtime. Global Black Marble is radiance, not a built-up
  mask; using it as one would also grey roads and non-city light sources. Adding
  a global urban asset and its loading contract is outside this focused fix.

## Worker failures and flight load (2026-10-15, op/workerfix)
- **Owner crash ("Planning worker failed" / terrain worker overlay, Zen on macOS).** The report's frames name
  `src/…` files with esbuild line numbers (no sourcemaps in prod), so the owner ran the Vite dev server. The planner
  text is the message-less `onerror` branch, which Firefox fires only when a worker *script fails to load*. Exceptions
  inside the async terrain `onmessage` become rejections and never reach `Worker.onerror` (checked in Firefox).
  Blocking `planner.worker`/`chunkWorker` in real Firefox reproduces both owner messages on main ("Planning worker
  failed", "Flight interrupted"). Why the dev server failed to serve the scripts (restart, mid-pull file, network) is
  not provable from here.
- **Recovery rather than crash.** A terrain worker error terminates that worker and rejects its requests; the quadtree
  and the far bake already retry rejections. The worker respawns with the Earth grid and every registered terrain.
  There are 3 respawns per session in total; after that, failing slots retire, and with none left the pool builds on
  the main thread (`available` is now derived). The flight shows a warning message (`wsp:worker-warning`), and the
  crash overlay no longer listens for worker errors. Request-level worker exceptions now come back with their
  request ID and stack instead of leaving a promise pending forever. A planning worker that fails to load plans
  on the main thread through the existing in-process handler; worker exceptions that carry a message are still
  reported. The crash report now includes the error message, because Firefox's `Error.stack` lists frames only.
- **Flight load: bakes no longer block chunk builds.** The pool sent chunk builds to the least-loaded worker, which
  is often the one running a multi-second far-LOD bake. A Moon bake (3.1 s, Chrome Medium) held the first Earth
  chunks and the loading screen behind it. Builds now prefer workers with no bake running, and at most n−1 workers
  bake at once, with extra bakes queued in the pool. Chrome, prod, Medium, `?flight=stock-selene`: flight ready 8.0–8.9 s → 5.3–5.6 s on a loaded box, and 4.4–5.3 s → 3.0–3.3 s in an interleaved rerun on a quiet box.
  Firefox: 21–24 s → 13–17 s.
- **Not changed, measured.** The Earth wave did not regress loads in Chrome: flight ready was ~8 s and menu ~150 ms
  warm, both before (e995b809) and after. Cold loads move 2.3 MB more (cape heights), and precache is 32.5 → 38.9 MB.
  Remaining costs:
  (a) Firefox shader warm-up, 8–15 s on the Windows box (ANGLE, no `KHR_parallel_shader_compile`). The time
  accumulates as a GPU-process backlog across ~88 programs, so per-program waits mislead.
  (b) The first-frame main-thread task (~2 s): part AO/soot bakes, which are cached per session (the `?flight=`
  shortcut pays them, while editor → launch already has them), plus LaunchSite procedural textures (~0.5 s).
  (c) The 22.4 MiB Earth grid gates the menu: ~150 ms warm, ~3 s cold over the WSL port forward.

## Fun stock craft and the stock picker (2026-10-15, op/fleetfun)
- **Six new stock designs** (`src/editor/stock/fun.ts`), each chosen to show parts no stock craft used, each flown
  headlessly in `tests/stock-fun.test.ts`. **Fizzwick Bundle**: starting parts only, six Sparkler solids around a
  Gust core, apex 444 km, the capsule comes home on its chute. **Skipjack Stunt Plane**: swept wings, elevon canards
  and tailplanes; lifts off at ~71 m/s and completes a full-stick loop entered at ~180 m/s. **Saltstreak Jet
  Dragster**: rover decks and Boulder wheels pushed by a turbofan. It ships with a 40 % thrust limiter: top speed is
  85 m/s, and it stops 1.45 km after the start, inside the 2.5 km runway. At full thrust it passes 175 m/s and
  breaks up. That is the player's dare, and the tip says how to raise the limit. **Trekker Field Lab**: three decks
  on six Boulder wheels with every surface instrument. Deck-panel outriggers widen the track from 1.5 m to 2.5 m;
  with the deck's own track it rolled over in a 10 m/s turn. **Packmule Freighter**: twin turbofans podded under the
  wings and a cargo bay holding a fuel-cell rover on a side latch. Action group 1 opens the bay. It lifts off at
  ~97 m/s, and the dropped rover drives out on all four wheels. **Cricket Hopper**: radial Rill engines, legs and
  lamps; it hovers, drifts and lands upright.
- **Rejected designs.** The Sandpiper buggy put its cockpit's centre of mass ahead of the front axle and flipped
  under braking. A Skipjack taildragger on skid gear nosed over: the thrust line was ~1 m above the skids. Both are
  documented here so nobody retries them. The skid gear and the delta wing are still not showcased.
- **Wheel drive top speed.** Rover wheels pushed with constant force, so six Boulders reached 79 m/s in 15 s and
  rolled over on braking. `WheelModule.maxDriveSpeed` is optional: motor force fades linearly to zero at that roll
  speed, and driving against the roll keeps full force. Boulder is 20 m/s and Pebble 12 m/s. Moonmoth uses Pebble,
  and its drive test (> 0.3 m/s) is unchanged. Gear, jets and every other wheel are untouched.
- **Picker metadata.** `StockCraft` gains optional `category` (`first` / `orbit` / `worlds` / `aircraft` / `fun`),
  `tags` and `tip`. `tags` lists part ids, which the pickers show by catalogue name; free text also works. The
  original designs get theirs from a `STOCK_GUIDE` table in `stockCrafts.ts`; new entries set the fields inline.
  `stock/guide.ts` derives a category when one is missing: SPH → aircraft, a non-Earth launch body → worlds, otherwise
  orbit. It falls back to the three costliest non-tank parts for features. It names the research nodes that still
  lock a design, in the format "Research A, B and 2 more". A test requires every stock craft to have a tip, and
  every part id in its tags to be on the craft.
- **Craft library.** Stock cards are grouped by role under headings, with filter chips (All, First flights, Orbit &
  stations, Moon & planets, Aircraft & rovers, Just for fun). Each card shows "Features" and "Try this" lines, and
  locked cards show "Locked · Research …" instead of a count of locked part types. Search also matches features,
  tips and group names. **Launch picker.** Your own vehicles come first, then stock rows under the same headings, each
  with its tip and features. A research-locked stock row names the research nodes instead of the first locked part.
- **Picker cost (production, Chrome CDP, career, median of 5 opens, click to first frame with cards).** Library:
  71 ms (22 cards) → 75 ms (28 cards). Launch picker: 38 → 45 ms. First opens: 151 → 158 ms and 386 → 378 ms
  (lazy chunk). Firefox after: library ~91 ms, launch picker ~65–81 ms. Stock craft are still built on open, which
  costs ~2 ms per craft in Node. Grouping adds no per-frame work, and thumbnails still use the idle queue.
- **Builder pitfall.** `CraftEditor.craft` returns a copy, so mutating `b.part(uid)` or `b.ed.craft.parts` is lost.
  The `p.stage = …` loops in `realDelivery` and the challenging Selene are no-ops. They are harmless today: the depth
  stager already puts those boosters in their engines' stage (checked). To change a part, use `b.stages`/`b.resources`
  or patch the finished craft, as `buildSaltstreak` does for its thrust limiter.

## Stock fleet: launchers and spacecraft (2026-10-15, op/fleetspace)
- **Seven new designs, eight picker entries** (`src/editor/stock/space.ts`, registered by `spaceStock()` at the end of
  STOCK_CRAFTS; research-gated, original names). Each shows hardware no stock craft used before and is flown headlessly
  in `tests/stock-fleetspace.test.ts`: Pipit Satellite Launcher (first satellite in a Clamshell 1 fairing, Sparkler
  strap-ons with Spire 0 caps, Mistral upper, Candle kick motor; orbit plus 1.5× the Moon transfer), Lodestar Ion
  Explorer (Whisper drive, xenon bottles, Sunwing arrays on an open truss in a Clamshell 2 fairing; 10.5 km/s ion Δv),
  Cinderbloom Venus Lander (Kiln probe and shell only; reaches Venus, enters at 3.4 km/s, lands at ~8.5 m/s without
  parachutes), Lamplighter Lunar Hopper (crewed; twin Rill radials, ladder, lamps, seismic sensor; lands, hops >200 m,
  lands again and returns on a re-entry periapsis), Hopscotch Landing Demonstrator (Boreal methalox on Colossus legs;
  Challenging and Real only: Standard already has fleetfun's Cricket Hopper, the larger scales had no vertical lander), Duskwing Mars Orbiter (Challenging; Crossbill
  quad coupler with four Boreals, four Reed solids, Bastion avionics; Mars capture with 1.5+ km/s left and a verified
  aerobraking pass) and Keystone Power Module (Real; Furnace solids, three Foehns in the Cradle interstage, Petal 500
  fairing). Showcased parts: 94 → 134 of 173 on this branch.
- **Name clash avoided:** fleetfun's branch uses `stock-cricket` for its hover rig, so the satellite launcher is Pipit.
- **Picker metadata** (`category`/`tags`/`tip`) is set inline on these entries; Gossamer and Beaconseed list `fairing-2`.
- **Design rules learned the hard way:** a fairing must hang off a ≥1.25 m joint (a 0.625 m ring broke at max-Q);
  a bulbous fairing over a narrower upper stage flips at Mach 1 (Lodestar needed a full-width 2.5 m stack); a bell engine
  stacked straight between two 2.5 m barrels gets a smooth automatic skirt, so no hourglass adapters; a long lander
  needs its own reaction wheel or the landing autopilot hovers for minutes chasing its site; Venus crushes every part
  but the Kiln probe and shell, so the shield separator is mounted inverted and leaves with the shield.
- **Existing designs:** Gossamer (its own Ringrunner-shaped stack; Ringrunner itself is byte-identical) and Beaconseed
  now launch their dishes/relays in a Clamshell 2 fairing; both still reach orbit, Gossamer with 2.3× its Saturn departure.
  Other stock rockets looked sound in editor/pad shots and are unchanged.
- **Sim/editor fixes the ion probe exposed:** the stage Δv readout treats massless propellant (electric charge) as
  resupplied, so ion stages show their xenon-limited Δv instead of ~2 m/s; the editor's "no fuel" check accepts
  vessel-wide resources (xenon, monopropellant, charge) from any part, not just ancestors; an engine short only of
  electric charge keeps running at whatever the supply allows instead of shutting down permanently (an ion drive in
  Earth's shadow now pauses and resumes in sunlight). Engines that run out of a massful propellant flame out as before.
- **Picker cost.** Building every stock craft costs ~2 ms per design (Node), and the library rebuilt all of them on
  every open. It now builds them (with summaries, groups and features) once per scale per session; loading copies the
  craft (the editor deserializes it, merging clones its parts), so cached designs stay pristine. Craft library, CDP
  Chrome, prod, Standard, 4 opens × 3 interleaved runs: main (36 cards) first open 126–175 ms, reopen 58–92 ms; this
  branch (44 cards) first open 160–162 ms, reopen 9–16 ms. The hub launch picker still builds its scale's stock on
  open (this branch adds four Standard rows there, ~8 ms); its craft goes straight to flight, so it is not cached here.

## Shipping automation (2026-10-15, op/ship)

- CI pins Node 24.14.1 through `.nvmrc`, caches npm downloads, and checks lint,
  types, the full Vitest suite and the production build on pushes and pull requests.
  Two test workers bound memory use on GitHub runners and match local validation.
  Main builds retain the checked `dist` artifact for seven days.
- Deployment consumes the successful main CI artifact. A separate configuration
  gate checks only whether both secrets exist, so a new repository remains green
  before owner setup. No PR code receives deployment credentials; PR previews are
  deferred. Cloudflare project/token/secrets and the first production publish
  remain explicit owner steps in `docs/DEPLOY.md`.
- Production manifests omit optional imagery levels whose monthly tiles are not
  present, before PWA precache hashing. Ultra then selects the highest packaged
  level without requesting missing 16k files. Local builds containing the complete
  optional pack retain it. This adds build-time work only.
- Pages headers keep hashed assets immutable and revalidate entry points and Earth
  assets. A real 404 page and root-only PWA navigation fallback preserve missing
  asset errors and unknown-path 404s. CI enforces 25 MiB/file and 20,000 files.
- Preserve the entire pre-shipping PROGRESS.md byte-for-byte as the October archive;
  replace it with a short current entry point and dated wave summaries. Catalog
  counts come from exported code, not old progress reports. Current limitations
  remain visible rather than being hidden by the shipping narrative.
- Ignore Wrangler's generated local state in git and ESLint; local Pages emulation
  creates generated middleware under `.wrangler/` that is not project source.

## Map and flight state ownership (2026-10-15, op/split2)

- Replace round one's owner-bound method split with a smaller set of collaborators:
  flight lighting/shadow resources, camera continuity/tower state, map line caches,
  map marker/pin pools, and shared map coordinate projection. Dependencies are explicit;
  no new owner mirror type, double cast or owner-bound free function is introduced.
- Keep simulation/render ordering and the coupled map drag/gizmo/zoom state in their
  owners. Marker layout still follows body labels and node HUD reservations, then
  surface labels. Preserve public imports and commands, including the docking-mode
  fix already on main; leave existing assist/audio/scenario/telemetry bridges alone.
- This is a smaller split: both owners remain about 1,400 lines. Do not chase a file
  limit by recreating an unrestricted controller context. Per-frame data remains
  reused; the lighting collaborator also reuses its sun-direction vector. Module
  responsibilities, precise line delta, validation and limits live in
  [the split report](docs/performance/split.md).

## Veteran audit 2 and playtest kit (2026-10-15, op/audit2)
- Report only: `docs/audits/2026-10-15-veteran-audit-2.md` re-checks every 2026-10-07 item and ranks a new top 15; `docs/PLAYTEST.md` is the one-page guide and feedback form for outside players. No game code changed.
- Evidence: real-GPU runs (CDP Chrome, Firefox spot check); screenshots stay outside git in `C:\wsp-tools\shots\audit2\`, logs in `~/.t3/projects/wsp-traces/audit2/`. Docking was not verified hands-on (scripted approach failed) and sound was not listened to.

## Career past the Moon: Venus and Mars (2026-10-15, op/career2)
- **Petrel Planetary Probe** (`src/editor/stock/probes.ts`; `stock-petrel`, `-challenging`, `-real`). Before it, no
  stock craft could return science from Mars or Venus on any scale below 640–1,170 science of research: Tern's Thread
  aerial reaches 2 Gm (the Moon, not the planets), Cinderbloom's Lattice dish leaves with its cruise stage, Duskwing
  (Challenging) needs 1,170, Real had nothing. Petrel = the Tern bus with an Arcwatch dish (Earth link 200 Gm) on the
  scale's Meridian launcher; the Wisp kick stage stays aboard for corrections and capture. Research: the scale orbiter,
  Remote Navigation and Long Range Telemetry (Standard 200, Challenging/Real 450). Fits level-1 pad and hall on every
  scale. The Real variant carries a second kick tank and a longer upper stage (+0.8 km/s past orbit) so it captures at
  Venus; a Real Mars capture still needs ~1.35–1.7 km/s it lacks, and the Arcwatch reaches Real Mars only near close
  approach. A Horizon dish costs the small probe 0.5–0.8 km/s: Real Mars orbit is left to player designs.
- **Escape burns keep their guidance** (`autopilot.ts`, `GUIDE_MAX_ANGLE_ESCAPE` 150°). The node executor aimed its
  Lambert guidance up to 175° around the planned orbit; on an escape hyperbola with a departure node before periapsis
  that point is nearly opposite the burn, and the small out-of-plane offset of a plane-change burn flipped the Lambert
  plane: a 1.4 km/s Venus departure (Flight assist → Execute next node, or headless) stopped after 359 m/s. Escape plans
  now aim at most 150° ahead; elliptical plans (Moon transfers) are unchanged.
- **"Go now" interplanetary plans cost what the options list says** (`interplanetary.ts`). Planning the next-orbit
  option scored each grid cell by the cheapest ejection within ±half an orbit of its date, partly in the past, then
  searched the burn time only near that date: the list priced "now" at 2.2 km/s and the plan came out at 3.6–5.4 km/s
  depending on the minute (and the planner's own default was sometimes that plan). Both now use the reachable next orbit.
- **Course corrections from solar orbit keep the periapsis above the air** (`planning/arrival.ts`). "Transfer → Mars"
  while cruising (the planner's route for a mid-course fix) aimed at half the atmosphere height (31 km at Standard
  Mars, inside the air); it now uses the departure planner's safe arrival (max of 0.1 R, 2 × atmosphere height, 30 km).
  Entry trim stays the deliberate way into the air, and arrivals up to 2.5 × the atmosphere height now qualify for it
  (`findEntry`; was 2 ×, exactly the planner's default Venus arrival, so the button came and went with rounding).
- **Kiln probe has a hull antenna** (`fixed` antenna module: never stows, never torn; 40 % transmission, 2 Gm rating,
  126 Gm to a ground station) and the shell's 18 m/s crash rating (it inherited the 10 m/s bus rating and broke on
  11 m/s highland touchdowns). Without the antenna the Cinderbloom's lander could neither run nor send an experiment
  once the cruise stage left. `retractableModule` replaces the antenna/array checks in tweaks, deployables and stock
  action groups.
- **Milestones** (`game/science.ts`, now a table): first Venus / Mars arrival +60 science and +60 k cr, first Venus /
  Mars landing +80 and +50 k (credits × the D-016 multiplier), next to the Moon (35/40 k, 50/30 k) and Saturn (150/100 k).
- **Planet commissions.** New readiness `planets` = first Moon arrival + Remote Navigation + Long Range Telemetry (what
  the Petrel needs). Then half the batches offer "Enter the Venus / Mars sphere of influence" (flyby, factor 5) instead
  of the expedition, and orbit offers can name Venus or Mars. Surface expeditions and field surveys stay on the Moon
  until the advanced tier (no crewed "return from Mars" for a probe program). Venus joins the advanced bodies. Draws for
  programs without planet readiness are unchanged (1,080 seed/batch/readiness combinations compared with main).
  The offer key gains a `p` suffix only when planets are ready, so existing desks are not reshuffled.
- **Hub Next goal after the Moon landing:** "Send a probe to Mars" / "… to Venus" (the Petrel, its research, how to fly
  it), ordered by whichever launch season comes first, with "Next Venus launch season in about N days: time warp in
  Fleet Tracking"; then "Land on Venus" (Cinderbloom, Standard only); then "Explore the outer planets". Seasons come from
  `sim/orbit/season.ts` (Hohmann phase angle, then a 25 × 9 Lambert scan weighted like the planner; 2–10 ms, computed
  on hub render at most once per program day, never per frame). Within ±1–3 weeks of the map planner's window.
- **Playthrough script.** Facility investing keeps the next planned launch (and its upgrade) in reserve: the Standard
  route had bought Mission Control 3 and could not pay for the Selene. The free return is retried after 12 h when the
  planner finds none (about 1 in 8 parking orbits on Challenging). Planet phase in `scripts/career/beyond.ts`, legs in
  `planets.ts`; it waits for a link before surveying (the Sun or the planet can block it for weeks).
- **Not changed (owner's call, see report):** Real Mars capture/hardware; the Venus lander's landing side (the stock
  approach brought it down on the hemisphere facing away from Earth: no link in descent or on the ground, and its heat
  reserve ends a few minutes after touchdown); a course-correction button (the worker's `correction` operation has no
  UI; "Transfer → planet" while cruising works but takes ~14 s); the Real Moon grind before the expedition.

## Playtest planner blockers (2026-10-15, op/plannerfix)

- **Departure recommendation:** ★ is the earliest departure within 5% of the minimum total departure + capture Δv, rather than the absolute cheapest. This avoids waiting days for a 3% saving; a substantially cheaper later window can still win. The tooltip states the rule. The other rows remain selectable and retain their cost order.
- **Low parking-orbit warp:** a packed Keplerian conic whose periapsis clears both atmosphere and the body's maximum terrain height permits every rails rate, including from the launch assist's 82 km orbit. Read only the existing packed elements (one scalar periapsis calculation, no prediction/allocation); the first packing frame still uses the conservative altitude limit. Unproven paths and precise gravity retain the old clearance limits. Existing rails events still interrupt at SOI change and stop before atmosphere/terrain; alarms still bound the step. Tests exercise seven days through the actual warp-to and Execute-node drivers plus the existing atmosphere/terrain safety cases.
- **Direct entry budget:** departure estimates set capture Δv to zero when the requested destination periapsis is inside its atmosphere. The installed plan checks its refined periapsis again before showing the budget, so an estimate cannot add a fictitious burn to an entry plan. Rows and the plan card say “direct entry”; above-atmosphere and airless arrivals retain capture estimates. This describes the planned path, not a promise of surviving entry. Interplanetary defaults already target above the atmosphere and are unchanged; no career2 interplanetary hunks were edited.
- **Planner space and framing:** destination select uses native Planets and moons / Small bodies groups. Departure headers wrap onto their own line, above the tool buttons, so the target name remains readable in the 262 px column. While departures exist the planner reserves up to 540 px (bounded by viewport height and the existing navball/SAS clearance); the staging list already scrolls. A successfully installed plan selects its node and opens the overview exactly once, including plans from the chart. Overview uses the common primary for Moon return and planet-to-planet routes; no timer or per-frame camera rule is added. This supersedes the earlier explicit-overview-only decision for new plans; manual framing remains available afterward.
- **Editor Δv and footer:** move the primary Δv readout outside the clipping tool row, beside Launch, with a non-shrinking slot. Secondary readouts keep their existing responsive wrapping; the name field gives back 50 px at medium widths, including room for the career launch price. The bottom hint bar wraps between fixed side-panel margins rather than spanning the window. CDP Chrome at 1600 / 1470 / 1280 px shows the full 4,140 m/s readout with at least 10 px before Launch and 21 px between hints and the Total Δv footer. No new event listener, observer or frame-loop work.
- **Browser evidence (RTX 3060 Ti, CDP Chrome, Medium):** `C:\wsp-tools\shots\plannerfix\` and drivers `C:\wsp-tools\drv\plannerfix{,-extra}.mjs`. Baseline 82 km Warp-to advanced 474.8 simulated seconds in 10.29 real seconds at 50× (seven days projects to 3.64 h; not waited in full). Fixed: seven days completed in 5.33 s, within 0.48 simulated seconds of the stop. Live Execute-node: seven-day wait + alignment + 20 m/s burn in 45.93 s, 1,000,000× peak, result 0.2 m/s off plan. Return plan at 19.7 km Earth Pe: budget 236+992 → 236 m/s, “Earth direct entry”. Planner height 399 → 538 px; all four departures visible before planning at 1470 px. Six career editor assertions (Firstlight/empty × 1600/1470/1280) pass without clipped controls or footer overlap. Packed `warpContext` median 0.092 → 0.148 µs/call (5 × 100k calls); draws 55 → 55. Overall CPU/GPU samples vary on this shared machine and do not establish a frame-time change; M-series/Zen/120 Hz remain unverified.
- **Final checks:** `npm run lint`, `npx tsc --noEmit`, `npx vitest run --maxWorkers=2` (215 files, 2,009 tests passed, one skipped, 559 s), and `npm run build` pass. `git merge main` is already up to date. Full test/build logs and browser JSON/drivers are in `~/.t3/projects/wsp-traces/plannerfix/`; preview stopped. No PROGRESS.md changes, pushes or main merges.

## Playtest blockers: chutes, alarms, darkness, mission clock (2026-10-15, op/flightfix)

- **Capsules are blunt bodies with or without a heat shield** (audit 2 item 1). A Lantern I or Harbor III whose
  base leads now gets the same blunt-face trim as a heat shield (`PartDef.bluntBase`, `aero.ts bluntFace`), at the
  pod's own axial Cd (0.9 / 0.95, the shield is 1.2), so it falls a little faster than a shielded pod. Reason: a real
  capsule's base is the aeroshell whether or not ablator is bonded to it; the old model made the bare pod tumble
  apex-first at 40–60 kPa terminal dynamic pressure, so its 25 kPa chute never opened. Chute ratings, reefing and
  the cut threshold are unchanged, so a high-q semi-deploy (≈37 g on opening at 60 kPa) was rejected. Measured
  (`scripts/career/bare-pod.ts`, straight up to ~110 km, everything staged on the way down): SAS retrograde
  247 m/s crew lost → 6.9 m/s recovered (chute semi at 3.9 km, full at 1 km); SAS off 291 → 6.9 m/s; SAS prograde
  still lost (294 m/s; holding prograde fights the trim). A shielded pod is unchanged to the printed digit (its
  base is covered by the shield), and `scripts/career/playthrough.ts` output is byte-identical to main.
- **Pre-flight descent check** (`editor/descent.ts`, item 1a). The piece left after every stage fires that carries
  the parachutes is dropped from the highest point the craft could reach flown straight up (vacuum Δv less gravity
  loss, capped at 1.5 atmosphere heights). Its attitude comes from the sim's own aero forces: base first if that is
  statically stable (capsules), else apex first. A 1-D fall with the `updateParachutes` opening rules predicts the
  splashdown; above 20 m/s the editor warns with the chute rating, free-fall speed, opening height and impact
  speed. It matches flight: bare first rocket 6.9 m/s (flown 6.9), Kestrel 7.6 (flown 7.6); before the trim fix
  it predicted ≈330 m/s (flown 247–315). No stock craft warns except Cricket Hopper, which really would hit at
  ≈280 m/s if flown high. The launch planet's scaled air reaches the worker from `EditorSession.homeAir()`.
  Cost: +3–9 ms per edit in the pre-flight worker.
- **Crew g note** (item 6): a capsule or cockpit stage above 6 g at burnout gets a *note*, listed in Pre-flight
  without counting toward "to review" or opening the panel (Kestrel 8.2 g, the hand-built first rocket 10.4 g,
  Homeward 9.3 g would otherwise nag on stock designs). Passenger cabins (`controllable: false`) are excluded.
- **G-load lamp:** red "G-LOAD" now starts at 10 g (was 9), the entry corridor's steep edge; amber "HIGH G" stays
  at 6 g, and both add "· THROTTLE DOWN" while the engines are thrusting. Nothing in the sim harms crew by g, so
  a normal first ascent (≈9.7 g at burnout) reads amber with the remedy instead of red. The g-meter shares the
  thresholds (`alerts.ts G_WARN/G_BAD`).
- **Parachute lamp and SINK RATE** (items 4 and 6). A CHUTE lamp next to GEAR shows stowed / ARM / WAIT / SEMI /
  OPEN / CUT, and an amber "CHUTE WAITING · TOO FAST 48 / 25 kPa" caution names the reason an armed chute stays
  shut (enough air, airflow above its rating). Deployed canopies count as braking: when their fully open descent
  rate (√(2mg / ρ·ΣCdA) at the current air density) is ≤ 12 m/s the SINK RATE / TERRAIN cautions are suppressed.
  Computed in the 10 Hz telemetry pass (one loop over parts); no per-frame work.
- **Land here shows day or night at the touchdown** (item 2). `game/landingLight.ts` predicts where the Land
  assist's own deorbit (retrograde to `DEORBIT_PERIAPSIS`, now shared with `landingController`) meets the datum,
  analytically on the post-burn conic, and the Sun's elevation there. The Flight assist app shows "Touchdown: night ·
  Sun −46°" and, when dark, "Wait 6m 43s, land in daylight": the Land program coasts on rails until a descent
  started then touches down with the Sun ≈ 15° (it lands ≈5° short of the coast's crossing, toward the night: measured 11.7°), then lands. The search samples 96 deorbit start times over one
  orbit (≈1 ms). It runs only while the app is open (1 Hz poll from the panel), never per frame. Measured against
  the real assist from four orbit phases: 2.0–3.4° from the actual touchdown, Sun elevation within 3.4°. Not
  done: Earthshine or a brighter night ambient on airless bodies (the audit's 2b, M-sized render work).
- **Night-side tip:** below 3 km over ground where the Sun is below the horizon, with night vision off, one message
  per descent: "Night side: press F7 for night vision (or C for the lights, if lamps are fitted and off)". Checked in
  the 10 Hz telemetry pass only under 3 km (one Sun-elevation dot product).
- **Small details (item 9).** (a) Mission clock: rovers (wheels, no wings) and EVA astronauts never "launch", so
  their MET runs from rollout / leaving the hatch (the flight record's start) instead of "pre-launch"; rockets and
  aircraft keep the liftoff clock, so it never jumps back. (b) Only a vessel with a command part (crew or probe core)
  counts as landing: the Kestrel's spent tank and engine splashed down first and completed the Earth test flight's
  surface objective with the capsule still 2.3 km up. (c) The debrief leaves out "Max altitude" once the flight left
  the launch body's sphere of influence: the recorder's maximum mixes bodies (37.5 Mm was the distance from Earth on
  the way to the Moon); "Furthest" already says where the craft went. (d) The map's landing-prediction toggle is
  hidden in a stable orbit (periapsis above air and terrain), where there is nothing to predict.

## RCS translation pad (2026-10-16, op/rcspad)

- Add a flight app, “RCS translation”, opened by the toolbar or the rebindable Shift+R shortcut. It uses the existing draggable/resizable app window, session position/size persistence and Escape ownership. First docking opens it automatically; closing it by the toolbar, shortcut, close button or Escape disables `autoShowRcsPad` in persisted settings. Gameplay settings can re-enable that prompt.
- The cross shows craft-relative Up/Down/Left/Right, with separate Forward/Back controls. Labels subscribe to the live bindings; held physical keys and pad presses share their highlights. RCS and FINE switches use the existing power/control state, including the keyboard's 35% precision authority and input smoothing. Directions describe the craft axes, even when docking from a side-mounted port.
- Keep pad holds separate from physical keys in `FlightInput`, then combine them before the existing translation-axis calculation. Pointer capture handles mouse/touch/pen; pointerup/cancel/lost capture, blur, disabled controls, panel removal, pause and EVA clear pad holds. Releasing a pointer leaves a physical key held. Button Space/Enter activation consumes those events so it cannot stage the vessel. No simulation, controller frame-loop or telemetry changes, and no new per-frame allocations.
- Verification: `tests/rcs-pad.test.ts` checks six axes, binding labels, rebound/unbound keys, precision, simultaneous key/pointer intent and cancellation. `scripts/rcs-pad-browser.mjs` connects to existing Windows Chrome CDP for real pointer, touch, pen, keyboard, cancellation, settings/dismissal, window layout and GPU screenshots; artifacts belong outside git. M-series/Zen/120 Hz remain owner-side checks.
- Real-GPU evidence (RTX 3060 Ti, CDP Chrome, Medium, 1470 × 920): all 35 browser assertions passed, zero page errors; mouse/capture release, pointercancel, touch cancel, pen, blur, Space without staging, live rebinding and reload dismissal all verified. Default and floated screenshots: `C:\wsp-tools\shots\rcspad\{docked,docking}-1470.png`; floated pad x=887–1173, docking right edge=764, navball right edge=550 (no overlap). Five alternating 2.2 s closed/open samples: 61 → 61 draws; CPU median 3.186 → 3.208 ms (ranges 2.960–4.136 / 3.086–4.196); GPU 1.341 → 1.299 ms (1.155–1.429 / 1.092–1.345). Overlapping ranges establish no measurable change on this shared host; the browser paced at ~16.7 ms and does not verify 120 Hz. Seven interleaved 100k-call Node input samples: 10.651 → 10.591 µs/update, overlapping 9.241–11.500 / 9.569–16.009 ranges, zero output errors; separate CPU profile puts the work in binding/axis evaluation. Drivers, raw samples, profile and check logs: `~/.t3/projects/wsp-traces/rcspad/`. Preview stopped; no browser profile created.

- Final checks: lint, typecheck and build pass. The initial monolithic Vitest run was terminated with signal 143 before its summary; four sequential two-worker shards then passed all 220 files (2,040 passed, one skipped). After merging main at `44e71255`, lint/types/build and 62 relevant input/settings/docking/station tests pass. The fresh merged-build GPU run passes 36 browser assertions with zero page errors, including pad input cancelling Auto-dock and preserving manual translation. Five adjacent closed/open sample medians are CPU 1.672/1.548 ms and GPU 1.289/1.279 ms, with overlapping CPU ranges; median draws are 61/61, with one open-panel endpoint sample at 113 draws (transient not attributed by this measurement). This remains an inconclusive frame-cost comparison, not a performance guarantee. Current screenshot paths above now show the merged build; raw results are `integrated-browser-results.json`. Preview stopped, no PROGRESS.md edits, pushes or merges to main.

- Final base refresh also merges ship-contact main `bd8d553f` without source conflicts. On that combined branch, lint (79 sim modules), typecheck, build and 77 tests across input/settings/docking/station/ship-contact pass. The complete 2,040-test shard run preceded the base refresh; the 36-assertion browser run includes docking assist and preceded the ship-contact merge. No requested feature work remains; Apple/Zen/120 Hz validation remains unverified.

## Port alignment and RCS docking assist (2026-10-16, op/dockassist)

- `portAlign` SAS faces the controlling port opposite the selected target port and matches port-up for roll. Selecting the mode automatically sends the existing `control` command for the chosen own port (or the controlling/nearest compatible free port). This reuses the established side-port body-frame rebase; ordinary Target SAS retains its line-of-sight meaning. The original twin-collar glyph is disabled with a reason unless both ends have free ports.
- Auto-dock is an ordinary Flight assist program with 10 Hz guidance at 1×: stop relative motion, align, acquire a standoff beyond the vessels' bounding radii, then close at at most 0.35 m/s (0.12 m/s inside 10 m). RCS commands use the fitted nozzles' signed translation authority, enabled-axis settings, actual mass and differential gravity; resource draw and latching remain entirely in the existing sim. The program needs translation in all six directions. The existing magnetic capture field takes over inside its normal envelope.
- Availability is an explicitly selected target port within 2 km and at most 5 m/s relative speed: this is a final-approach assist, not an orbital rendezvous planner. Target spin above 0.01 rad/s, mismatched/rearming/unavailable ports, depleted propellant, missing translation axes or changing targets abort with reasons. The 30-minute simulated timeout bounds underpowered/uncontrollable attempts. Manual flight inputs, translation, throttle, SAS/RCS choices, staging and part commands cancel through the existing driver, preserving the pilot command.
- Headless side-port owner-state test: 65 m separation, 25/14 m lateral offset, 53° and 0.5 m/s docks in 136.10 s using 12.6409 kg monopropellant. The 500 m case docks in 425.20 s using 13.8128 kg. Pure alignment enters the 15° capture angle in 1.56 s; its maximum remaining error after 15 s is 0.0011°. Real-GPU verification and full checks are recorded after completion below.
- GPU evidence: CDP Chrome on RTX 3060 Ti, Medium, 1470×900, tutorial docking lesson: the normal Flight assist driver latched the two 15-part Tenders into one 30-part vessel in about 155 simulated seconds, using 5.9301 kg monopropellant. Screenshots: `C:\wsp-tools\shots\dockassist\01-before.png`, `02-Lining-up.png`, `02-Closing.png`, `03-docked.png`. A fresh final-build run (`04-final-controls.png`, `05-manual-cancel.png`, `final.json`) verifies manual port alignment, automatic SAS/RCS indicators and actual L-key cancellation with no page exceptions. The first driver's extra restart probe clicked before the new target telemetry had settled and timed out; the separate fresh-state check passes. HTTP-preview Chrome emits its expected untrustworthy-origin COOP warning.
- Cost evidence (one live docking run, shared machine): 9,286 program-update calls took 109.8 ms in total (11.82 µs/call); five adjacent five-second windows have median 12.42 µs/call, range 8.56–13.77. These include cached calls between actual 10 Hz guidance samples. Timer granularity and concurrent test jobs limit the measurement; this is an observed controller cost, not a platform speedup or a 120 Hz guarantee. Before/early-approach draws stay at 61; early approach CPU averages 3.24–3.98 ms/frame and GPU 1.05–1.10 ms. The latch changes geometry (53 draws afterward), so before/after total frame time is not a paired performance comparison. Manual port-frame sampling also uses the existing 10 Hz telemetry cadence and cached frame references between samples. M-series/Zen/Firefox/120 Hz remain unverified.
- Final checks pass: `npm run lint`, `npx tsc --noEmit`, `npx vitest run --maxWorkers=2` (220 files, 2,046 passed, one skipped; 899.21 s with concurrent worktree suites), and `npm run build`. Focused follow-ups pass all 11 docking tests plus multiplayer protocol and assist hand-back tests. Logs are in `~/.t3/projects/wsp-traces/dockassist/`. `git merge main` is up to date; no PROGRESS.md edits, pushes or main merges. Preview port 5871 is stopped; the CDP contexts are closed and no browser profile directories were created.

## Loaded vessel contact (2026-10-16, op/shipcontact)

- Resolve loaded non-EVA vessels after their rigid integration and before the docking field. Reject vessel spheres,
  then part spheres, then use SAT over the existing box / octagonal frustum hull points (face and edge-cross-edge
  axes). Work in float64 relative to one COM; never form heliocentric hull vertices. Equal/opposite impulses share
  one contact point and include both inertias; restitution is 0.05, friction 0.35, recovery is 15% of penetration
  beyond 2 mm per step, capped at 0.5 m/s. This is discrete low-speed contact, without new crash destruction.
- Only free, same-size port pairs inside the existing capture distance/angle/speed envelope bypass contact. Other
  hulls still block them. Disarmed facing port pairs can drift apart. World undocking and staging also register
  sibling separation grace until their bounding spheres part once: split hardware can inherit overlapping coarse
  bounds (notably the Packmule rover beside its carrier's gear). Grace is transient, pair-specific and does not
  suppress collisions with other vessels. Open cargo bays omit their filled-volume proxy; deployed door/rail
  geometry is not modeled by this solver. Other parts retain their catalogue collision geometry.
- Shape hulls cache once; vectors, scalar slots and the World's filtered vessel array are reused. Scalar results
  pass through a Float64Array to avoid V8 number boxing. Node heap sampling after 20k warmup calls found no sampled
  solver allocation over 10k calls with overlapping 15-part Tenders (512-byte sampling interval).
- Contact tests cover linear/angular momentum, rotated boxes/frusta, orbital precision, distant rejection,
  penetration recovery, aligned 0.3 m/s docking, a 53-degree bump, undocking, re-contact after sibling clearance,
  open-bay payload release and the World hook. A separate checkout combined dockassist's implementation with
  collision: its latest eleven tests passed, including side-port auto-docking from 65 m and 500 m.
- Real GPU evidence: CDP Chrome / RTX 3060 Ti, Medium, 1470 x 900, tutorial docking scene. A scripted 53-degree
  0.3 m/s nudge bumps at about 0.5 s; relative speed becomes 0.124 m/s and the faces part without merging.
  Screenshots/trace: `C:\wsp-tools\shots\shipcontact\`; logs/profiles: `~/.t3/projects/wsp-traces/shipcontact/`.
  These measurements do not establish M-series, Zen/Firefox or 120 Hz performance.
- Performance (`scripts/bench/vessel-contact.ts`, Node 24, busy 12-core WSL host, nine samples): active craft
  plus 0 / 1 / 2 neighbours at 60 m spacing costs 11 / 40 / 156 ns per solver call (ranges 8-39 / 26-72 / 90-270 ns).
  One box-face normal/friction impulse costs 3.36 us (2.24-3.80); deeply overlapping 15-part Tenders cost 0.65 ms
  (0.58-0.99). A separate CPU profile identifies SAT axis projection as the contact stress limiter. Full World.tick
  physics with those separated fleets costs 213 / 364 / 470 us per step (ranges 188-446 / 263-379 / 444-616 us).
  Solver microbenchmarks exclude fleet collection and existing integration/docking; no whole-frame speedup is claimed.
- Checks before the final main merge pass: `npm run lint`, `npx tsc --noEmit`, `npx vitest run --maxWorkers=2` (220 files;
  2,051 tests passed, one skipped; 623 s) and `npm run build`. The final main merge adds dockassist; combined tests are recorded below. Preview stopped.
  No PROGRESS.md changes, push, deployment or merge into main.
- Final main merge (`44e71255`, dockassist) required only an append-only DECISIONS conflict resolution; both
  sections are retained. Merged source is byte-identical to the separately verified integration snapshot
  `09f621f4`. Post-merge lint, typecheck and build pass, plus 105 tests across nine contact, docking, station,
  SAS, assist hand-back and multiplayer files. Full-suite figures above describe the pre-merge run.
## Near-target navball stability (2026-10-16, op/navfix)

- **Cause:** the flight navball interpolated the active vessel's position back between physics steps, then
  subtracted it from the target's current physics position (including a selected port face). The common
  orbital translation across those different instants dwarfed a 65 m docking separation and changed with
  the render accumulator. Map view used both current positions, so its marker stayed steady. This was
  mixed sample times, not float32 precision or a floating-origin conversion.
- **Decision:** retain a reference to the active vessel's current physics position before the temporary
  interpolation swap, and use that reference for the target/anti-target direction. Target positions and
  velocities now use the same instant as the 10 Hz telemetry and map. Retain the existing interpolated
  attitude/local horizon, exact-state map/multiplayer paths and restoration in `finally`. Do not add
  smoothing or interpolate the target/fleet: the physics-time line of sight advances only millimetres per
  step at docking speeds, and the fix adds no per-frame objects, ephemeris calls or fleet traversal.
  The navball interpolation wrapper moves into `controller/navball.ts` so headless tests exercise the
  same entry point used by the controller; `controller.ts` only forwards to it.
- **Regression:** six actual-World rendezvous cases at 142 km Earth altitude, 65 m initial separation and
  0.5 m/s relative speed: vessel/selected-port targets at 60/120/144 Hz. Before the fix all six fail with
  73–80 degree target jumps; afterward the maximum step is 0.00357 degrees and flight/map disagreement is
  below 0.000002 degrees. Prograde/retrograde agree with Float64 relative velocity within 0.000002 degrees;
  anti-target points opposite target, and the original position/orientation/velocity references survive
  each navball sample. Relative-velocity math needed no change.
- **Browser evidence:** CDP Chrome at 1470×920, Medium, 65–70 m range and 0.49–0.50 m/s relative speed.
  Maximum consecutive target-direction step: flight 63.4316 → 0.003504 degrees; flight after returning from
  map 60.1735 → 0.002950 degrees; map stays 0.003229 → 0.003200 degrees. Target-prograde maximum step stays
  below 0.003 degrees in every capture. These are direction-stability measurements, not frame-time claims.
  No page errors. Raw frame sequences, summaries and nine screenshots per build:
  `C:\wsp-tools\shots\navfix\{before,after}*`; rerunnable driver `C:\wsp-tools\drv\navfix.mjs`.
  Headless failure/pass logs and builds: `~/.t3/projects/wsp-traces/navfix/`.
- **Cost check:** five alternating before/after CDP runs, four-second windows after three seconds of settling,
  RTX 3060 Ti / D3D11, 1470×920 Medium. Navball CPU median 0.229 → 0.216 ms/frame (ranges 0.215–0.256 /
  0.189–0.226); whole-frame CPU 4.164 → 4.218 ms (3.979–4.844 / 4.078–4.451). Overlapping ranges: no measurable
  regression or overall speedup claim. Main-scene draws remain 61. Renderer submission and planets dominate
  whole-frame CPU.
  All ten runs have zero page errors. Raw samples/summary and the rerunnable driver are in the trace folder;
  the capture is 60 Hz on this shared machine, not an M-series/120 Hz performance result.
- **Limits:** M-series, Zen/Firefox and live 120 Hz GPU pacing are unverified; headless 120/144 Hz cases test
  direction stability, not display performance. No PROGRESS.md edits, push, deployment or merge to main.
- **Final validation:** lint, `npx tsc --noEmit` and the production build pass. The original full-suite process
  was terminated by SIGTERM (143) before producing a summary; four sequential two-worker Vitest shards then
  pass all 220 files: 2,042 tests passed, one skipped. After merging main at `44e71255` (including dockassist),
  lint/typecheck/build and 67 tests across navball, interpolation, flight feel, docking, control and station
  files pass again. The complete merged suite was not repeated. A fresh merged-build RTX capture has no page
  errors and maximum target steps 0.010293° in flight / 0.003007° after returning from map (the largest step
  spans 60 ms of simulation); target-prograde stays below 0.0029°. See `merged*` screenshots/JSON and `merged-*`
  check logs in the same evidence folders. Main's append-only decision conflict was resolved by preserving
  both sections. Preview 5872 is stopped; no contexts, profile directories or pending runs are left.

## Collision-free auto-dock line-up (2026-10-16, op/dockroute)

- Route the own-COM segment around a target-COM sphere enclosing both vessel radii plus 5 m. Reserve
  2 m more for visibility and a 5 m outer shell: move radially clear, then pursue short arc waypoints
  until the standoff is visible. Bound the chord angle for large stations; choose a nonparallel tangent
  for antipodal starts. Convert back to port-relative guidance. Standoff is now max(15 m, radii + 10 m).
- Keep existing 10 Hz guidance, speed caps, capture, abort and cancellation rules. Show "Moving clear" /
  "Circling". Scalar math mutates the existing destination vector; no new per-step objects or sim hooks.
- The rear-start regression initially made 16 hull contacts and aborted. All five starts now latch with
  zero contacts in the real World solver: 60 m rear 156.70 s / 16.2800 kg monopropellant; 40 m beside
  130.30 s / 10.6276 kg; 65 m owner state unchanged 136.10 s / 12.6409 kg; 500 m unchanged 425.20 s /
  13.8128 kg; extra 8 m beside (radial clearance) 118.20 s / 15.0242 kg. All 14 focused tests pass.
- Node 24 / shared WSL host, nine interleaved samples: route check 31 ns median (21-36), circling 77 ns
  (65-91), radial clearance 39 ns (29-44); complete guidance 18.8 us/sample (14.0-25.0). No browser
  frame-time claim. A separate profile identifies nozzle-force calculations as an existing guidance hot
  path; warmed heap sampling finds no helper allocation over 1M calls at a 128-byte interval. Raw values,
  profiles, rerunnable scripts and check logs: `~/.t3/projects/wsp-traces/dockroute/`.
- Real GPU: CDP Chrome / RTX 3060 Ti, Medium, 1470×900, tutorial relocated 60 m behind. Normal Flight
  assist progresses Circling → Lining up → Closing → Docked: two 15-part Tenders become one 30-part
  vessel in about 155.64 s, using 13.0075 kg monopropellant. No page exceptions or WebGL errors; the
  documented HTTP COOP warning is recorded separately (the initial harness misclassified it, then the
  corrected repeat passes). Shots: `C:\wsp-tools\shots\dockroute\`; driver/JSON also copied to the trace folder.
- Final checks pass: lint, `npx tsc --noEmit`, full `npx vitest run --maxWorkers=2` (223 files, 2,075 passed,
  one skipped; 502.16 s), and production build. Latest main merged before these checks. Preview 5875 is
  stopped; browser contexts closed, no profile directories created. No PROGRESS.md edits, push or main
  merge. M-series / Zen / Firefox / live 120 Hz GPU pacing remain unverified.

## Seeded headless fuzz guard (2026-10-30)

Use replayable World/editor actions and invariant checks for a short fixed-seed
CI sample, with fresh-seed 20-minute campaigns in a separate nightly workflow.
No simulation hot-path instrumentation is added. Reuse benchmark Earth-data
registration and scenario helpers. Fix the identity clock during synchronous
replay, then restore it. Retain original failure logs before bounded deletion
shrinking; a per-seed process watchdog makes hangs visible. Rails conservation
uses relative 1e-8 / absolute 1e-3 J/kg margins only across same-body rails steps;
zero-time warp continuity permits 1 cm for heliocentric float64 roundoff. Intake
air is flow rather than stored capacity. Terrain penetration is deliberately not
asserted as an instantaneous bound: contact applies 80% positional recovery above
5 mm slop, not exact projection. Coverage and unverified cases live in
`scripts/fuzz/README.md`; per-run evidence belongs in the PR.

Save/load compares resources, part transforms/tree, modes, fixed anchors and
nodes exactly, allowing 0.1 mm position and 1e-12 attitude/angular reconstruction
noise. Free-flight velocity compares before/after within 10 micrometres/s.
Body-fixed velocity instead compares against ephemeris plus rotation at the saved
fixed coordinates: EVA moves COM and captures new fixed coordinates, while load
reconstructs co-rotation. Seeds 288510278 and 905529636 shrink to EVA then save,
exposing 3.39e-6 and 1.31e-5 m/s differences from the old instantaneous velocity.
The invariant checks the authoritative fixed-state contract rather than widening
a before/after velocity tolerance to accommodate each craft.

## Golden mission regression guards (2026-10-30)

- Run the missing Standard Selene round trip inside normal Vitest; strengthen existing bare-pod, Meridian
  parking-orbit and Petrel Mars-capture tests rather than duplicate flights. Existing stock-fun tests cover
  aircraft/rover outcomes. Reuse real career helpers, staging, assists, rails and recovery without injecting
  arrival states or disabling damage. Use default epoch + 11 days for Selene's ocean return.
- Bound periapsis/apoapsis, vacuum delta-v, elapsed time, crew and surviving parts. Three repeated runs set
  the baselines (recorded in the PR); roughly 10% altitude/time and 10-35% delta-v headroom tolerates small
  changes while preserving air/terrain clearance, useful reserves and safe recovery. Exact part counts
  guard staging topology. Review intentional balance changes against the measured route before rebasing
  bounds. Log measured outcomes for reproduction; recovery checks run before the real recovery removes it.
- Reuse the benchmark's serialized fixed-tick hasher for independent repeatability checks across craft and
  pad/atmosphere/vacuum/landed/rails modes. Freeze and restore only Date.now for generated IDs. Compare runs,
  not a pinned hash across commits: outcome ranges protect balance while hashes protect determinism.

## Maintained production browser smoke (2026-10-30)

- Keep browser integration checks in a separate Playwright job, against `vite preview` of the
  production build. One Chromium SwiftShader worker and no retries make failures reproducible
  without adding browser time to the required headless `ci` job. Software rendering establishes
  functional behavior, not real-GPU performance or Firefox/Safari compatibility.
- Use fresh storage for each test; exercise the actual localStorage program saves and IndexedDB
  craft library. Stock setup reuses the existing editor hook to avoid rendering the entire stock
  thumbnail catalogue in each flight test. Toolbar geometry is checked at 1366×768 and 1920×1080.
- Fail on exceptions, console errors, unexpected context loss, GL errors, failed shader links and
  blank compositor pixels. Explicit renderer-disposal context loss is expected at scene boundaries.
  Pixel bounds deliberately detect black/solid output rather than assert an art snapshot.

## Performance regression proxies (2026-10-30, guard/perf)

Keep performance checks separate from required CI: paired merge-base/head CPU builds
on one runner with per-operation A/A calibration, plus local real-GPU history under
the shared GPU lock. CPU >15% fails only below 7.5% A/A spread; noisy operations
remain informational. GPU history uses compatible browser/hardware/settings cohorts,
three seed runs and a seven-run rolling median; gates are superseded by "Nightly guard work
timings" below (CPU/GPU work medians; pacing and cold load informational). Tail percentiles
remain informational after same-commit editor p99 varied 33.5–50.1 ms with unchanged medians.
Paused flight shots isolate rendering. Neither RTX nor hosted CPU
proxies establish the owner's M-series/120 Hz target. Evidence belongs in artifacts/PRs.

## Nightly guard work timings (2026-10-30, guard/perf)

- Gate rendered-frame CPU callback and raw asynchronous GPU query medians, not rAF intervals: display refresh quantizes intervals and masks work increases. Flight reuses its existing disjoint timer; editor adds harness-only queries. No production instrumentation or allocation is added.
- Keep pacing/hitches as diagnostic evidence. Foreground and warm each shot; move the editor camera inside the page rather than issuing timed CDP mouse calls. CPU covers the rendering callback, not separately scheduled HUD work.
- Use schema-separated history and a dedicated disposable main checkout behind a stable launcher. Never reset an owner checkout. Hosted CPU gates remain calibrated per operation and per runner; <7.5% A/A spread permits a >15% regression gate.
- Four same-build captures set initial work thresholds at >30% CPU, >10% flight GPU and >30% editor GPU. Three seed spreads were at most 14.3% / 3.9% / 12.4%; the independent fourth expanded editor variation to about 18%. Cold-load and frame intervals remain informational. These shared-host margins are coarse, not 5% sensitivity.

## Shell playtest sessions (2026-10-31)

- `npm run playtest` is a production-build-only CLI backed by one detached daemon,
  loopback Vite preview and fresh Chromium context per named session. Evidence is
  local and ignored. Player commands use real DOM/keyboard/pointer events; triage
  JavaScript is separate and makes the log ineligible for player replay.
- Freeze Playwright's browser clock before navigation; advance with `runFor`, not
  `fastForward`, so the existing main-thread frame loop and fixed-step physics
  receive every frame. No production simulation hook or runtime overhead. Loading
  pumps clock frames for asynchronous initialization; worker completion and scene
  startup remain approximate replay boundaries. Screenshots use compositor capture
  to avoid waiting for animation frames on a frozen page. Functional SwiftShader
  checks do not establish real-GPU performance or cross-browser behavior.

## Pad hold-down is explicit, saved vessel state (2026-11-03, fix/sm-holddown)

- An engine lit on the pad without staging (part action or action group) is a **static
  fire**: the vessel is simulated under the clamps (thrust, propellant use, exhaust and pad effects) and is never
  released on its own. Staging turns it into a launch hold, whose rules are unchanged (liftoff at thrust ≥ weight;
  release when thrust is zero or settles below weight; 3 s at most). Shutting every engine down ends the static fire.
  Previously the engine stayed lit but frozen (no thrust) on the pad, and the same vessel launched within 3 s after
  save/load.
- `WorldVessel.holdDown` (`{ launch, time, thrust, com }`, `world/vesselMode.ts`) is saved with the vessel, so
  load resumes the same hold with its clock. Save version stays 1: the field is optional, and an older save with a
  lit engine on the pad loads as a static fire (the safe reading of an ambiguous state).
- `setVesselMode` is the one place a vessel changes mode; it keeps `orbit` iff rails, `fixed` iff
  landedRails/prelaunch and `holdDown` only in prelaunch. `vesselModeProblems` checks this (plus "no lit engine
  on the pad outside a hold") in tests and every fuzz frame, not at runtime.
- Pad commands applied before a held step are not applied again inside the step (a toggle used to undo itself).

## Throttle and SAS across quickload and EVA (2026-11-02)

- Quickload and Load resume the pilot's controls exactly. Saves carry the pilot's throttle lever as optional
  `SavedWorld.pilotThrottle` (absent = 0, so older saves and zero-throttle saves are unchanged). The controller writes
  the lever, not the per-tick input, into `World.pilotThrottle`. A node-executor or landing burn therefore resumes
  at the pilot's lever (usually 0), not at the assist's throttle with no assist left to cut it. SAS on/off and mode come from the
  saved vessel state; prograde/retrograde/normal/radial and port-align holds resume as stability assist on the current
  heading, because their speed reference and port selection are not saved. Only a flight resumed from the save reads the field: worlds loaded by the Tracking Station or Space
  Center drop it when they save again, and a new launch into a saved world starts at 0.
- EVA keeps cutting the throttle: only the focused vessel receives pilot input, so the craft left behind coasts. The
  player is told when it happens and again on boarding, instead of restoring thrust next to a returning astronaut.
- Quicksave/quickload remain off during Training, challenges and co-op (practice isolation); F5/F9 now say so.

## Venus lander lands facing Earth (2026-11-02, fix/venus-lander-contact)
- **Cause.** A direct entry from the arrival hyperbola cannot land in Earth's view. On an Earth→Venus transfer Earth
  trails Venus, close to the direction the probe approaches from, and a shallow entry comes down near periapsis, some
  130–160° round from there. Stock Cinderbloom, Standard: touchdown 158° from the sub-Earth point, no link in the
  descent or on the ground, and the shell expires with nothing sent (the open item from op/career2).
- **Mission change, no new parts or UI.** Capture into a low orbit with the cruise stage (~1.0–1.2 of its ~1.6 km/s),
  then, during a ground station pass, plan the deorbit node opposite Earth that lowers the periapsis to about half the
  atmosphere's height. The probe flies it as an uploaded node (probe flight computer, D-015 amendment) and reaches the
  top of the air back in contact, so staging the cruise stage and the shield works. Measured: Earth 44° above the
  touchdown; burns from the far point to 60° after it all land in view (26–47°); 30° early leaves the entry interface
  behind Venus, where a disconnected probe cannot stage, hence "late rather than early" in the tip and hub text.
  Headless: `deorbitFacingEarth` in `scripts/career/planets.ts`; test in `tests/career-planets.test.ts`.
- **Rejected.** Entry trim aiming the landing (no in-view landing exists on the hyperbola); a relay (a low orbiter over
  the far side cannot see Earth; a flyby bus would need its own core and a second vessel to fly); a longer-lived shell
  (Venus turns far too slowly). Not done: an "Earth in view at touchdown" readout in the planner.

## Planner arrival times and empty trims (2026-11-02, fix/planner-friction)
- Transfer flight times, both the departure estimates and the verified timeline, run from the burn to periapsis at the target, not to SOI entry: the estimates aim at the target's centre, so periapsis is the arrival both can measure. Return estimates include the climb out of the moon's SOI. They are worked out only for the polished options, because doing it for every scan sample tripled the search time.
- Entry trim adds no node when the return already enters inside the corridor and the trim is under 0.05 m/s. Execute next node completes such a node without burning.
- A departure list belongs to the body and vessel it was listed from. An SOI change or a vessel switch drops it.

## Touchdowns settle before they count as landed (2026-11-03, fix/sm-landed-settle)

- `VesselState.situation` stays the raw contact of the last physics step (physics needs it; it chatters: resting
  legs blip to flying for one step every second or two, touchdowns bounce and rock). `settledSituation` is the
  game-facing state, owned by `sim/vessel/settle.ts` and advanced once per World physics step: grounded after 1 s of
  contact (counted across short hops), flying after 3 s with no contact (the 3 s from PR #22's test-flight rule,
  which now reads it). Landed <-> splashed follows the raw value while grounded. Prelaunch holds it at landed.
  No relative-speed condition: rollouts and rovers are landed, and a sliding vessel must still pack to the surface.
- Readers of game state use settled: flight-log landing/splashdown edges, progression `onLanded`/orbit, recovery,
  touchdown toast, landing-autopilot completion. Physical reactions keep raw: contact physics, ISRU, camera, audio,
  the autopilot's engine cut at first contact. Packing goes on a conic only when raw and settled both say flying;
  any contact evidence fixes it to the surface and settles it there (rails time steps neither), since a
  ground-crossing conic is lost on its rails impact. Warp's `landed` and the out-of-range "lost in atmosphere" check use the same predicate.
- Spawns and teleports call `setSituation` (raw and settled together); writing `situation` alone leaves the
  settled state behind. Saves without the field take the raw value (pad vessels: landed).

## Closed part meshes (2026-11-02, lathe)

- Part materials stay single-sided, so every part mesh must be closed from outside: outer shells face out
  (`lathe()` profiles run bottom to top), every opening shows an interior surface, and stack faces and nozzle
  throats are capped. A part can sit alone in the editor, at either end of a stack, or under a smaller neighbour,
  so no builder may rely on a neighbour to hide an open stack face. Surface-attach backs may stay open (the hull
  covers them).
- `tests/partFaces.test.ts` enforces this for every part at High and Low detail and in deployed states by ray tracing
  each triangle's culled side. Pipe and hose mouths (`pipe()`) are out of scope; slivers below about 0.3% of the part
  radius between lathes of different segment counts count as closed. Prefer extending a profile or capping it over
  a double-sided material, which would add a material and draw.
- `lathe()` skips the zero-area triangle where a profile point lies on the axis; caps and tips cost half as much.

## Real Mars orbit with the stock Petrel (2026-11-02, fix/real-mars-orbit)
- **Cause (two blockers, both measured headlessly).** Link: at the planner's Real Mars arrivals Earth is 215 Gm
  (second season after the Moon) to 335 Gm (first season, its affordable option) away; the Arcwatch–ground reach was
  200 Gm, so the probe arrived without command authority: no capture burn, no science. Δv: the capture into a long
  ellipse after the planner's transfer costs ~1.75 km/s; the career's Petrel (two instruments aboard) arrived with 1.59.
  Faster transfers that arrive with Earth nearer (~200 days, 145 Gm) escape southward and cost 11–12 km/s from a
  parking orbit launched at an arbitrary time of day, so they are no fix a player can use.
- **Arcwatch rating 5 → 10 Gm** (amends the D-015 ratings): Earth reach 200 → 283 Gm. Standard: every planet out to Saturn
  was already inside 200 Gm; Uranus (265–315 Gm) is now reachable near close approach. Challenging Jupiter (189–309 Gm)
  and the main-belt asteroids are now in reach for most of their synodic cycle; on Real, Mercury and Venus at every
  geometry and Mars from 57 to 283 of its 57–400 Gm. Arcwatch-to-Arcwatch relay range doubles (5 → 10 Gm), and every
  existing Arcwatch link is stronger, so science transmits faster (rate scales with strength). The Horizon stays the
  dish for Neptune and beyond on every scale, and for the outer planets outside Standard.
- **Real Petrel**: a third kick tank and a longer sustainer stage: parking-orbit Δv 5.65 → 6.09 km/s (5.32 → 5.76 with
  the career's two instruments), 26 parts, 236 t, 91,873 cr (87,758), still level-1 pad and hall. Rejected: the
  Horizon on the Real Petrel (−0.68 km/s and Deep Space Power, 180 more science), a longer booster (308 t: pad 2), a
  fourth kick tank or a longer upper stage (the ascent fails).
- **First Real season still a flyby or a wait.** From the career's parking orbit the first season's departure is
  4.4 km/s, too much with the capture; the planner's options list also offers the next season (~870 days) from the same
  orbit at 3.7 km/s. The Real tip says to take it; the playthrough's departure pick allows 95 % of the Δv aboard (90 %
  rejected that option by 38 m/s; the true need is ~5.5 of 5.76 km/s).
- **What main could already do:** the third Real season after the Moon (~day 1,770, Earth 180 Gm at arrival, 0.76 km/s
  capture) works with the old Arcwatch and Petrel; seasons one and two fail (link or capture Δv). This change makes the
  second (~day 1,030) work and keeps the link through the survey. A guidance-only fix (send players to the third
  season) was the alternative: no balance change, but a five-year wait that the hub cannot reliably predict.
- **Playthrough fix:** `descend` returns "lost" when the craft is already gone; on main the Real route crashed when a
  Kestrel hop was destroyed (hops at 45–75° are now lost on descent on main: not investigated here).

## One active-vessel transition (2026-11-03, fix/sm-vessel-switch)

- `FlightController.syncActiveVessel` is the only place that reacts to a new `world.activeId`, whoever changed it
  ([ ] keys, map Fly, station list, EVA, boarding, loss). It runs every frame and right after the controller's own
  switches. Co-op keeps its owned-vessel reset.
- A vessel nobody flies gets neutral controls, so the pilot's controls do not follow them to the next vessel:
  throttle 0, SAS and RCS off, momentary SAS hold dropped, trim cleared, docking mode and own-port choice cleared,
  launch countdown cancelled (with a message), queued stage/gear/jump/commands dropped, alerts cleared. A running
  assist program is cancelled and its restore commands go to the vessel it flew. Kept: stage lock, precision, map
  view, and the camera mode unless the new vessel's cycle lacks it (an astronaut gets Auto).
- Docking mode ends when a target goes away; it can still be switched on without a target. "Target gone → speed
  mode Auto" lives only in `SpeedModeTracker`.
- The pad clamps follow the last active vessel still on the pad while another vessel is flown.

## One session at a time (2026-11-03, fix/sm-scene-session)
`game.session` (`program | training | scenario`) replaces the separate `trainingActive`/`scenarioActive` flags, which
could both be true and were only cleared by restoring per-module snapshots. The store owns the transitions:
`beginPractice` (snapshots the interrupted program once), `endSession` (restores it, clears any multiplayer room and
pending launch), `enterProgram` (new game or loaded save) and `enterFlight({ launch | resume | join })`. The lesson and
challenge runtimes drop their run whenever the session stops being theirs, so every exit path ends them. Plain scene
moves inside one session still use `game.set({ scene })`.

## Render lifecycle bounds (2026-11-03)

- Map body renderers drop their bake's CPU pixels once drawn, and stay bounded: beyond 16, a body not drawn as a
  disc for 30 s loses its renderer (longest unseen first). A 60-body map tour at High kept 51 renderers (491 MB
  baked GPU textures, 368 MB CPU pixels, 547 MB JS heap) until the flight ended; now 16 (139 MB, 88 MB, 254 MB).
  An 8-renderer limit was rejected: the pool caches only about two bakes, so a released body stays plain for ~11 s
  when revisited, as on a first visit. Pixels are the cheap half (no rebuild); the limit is a backstop.
- Failed far-LOD bakes retry after 1 s, doubling to 30 s, never every frame. Adaptive resolution forgets an open
  reduction episode or full-resolution trial at a hold or a frame-rate-cap change; scale and backoff timers stay.
- No hysteresis on the near/far terrain switch or Earth's regional material switch: a 200 s launch to 137 km
  crossed each boundary once (camera shake stays under 10 cm), and a material switch only swaps prewarmed programs.

## Launch lighting and clouds (2026-12-18)

- Target 60 fps in Chrome on the MacBook and PC. Measure an unpaused ascent with the frame cap set to 60 and
  check the internal render scale alongside frame times. The fixed-camera GPU measurements still isolate draw cost.
- High and Ultra share one Earth coverage map between cloud shadows, the nearby volume and the distant shell.
  The satellite composite leaves many warm coasts clear, so the bake adds scattered cumulus there. Limit volume
  sampling to nearby rays and shade the opacity-weighted depth once to bound the cost. Medium keeps the thin shell.
- Exhaust uses the engine's rated loss of specific impulse at sea level as a proxy for nozzle expansion.
  This affects the rendering only. Standard stays approachable, with more demanding physics reserved for Real.

## Flight surfaces and atmospheric entry (2026-12-18)

- Keep part detail in the shared finishes, mesh templates and sky reflection bake. Panel spacing follows
  physical dimensions across the tank, paint bands and welds. The texture recipe version invalidates the
  previous surfaces once. Launch plumbing joins existing site batches.
- Crater shadows and ejecta shade the same terrain that the landing simulation uses. Small relief fades
  with pixel footprint. The coloured shallows use mesh depth where available, since a photograph of a
  coastline alone cannot locate the waterline in three dimensions.
- A single additive bow and wake follow the leading part. Air speed, local sound speed and the atmosphere's
  heating coefficient drive the glow, while the incoming skin temperature drives shedding. Render-only
  fragments decelerate in the surrounding air frame. Damage, ablator use and part loss stay in the simulation.
