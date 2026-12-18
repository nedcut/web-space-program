import * as THREE from 'three';
import type { AtmosphereSample } from '../../sim/atmosphere/api';
import type { VesselState } from '../../sim/vessel/runtime';
import { stagnationHeatFlux, suttonGravesK } from '../../sim/vessel/heating';
import { faceIndex } from '../../sim/vessel/shapes';
import { game } from '../../game/store';

// One open shell, measured in nose radii. Its blunt cap stays fixed to the leading face as the wake lengthens.
const vert = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform float uIntensity;
  uniform float uTime;
  varying vec3 vPos;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  void main() {
    vPos = position;
    float trail = max(0., -position.y);
    vec3 p = position;
    float phase = dot(position.xz, vec2(4., 2.)) + trail * 2.2 - uTime * 9.;
    p.xz *= 1. + smoothstep(0., 4., trail) * (.07 * sin(phase) + .05 * sin(phase * 1.7 + position.z));
    p.y -= trail * (uIntensity - .65);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
  }
`;

const frag = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uHot;
  uniform vec3 uCool;
  varying vec3 vPos;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  float hash(vec3 p) {
    p = fract(p * .1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  void main() {
    #include <logdepthbuf_fragment>
    float trail = max(0., -vPos.y);
    float cap = smoothstep(-1.2, .2, vPos.y);
    float mu = abs(dot(normalize(vNormalV), normalize(vViewDir)));
    // The projected tangent is brightest, but let the last few pixels fall away at the proxy boundary.
    float rim = 1. - smoothstep(.04, .72, mu);
    float window = smoothstep(0., .16, mu);
    vec2 around = vPos.xz / max(.55, length(vPos.xz));
    // Sample on a cylinder to keep the flowing filaments continuous across the longitude seam.
    float flow = trail - uTime * 6.;
    float eddy = noise(vec3(around * 3., flow * .6));
    vec2 curl = around * 14. + (eddy - .5) * (1. + trail * .45);
    float strands = noise(vec3(curl, flow * 1.1));
    float fine = noise(vec3(curl * 2.7, flow * 2.6));
    float ridge = smoothstep(.43, .86, strands * .7 + fine * .3);
    float decay = exp(-trail * .31) * (1. - smoothstep(4.5, 11., trail + (1. - eddy) * 3.));
    float bow = cap * (.13 + 1.45 * rim) + .45 * exp(-abs(vPos.y) * 3.);
    float wake = decay * (.05 + .48 * eddy + ridge * (1.6 + 1.7 * rim)) * (1. - cap);
    vec3 hot = mix(uHot, vec3(1., .91, .78), uIntensity * rim * .85);
    vec3 gas = hot * bow + mix(uCool, uHot, decay * (.35 + .55 * ridge)) * wake;
    gl_FragColor = vec4(gas * window * uIntensity * uIntensity * 2.15, 1.);
  }
`;

/** Centre of the incoming face in vessel-relative render space, and its effective radius and thermal response. */
export interface EntryFace {
  center: THREE.Vector3;
  radius: number;
  shedding: number;
}

export class ReentryFx {
  readonly object = new THREE.Group();
  readonly face: EntryFace = { center: new THREE.Vector3(), radius: 0, shedding: 0 };
  private readonly axis = new THREE.Vector3(0, 1, 0);
  private readonly point = new THREE.Vector3();
  private readonly localAir = new THREE.Vector3();
  private readonly partRotation = new THREE.Quaternion();
  private readonly rotation = new THREE.Quaternion();
  private readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;

  constructor() {
    // Local +Y points into the oncoming air. Cap rises .42 radii from a broad shoulder.
    const profile: THREE.Vector2[] = [];
    const low = game.get().settings.quality === 'low';
    const rings = low ? 20 : 54;
    for (let i = rings; i > 0; --i) {
      const d = 11 * i / rings;
      profile.push(new THREE.Vector2(1.25 + .47 * (1 - Math.exp(-d * .7)) + .025 * d, -d));
    }
    for (let i = 0; i <= 14; i++) {
      const a = i * Math.PI / 28;
      profile.push(new THREE.Vector2(1.25 * Math.cos(a), .42 * Math.sin(a)));
    }
    const geo = new THREE.LatheGeometry(profile, low ? 24 : 64);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
      uniforms: {
        uTime: { value: 0 }, uIntensity: { value: 0 },
        uHot: { value: new THREE.Color() }, uCool: { value: new THREE.Color() },
      },
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.object.add(this.mesh);
    this.object.visible = false;
  }

  /** Unit air-relative direction. Return the same normalized strength used by audio and the particle pool. */
  update(air: AtmosphereSample, speed: number, direction: THREE.Vector3, dt: number, vessel: VesselState, body: string): number {
    this.object.visible = false;
    this.face.shedding = 0;
    // Heat flux alone lights up slow, dense-air flight. Require hypersonic flow as well.
    const mach = speed / Math.max(1, air.speedOfSound);
    if (air.density <= 0 || mach <= 3 || !vessel.parts.length) return 0;
    this.rotation.copy(vessel.orientation);
    let leading = -Infinity;
    for (const p of vessel.parts) {
      this.point.copy(p.position).sub(vessel.com).applyQuaternion(this.rotation);
      this.partRotation.copy(p.rotation).premultiply(this.rotation).invert();
      const dir = this.localAir.copy(direction).applyQuaternion(this.partRotation);
      const shape = p.def.shape;
      let extent: number, radius: number;
      if (shape.kind === 'box') {
        const { x, y, z } = shape.size;
        const a = Math.abs(dir.x)*x, b = Math.abs(dir.y)*y, c = Math.abs(dir.z)*z;
        extent = (a + b + c) * .5;
        // The corner nearest the flow-normal plane projects farthest from the axis.
        const nearest = Math.min(Math.abs(a+b-c), Math.abs(a-b+c), Math.abs(-a+b+c));
        radius = Math.sqrt(Math.max(0, x*x + y*y + z*z - nearest*nearest)) * .5;
      } else {
        const radial = Math.hypot(dir.x, dir.z);
        const end = dir.y * shape.height * .5;
        extent = Math.max(end + radial * shape.radiusTop, -end + radial * shape.radiusBottom);
        radius = Math.max(shape.radiusTop, shape.radiusBottom, radial * shape.height * .5);
      }
      const front = this.point.dot(direction) + extent;
      if (front <= leading) continue;
      leading = front;
      this.face.radius = Math.max(.1, radius);
      this.face.center.copy(this.point).addScaledVector(direction, extent);
      this.face.shedding = THREE.MathUtils.smoothstep(p.skinTemperature[faceIndex(dir)], 650, 1350);
    }
    const r = this.face.radius;
    const flux = stagnationHeatFlux(air.density, speed, r, suttonGravesK(air));
    const strength = THREE.MathUtils.smoothstep(mach, 3, 5) * THREE.MathUtils.clamp((Math.log10(Math.max(flux, 1)) - 4) / 1.5, 0, 1);
    if (strength < .01) return 0;
    this.object.visible = true;
    const u = this.mat.uniforms;
    u.uIntensity.value = strength;
    if (!game.get().settings.reduceMotion) u.uTime.value += dt;
    u.uHot.value.setRGB(1, body === 'titan' ? .65 : .42, body === 'mars' ? .44 : .1);
    u.uCool.value.setRGB(body === 'mars' ? .65 : 1, .085, body === 'titan' ? .015 : .065);
    this.object.scale.setScalar(r);
    this.object.quaternion.setFromUnitVectors(this.axis, direction);
    this.object.position.copy(this.face.center).addScaledVector(direction, -.1 * r);
    return strength;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
