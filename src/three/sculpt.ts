/**
 * A sculpted 3D body, for a character that declares `body3d.sculpt`.
 *
 * The other renderer, `skin.ts`, inflates the flat drawing, which is exact face
 * on and has no more to say from the side: features lie on one plane and are
 * smeared round the flanks. Here the body is modelled: soft shapes blended into
 * one surface per part, and markings defined as volumes in space, so a muzzle
 * has a profile, a mark stays where it is from every angle, and the back is
 * designed. Joints, pivots and the face rig are the model's own, untouched.
 *
 * Needs no DOM: it is plain geometry, built from the character's data.
 */

import * as THREE from 'three'
import { Beak } from './beak.js'
import type { CharacterSpec, LayerName } from '../types.js'
import type { SculptMesh, SculptShape, SculptPaint, Tone3D } from '../body3d.js'
import { eyeLidRy } from '../draw.js'
import { artToWorld, GROUND_Y, type BuiltModel } from './build.js'

/** A signed distance in world units: − inside. */
type Field = (x: number, y: number, z: number) => number

const D2R = Math.PI / 180
const MAX_PAINT = 14

const world = (p: readonly [number, number, number]): [number, number, number] => [p[0] - 100, GROUND_Y - p[1], p[2]]

/** One shape's distance. Approximate for ellipsoids and tapers, exact at the surface. */
/** `Math.hypot` without its overflow care, which these few hundred units never need. */
const len3 = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z)

function shapeField(s: SculptShape): Field {
  if ('from' in s) {
    const [ax, ay, az] = world(s.from)
    const [bx, by, bz] = world(s.to)
    const flat = s.flat ?? 1
    const dx = bx - ax, dy = by - ay, dz = (bz - az) / flat
    const len = dx * dx + dy * dy + dz * dz || 1
    const [r1, r2] = s.r
    return (x, y, z) => {
      const px = x - ax, py = y - ay, pz = (z - az) / flat
      let t = (px * dx + py * dy + pz * dz) / len
      t = t < 0 ? 0 : t > 1 ? 1 : t
      return (len3(px - dx * t, py - dy * t, pz - dz * t) - (r1 + (r2 - r1) * t)) * Math.min(1, flat)
    }
  }
  const [cx, cy, cz] = world(s.at)
  const [a, b, c] = s.r
  const cos = Math.cos((s.rot ?? 0) * D2R), sin = Math.sin((s.rot ?? 0) * D2R)
  if ('corner' in s) {
    const k = s.corner, e = Math.min(s.edge ?? 2, c, k)
    const yc = Math.cos((s.yaw ?? 0) * D2R), ys = Math.sin((s.yaw ?? 0) * D2R)
    return (x, y, z) => {
      const dx = x - cx, dy = y - cy, dz = z - cz
      const lx = dx * yc - dz * ys, lz = dx * ys + dz * yc
      const qx = Math.abs(lx * cos - dy * sin) - a + k, qy = Math.abs(lx * sin + dy * cos) - b + k
      // the outline seen face on, then its depth, with the rim rounded over
      const u = len3(Math.max(qx, 0), Math.max(qy, 0), 0) + Math.min(Math.max(qx, qy), 0) - k + e
      const w = Math.abs(lz) - c + e
      return len3(Math.max(u, 0), Math.max(w, 0), 0) + Math.min(Math.max(u, w), 0) - e
    }
  }
  const min = Math.min(a, b, c)
  return (x, y, z) => {
    const dx = x - cx, dy = y - cy, pz = z - cz
    const px = dx * cos - dy * sin, py = dx * sin + dy * cos
    const k0 = len3(px / a, py / b, pz / c)
    const k1 = len3(px / (a * a), py / (b * b), pz / (c * c))
    return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -min
  }
}

/** The shapes blended in order: each one joins (or, with `cut`, carves) what came before. */
export function sculptField(shapes: readonly SculptShape[]): Field {
  const list = shapes.map((s) => ({ f: shapeField(s), k: s.k ?? 4, cut: s.cut === true }))
  return (x, y, z) => {
    let d = 1e9
    // Indexed, with no destructuring: this runs millions of times a build.
    for (let i = 0; i < list.length; i++) {
      const s = list[i]!, k = s.k, cut = s.cut
      const v = s.f(x, y, z)
      if (cut) {
        // smooth subtraction: max(d, −v)
        const h = Math.max(0, Math.min(1, 0.5 - (0.5 * (d + v)) / k))
        d = d + (-v - d) * h + k * h * (1 - h)
      } else {
        const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (v - d)) / k))
        d = v + (d - v) * h - k * h * (1 - h)
      }
    }
    return d
  }
}

function bounds(shapes: readonly SculptShape[], pad: number): [number[], number[]] {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  const take = (p: number[], r: number[]): void => {
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i]!, p[i]! - r[i]! - pad)
      hi[i] = Math.max(hi[i]!, p[i]! + r[i]! + pad)
    }
  }
  for (const s of shapes) {
    if (s.cut) continue
    if ('from' in s) {
      take(world(s.from), [s.r[0], s.r[0], s.r[0]])
      take(world(s.to), [s.r[1], s.r[1], s.r[1]])
    } else {
      const m = Math.max(s.r[0], s.r[1])
      const r = s.rot ? [m, m, s.r[2]] : [...s.r]
      if ('yaw' in s && s.yaw) r[0] = r[2] = Math.hypot(r[0]!, r[2]!)
      take(world(s.at), r)
    }
  }
  return [lo, hi]
}

/** Central-difference gradient, normalised. */
function normalAt(f: Field, x: number, y: number, z: number, e = 0.35): [number, number, number] {
  const nx = f(x + e, y, z) - f(x - e, y, z)
  const ny = f(x, y + e, z) - f(x, y - e, z)
  const nz = f(x, y, z + e) - f(x, y, z - e)
  const l = Math.hypot(nx, ny, nz) || 1
  return [nx / l, ny / l, nz / l]
}

/**
 * The field's zero surface as triangles (surface nets): one vertex per grid cell
 * the surface passes through, moved onto the surface, joined across every grid
 * edge that crosses it. Closed wherever the box holds the whole shape.
 */
export function surfaceNets(f: Field, lo: number[], hi: number[], cell: number): THREE.BufferGeometry {
  const steps = netSteps(f, lo, hi, cell)
  for (;;) {
    const step = steps.next()
    if (step.done) return step.value
  }
}

/** The same work, stopping often enough for the page to stay responsive. */
function* netSteps(f: Field, lo: number[], hi: number[], cell: number): Generator<void, THREE.BufferGeometry> {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i]! - lo[i]!) / cell) + 1)
  const [nx, ny, nz] = n as [number, number, number]
  const v = new Float32Array(nx * ny * nz)
  // Sample block by block; a block far from the surface is filled from its middle.
  const B = 4
  const reach = cell * B * 1.1
  for (let bz = 0; bz < nz; bz += B) {
    for (let by = 0; by < ny; by += B) {
      for (let bx = 0; bx < nx; bx += B) {
        const mid = f(lo[0]! + (bx + B / 2) * cell, lo[1]! + (by + B / 2) * cell, lo[2]! + (bz + B / 2) * cell)
        const far = Math.abs(mid) > reach
        for (let z = bz; z < Math.min(bz + B, nz); z++)
          for (let y = by; y < Math.min(by + B, ny); y++)
            for (let x = bx; x < Math.min(bx + B, nx); x++)
              v[(z * ny + y) * nx + x] = far ? mid : f(lo[0]! + x * cell, lo[1]! + y * cell, lo[2]! + z * cell)
      }
      yield
    }
  }
  const stride = [1, nx, nx * ny]
  // The twelve edges of a cell as offsets from its first corner, found once.
  const edges = Array.from({ length: 12 }, (_, e) => {
    const axis = e >> 2
    const o = [0, 0, 0]
    o[(axis + 1) % 3] = e & 1
    o[(axis + 2) % 3] = (e >> 1) & 1
    return { axis, o, a: o[0]! * stride[0]! + o[1]! * stride[1]! + o[2]! * stride[2]! }
  })
  const corners = edges.slice(0, 4).flatMap((e) => [e.a, e.a + 1])
  const ids = new Int32Array(nx * ny * nz).fill(-1)
  const pos: number[] = [], nor: number[] = [], idx: number[] = []
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        const base = (z * ny + y) * nx + x
        // Most cells are wholly in or out.
        const inside = v[base]! < 0
        let k = 1
        while (k < 8 && v[base + corners[k]!]! < 0 === inside) k++
        if (k === 8) continue
        let sx = 0, sy = 0, sz = 0, count = 0
        for (let e = 0; e < 12; e++) {
          const { axis, o, a: at } = edges[e]!
          const a = v[base + at]!
          const b = v[base + at + stride[axis]!]!
          if (a < 0 === b < 0) continue
          const t = a / (a - b)
          sx += axis === 0 ? t : o[0]!
          sy += axis === 1 ? t : o[1]!
          sz += axis === 2 ? t : o[2]!
          count++
        }
        let px = lo[0]! + (x + sx / count) * cell
        let py = lo[1]! + (y + sy / count) * cell
        let pz = lo[2]! + (z + sz / count) * cell
        const nn = normalAt(f, px, py, pz)
        const d = Math.max(-cell / 2, Math.min(cell / 2, f(px, py, pz)))
        px -= nn[0] * d; py -= nn[1] * d; pz -= nn[2] * d
        // The vertex moved less than half a cell, so the normal found before the move still holds.
        ids[base] = pos.length / 3
        pos.push(px, py, pz)
        nor.push(...nn)
      }
      yield
    }
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const base = (z * ny + y) * nx + x
        const inside = v[base]! < 0
        for (let axis = 0; axis < 3; axis++) {
          const at = axis === 0 ? x : axis === 1 ? y : z
          if (at >= n[axis]! - 1) continue
          if (v[base + stride[axis]!]! < 0 === inside) continue
          const u = (axis + 1) % 3, w = (axis + 2) % 3
          const pu = u === 0 ? x : u === 1 ? y : z
          const pw = w === 0 ? x : w === 1 ? y : z
          if (!pu || !pw || pu >= n[u]! - 1 || pw >= n[w]! - 1) continue
          const su = stride[u]!, sw = stride[w]!
          const c0 = ids[base - su - sw]!, c1 = ids[base - sw]!, c2 = ids[base]!, c3 = ids[base - su]!
          if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) continue
          // wound so the face looks from inside to outside
          if (inside) idx.push(c0, c1, c2, c0, c2, c3)
          else idx.push(c0, c2, c1, c0, c3, c2)
        }
      }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setIndex(idx)
  return geo
}

const rgb = (hex: string): THREE.Vector3 => {
  const n = parseInt(hex.slice(1), 16)
  return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

const VERT = /* glsl */ `
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vP = position;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`

/**
 * The drawing's flat colours under a soft two-tone light: a warm shadow side, a
 * broad lit side, a small highlight, a darker turning edge and a warm light on
 * the edge facing away from the key. Markings are volumes tested per pixel, so
 * their edges stay crisp at any size. Colours go out as authored (sRGB).
 */
const FRAG = /* glsl */ `
  uniform vec3 base;
  uniform vec3 shade;
  uniform vec3 turn;
  uniform vec3 rim;
  uniform vec3 glint;
  uniform float gloss;
  uniform int count;
  uniform vec3 pAt[${MAX_PAINT}];
  uniform vec3 pR[${MAX_PAINT}];
  uniform vec2 pTurn[${MAX_PAINT}];
  uniform vec4 pColor[${MAX_PAINT}];
  uniform float pSoft[${MAX_PAINT}];
  uniform float pZig[${MAX_PAINT}];
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vec3 c = base;
    float aa = length(fwidth(vP));
    for (int i = 0; i < ${MAX_PAINT}; i++) {
      if (i >= count) break;
      vec3 d = vP - pAt[i];
      d.xy = vec2(d.x * pTurn[i].x - d.y * pTurn[i].y, d.x * pTurn[i].y + d.y * pTurn[i].x);
      float r = length(d / pR[i]);
      if (pZig[i] > 0.0 && d.y < 0.0) {
        float a = atan(d.x / pR[i].x, -d.y / pR[i].y);
        float notch = abs(fract(a / 0.56 + 0.5) * 2.0 - 1.0);
        r /= 1.0 - pZig[i] * notch * smoothstep(0.0, 0.5, -d.y / pR[i].y);
      }
      float k0 = length(d / (pR[i] * pR[i]));
      float dist = r * (r - 1.0) / max(k0, 1e-5);
      float w = max(pSoft[i], aa * 0.7);
      c = mix(c, pColor[i].rgb, pColor[i].a * (1.0 - smoothstep(-w, w, dist)));
    }
    vec3 n = normalize(vN);
    vec3 v = normalize(vView);
    vec3 L = normalize(vec3(-0.45, 0.65, 0.62));
    float l = dot(n, L);
    // deep in the shade, pale where it turns to the key, as the drawing's gradients
    vec3 shadow = c * shade;
    vec3 lit = min(vec3(1.0), c * 0.99 + vec3(0.012, 0.022, 0.03));
    vec3 col = mix(shadow, lit, smoothstep(-0.35, 0.95, l));
    col = mix(col, min(vec3(1.0), col + glint), 0.7 * smoothstep(0.55, 1.0, l));
    float edge = 1.0 - abs(dot(n, v));
    col *= mix(vec3(1.0), turn, smoothstep(0.45, 1.0, edge));
    col += rim * 0.14 * smoothstep(0.62, 0.95, edge) * smoothstep(0.0, 0.7, dot(n, normalize(vec3(0.8, 0.2, -0.2))));
    if (gloss > 0.0) col += gloss * pow(max(dot(n, normalize(L + v)), 0.0), 24.0);
    gl_FragColor = vec4(col, 1.0);
  }
`

function material(mesh: SculptMesh, base: Tone3D = {}): THREE.ShaderMaterial {
  const tone = { ...base, ...mesh.tone }
  const paint: readonly SculptPaint[] = mesh.paint ?? []
  if (paint.length > MAX_PAINT) throw new Error(`${mesh.name}: more than ${MAX_PAINT} paint volumes`)
  const fill = <T>(make: (p: SculptPaint | undefined) => T): T[] => Array.from({ length: MAX_PAINT }, (_, i) => make(paint[i]))
  return new THREE.ShaderMaterial({
    uniforms: {
      base: { value: rgb(mesh.color) },
      shade: { value: new THREE.Vector3(...(tone.shade ?? [0.87, 0.64, 0.42])) },
      turn: { value: new THREE.Vector3(...(tone.turn ?? [0.9, 0.8, 0.74])) },
      rim: { value: new THREE.Vector3(...(tone.rim ?? [1, 0.72, 0.45])) },
      glint: { value: new THREE.Vector3(...(tone.glint ?? [0.02, 0.13, 0.17])) },
      gloss: { value: mesh.gloss ?? 0 },
      count: { value: paint.length },
      pAt: { value: fill((p) => new THREE.Vector3(...(p ? world(p.at) : [0, 0, 0]))) },
      pR: { value: fill((p) => new THREE.Vector3(...(p?.r ?? [1, 1, 1]))) },
      pTurn: { value: fill((p) => new THREE.Vector2(Math.cos((p?.rot ?? 0) * D2R), Math.sin((p?.rot ?? 0) * D2R))) },
      pColor: { value: fill((p) => new THREE.Vector4(...(p ? rgb(p.color).toArray() : [0, 0, 0]), p?.opacity ?? 1)) },
      pSoft: { value: fill((p) => p?.soft ?? 0.3) },
      pZig: { value: fill((p) => p?.zig ?? 0) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  })
}

/** An edge line of constant width: the same surface pushed out, back faces only. */
function outlineMaterial(color: string, width: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: rgb(color) }, width: { value: width } },
    vertexShader:
      'uniform float width; attribute float lineW; varying float vW; void main() { vW = lineW; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * width * lineW, 1.0); }',
    fragmentShader: 'uniform vec3 color; varying float vW; void main() { if (vW < 0.35) discard; gl_FragColor = vec4(color, 1.0); }',
    side: THREE.BackSide,
  })
}

/** How far along +z (world) the surface is, seen from the front at (x, y). */
function frontOf(f: Field, x: number, y: number, fallback: number): number {
  let z = 90
  for (let i = 0; i < 200; i++) {
    const d = f(x, y, z)
    if (d < 0.02) return z
    z -= Math.max(0.05, d * 0.8)
    if (z < -90) break
  }
  return fallback
}

/** A filled ellipse as a fan of rings, each point set in depth by `z`. */
function patch(cx: number, cy: number, rx: number, ry: number, z: (x: number, y: number) => number): THREE.BufferGeometry {
  const R = 8, S = 36
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= R; i++)
    for (let j = 0; j < S; j++) {
      const a = (j / S) * Math.PI * 2
      const x = cx + rx * (i / R) * Math.cos(a)
      const y = cy + ry * (i / R) * Math.sin(a)
      pos.push(x, y, z(x, y))
    }
  for (let i = 0; i < R; i++)
    for (let j = 0; j < S; j++) {
      const a = i * S + j, b = i * S + ((j + 1) % S), c = a + S, d = b + S
      idx.push(a, c, b, b, c, d)
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  return geo
}

/** Blend the light and fade the edge line where `m` grows out of another part. */
function joinTo(geo: THREE.BufferGeometry, f: Field, m: SculptMesh, sculpt: NonNullable<CharacterSpec['body3d']>['sculpt']): void {
  const pos = geo.getAttribute('position')
  const nor = geo.getAttribute('normal')
  const lineW = new Float32Array(pos.count).fill(1)
  const other = m.join && sculpt?.[m.join.to]?.meshes[0]
  if (m.join && other) {
    const g = sculptField(other.shapes)
    const both: Field = (x, y, z) => {
      const a = f(x, y, z), b = g(x, y, z)
      const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / 14))
      return b + (a - b) * h - 14 * h * (1 - h)
    }
    const [cx, cy, cz] = world(m.join.at)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      const t = Math.max(0, Math.min(1, (Math.hypot(x - cx, y - cy, z - cz) / m.join.r - 0.5) * 2))
      if (t >= 1) continue
      const w = 1 - t * t * (3 - 2 * t)
      const n = normalAt(both, x, y, z, 2)
      const v = new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)).lerp(new THREE.Vector3(...n), w).normalize()
      nor.setXYZ(i, v.x, v.y, v.z)
      lineW[i] = 1 - w
    }
  }
  geo.setAttribute('lineW', new THREE.BufferAttribute(lineW, 1))
}

/**
 * Surfaces already made, so that a second copy of a character costs almost
 * nothing. The arrays are only read; each model still disposes what it drew
 * with, and three uploads them again for whoever is left.
 */
const made = new WeakMap<SculptMesh, { beside: SculptMesh | undefined; geo: THREE.BufferGeometry }>()

/** How long one piece of the build may hold the page before it lets go, in ms. */
const SLICE = 12

/** A turn of the event loop without the few milliseconds a nested timer waits. */
const breathe = (): Promise<void> => new Promise((resolve) => {
  const channel = new MessageChannel()
  channel.port1.onmessage = () => {
    channel.port1.close()
    resolve()
  }
  channel.port2.postMessage(0)
})

/**
 * Replace a built model's stand-in shapes with the character's sculpt, in short
 * pieces. Stops for good once `isCurrent` says the model was abandoned.
 */
export function sculptModel(built: BuiltModel, spec: CharacterSpec, isCurrent: () => boolean): Promise<void> {
  const key = spec.body3d!.sculpt!
  // Copies of one character queue, so only the first pays for its surfaces.
  const turn = (queue.get(key) ?? Promise.resolve()).then(() => build(built, spec, isCurrent))
  queue.set(key, turn.catch(() => {}))
  return turn
}

const queue = new WeakMap<object, Promise<void>>()

async function build(built: BuiltModel, spec: CharacterSpec, isCurrent: () => boolean): Promise<void> {
  const steps = sculptSteps(built, spec)
  let since = performance.now()
  while (isCurrent() && !steps.next().done) {
    if (performance.now() - since < SLICE) continue
    await breathe()
    since = performance.now()
  }
}

function* sculptSteps(built: BuiltModel, spec: CharacterSpec): Generator<void, void> {
  const b = spec.body3d!
  const sculpt = b.sculpt!
  const owned: Array<{ dispose(): void }> = []
  const own = <T extends { dispose(): void }>(x: T): T => {
    owned.push(x)
    return x
  }
  built.disposers.push(() => {
    for (const o of owned.splice(0)) o.dispose()
  })
  let head: Field | null = null
  let jaw: THREE.Object3D | null = null
  for (const [name, layer] of Object.entries(sculpt) as Array<[LayerName, NonNullable<typeof sculpt[LayerName]>]>) {
    const joint = built.joints.get(name)
    if (!joint) continue
    const pivot = artToWorld(b.layers[name]!.pivot)
    for (const c of joint.node.children) if ((c as THREE.Mesh).isMesh) c.visible = false
    const holder = new THREE.Group()
    holder.name = `sculpt-${name}`
    holder.position.copy(pivot).negate()
    joint.node.add(holder)
    const add = function* (m: SculptMesh, parent: THREE.Object3D): Generator<void, Field> {
      const f = sculptField(m.shapes)
      const beside = m.join && sculpt[m.join.to]?.meshes[0]
      let shared = made.get(m)
      if (!shared || shared.beside !== beside) {
        const cell = m.cell ?? 1.7
        const [lo, hi] = bounds(m.shapes, cell * 3)
        const geo = yield* netSteps(f, lo, hi, cell)
        joinTo(geo, f, m, sculpt)
        made.set(m, (shared = { beside, geo }))
      }
      const geo = own(shared.geo)
      if (m.axle) {
        // as the jaw: a group turning about the axle, its meshes still in art-world space
        const at = new THREE.Vector3(...world(m.axle.at))
        const axle = new THREE.Group()
        axle.name = `axle-${m.name}`
        axle.position.copy(at)
        const inner = new THREE.Group()
        inner.position.copy(at).negate()
        axle.add(inner)
        parent.add(axle)
        built.axles.push({ node: axle, along: m.axle.along })
        parent = inner
      }
      const mesh = new THREE.Mesh(geo, own(material(m, b.tone)))
      mesh.name = `skin-${m.name}`
      parent.add(mesh)
      const line = m.outline ?? 0.8
      if (line > 0) {
        const hull = new THREE.Mesh(geo, own(outlineMaterial(m.line ?? b.tone?.line ?? '#8f3d10', line)))
        hull.name = `line-${m.name}`
        parent.add(hull)
      }
      return f
    }
    for (const m of layer.meshes) {
      const f = yield* add(m, holder)
      if (name === b.face.layer && !head) head = f
    }
    if (layer.jaw) {
      // a group turning about the hinge, its meshes still in art-world space
      const hinge = new THREE.Vector3(...world(layer.jaw.hinge))
      jaw = new THREE.Group()
      jaw.name = 'jaw'
      jaw.position.copy(hinge)
      const inner = new THREE.Group()
      inner.position.copy(hinge).negate()
      jaw.add(inner)
      holder.add(jaw)
      for (const m of layer.jaw.meshes) yield* add(m, inner)
      for (const m of layer.jaw.tongue ?? []) yield* add(m, inner)
      for (const m of layer.jaw.inside ?? []) yield* add(m, holder)
    }
    for (const l of layer.lines ?? []) {
      const mat = own(new THREE.MeshBasicMaterial({ color: l.color }))
      for (const points of l.points) {
        const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...world(p))))
        const mesh = new THREE.Mesh(own(new THREE.TubeGeometry(curve, 20, l.r, 6, false)), mat)
        mesh.name = `skin-${l.name}`
        holder.add(mesh)
      }
    }
  }
  yield
  if (head && built.face) seatFace(built, spec, head, jaw, own)
}

/** Sit the face rig on the sculpted head, its flat features curved to follow it. */
function seatFace(built: BuiltModel, spec: CharacterSpec, head: Field, jaw: THREE.Object3D | null, own: <T extends { dispose(): void }>(x: T) => T): void {
  const b = spec.body3d!
  const face = built.face!
  const pivot = artToWorld(b.layers[b.face.layer]!.pivot)
  const Z = new THREE.Vector3(0, 0, 1)
  // The mouth asks for the head's depth at every vertex of every shape, so the
  // answers are kept on a one-unit grid and read between its points.
  const depths = new Map<number, number>()
  const sample = (x: number, y: number): number => {
    const key = y * 1024 + x
    let z = depths.get(key)
    if (z === undefined) depths.set(key, (z = frontOf(head, x - 100, GROUND_Y - y, b.face.mouth.z)))
    return z
  }
  const surface = (ax: number, ay: number): number => {
    const x = Math.floor(ax), y = Math.floor(ay)
    const u = ax - x, v = ay - y
    return (sample(x, y) * (1 - u) + sample(x + 1, y) * u) * (1 - v) + (sample(x, y + 1) * (1 - u) + sample(x + 1, y + 1) * u) * v
  }
  const place = (node: THREE.Object3D, x: number, y: number, lift: number, tilt: number): void => {
    const z = surface(x, y)
    const nn = normalAt(head, x - 100, GROUND_Y - y, z, 4)
    node.position.copy(artToWorld([x, y, z + lift]).sub(pivot))
    node.quaternion.setFromUnitVectors(Z, new THREE.Vector3(nn[0] * tilt, nn[1] * tilt, Math.max(0.2, nn[2])).normalize())
  }
  const r = spec.eyes.r
  face.brows.forEach((br, i) => place(br.node, spec.eyes.x[i]!, b.face.brows.y, 2, 0.8))
  place(face.mouth.node, b.face.mouth.x, b.face.mouth.y, 0.6, 0.8)

  const flat = (color: THREE.ColorRepresentation, opacity = 1): THREE.MeshBasicMaterial =>
    own(new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }))
  const eyeDepth: Array<(x: number, y: number) => number> = []
  face.eyes.forEach((eye, i) => {
    place(eye.node, spec.eyes.x[i]!, spec.eyes.y, 0, 0.75)
    const origin = eye.node.position.clone().add(pivot)
    // Depth of the head under eye-local (x, y), along the eye's own axis.
    const depth = (x: number, y: number): number => {
      const p = new THREE.Vector3(x, y, 16).applyQuaternion(eye.node.quaternion).add(origin)
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(eye.node.quaternion)
      let t = 0
      for (let s = 0; s < 120 && t < 24; s++) {
        const d = head(p.x + dir.x * t, p.y + dir.y * t, p.z + dir.z * t)
        if (d < 0.02) break
        t += Math.max(0.04, d * 0.8)
      }
      return 16 - Math.min(t, 24)
    }
    const rx = r * 1.1, ry = r * 1.28
    // A shallow dome over the fur: an eyeball's curve, not a disc standing off it.
    const dome = (x: number, y: number): number => depth(x, y) + 0.4 + r * 0.2 * Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2)
    eyeDepth[i] = dome
    const ref = i + 1
    const inside = <T extends THREE.Material>(m: T): T => {
      Object.assign(m, {
        stencilWrite: true, stencilRef: ref, stencilFunc: THREE.EqualStencilFunc,
        stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp,
        depthTest: false, depthWrite: false,
      })
      return m
    }
    // The face's own decals (closed, heart and lidded eyes) stay.
    for (const c of eye.node.children) if (c !== eye.iris && !c.name.startsWith('fx-')) c.visible = false
    for (const c of eye.iris.children) c.visible = false
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, order: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(own(geo), mat)
      mesh.renderOrder = order
      parent.add(mesh)
      return mesh
    }
    const white = flat(b.face.eyes.sclera ?? '#fdfdff')
    Object.assign(white, { stencilWrite: true, stencilRef: ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp })
    add(eye.node, patch(0, 0, rx, ry, dome), white, 1)
    const ri = r * 0.82
    // The iris sits where the 2D one does; gaze moves its group.
    eye.iris.position.set(0, 0, 0)
    add(eye.iris, patch(0, 0, ri, ri, dome), inside(flat(b.face.eyes.iris)), 2)
    add(eye.iris, patch(0, -r * 0.05, ri * 0.58, ri * 0.58, dome), inside(flat('#140c05')), 2.1)
    add(eye.node, patch(0, r * 1.07, r * 1.32, r * 0.82, dome), inside(flat('#2a1e12', 0.15)), 3)
    add(eye.node, patch(0, -r * 1.55, r * 1.32, eyeLidRy(r, 0, 0), dome), inside(flat(spec.lidColor)), 3.1)
    add(eye.node, patch(-r * 0.32, r * 0.36, r * 0.3, r * 0.3, dome), inside(flat('#ffffff')), 3.2)
    add(eye.node, patch(r * 0.28, -r * 0.3, r * 0.14, r * 0.14, dome), inside(flat('#ffffff', 0.85)), 3.2)
    // the lid line: a thin dark rim round the white
    const pts = Array.from({ length: 48 }, (_, k) => {
      const a = (k / 48) * Math.PI * 2
      const x = rx * Math.cos(a), y = ry * Math.sin(a)
      return new THREE.Vector3(x, y, dome(x, y))
    })
    add(eye.node, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 64, 0.55, 6, true), flat(b.tone?.eyeLine ?? '#8a3a12'), 3.3)
    eye.travel = r * 0.4
  })
  // Brows as the 2D strokes them, built along y like the capsule they replace.
  face.brows.forEach((br) => {
    for (const c of br.mesh.children) c.visible = false
    const path = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, -br.half, 0), new THREE.Vector3(2, 0, 0), new THREE.Vector3(0, br.half, 0))
    br.mesh.geometry = own(new THREE.TubeGeometry(path, 20, 1.5, 8, false))
    br.mesh.scale.set(1, 1, 1)
    br.mesh.material = flat(spec.browColor)
  })
  // The mouth is drawn on one near-upright plane at the front of the muzzle, so
  // it reads face on as the 2D one does; the jaw drops to meet its lower edge,
  // which is what shows from the side.
  const { x: mx, y: my } = b.face.mouth
  const front = surface(mx, my - 4) - 2.6
  let beak: Beak | null = null
  const makeBeak = (): Beak => {
    const skin = (color: string): THREE.Material => own(material({ name: 'beak', color, shapes: [] }))
    const made = new Beak(face.mouth.node.parent!, {
      surface,
      local: (x, y, z) => artToWorld([x, y, z]).sub(pivot).toArray(),
      cx: mx,
      cy: my,
      upper: skin('#ffb51f'),
      lower: skin('#e58600'),
      inside: own(new THREE.MeshBasicMaterial({ color: '#6b1d12', side: THREE.DoubleSide })),
      tongue: skin('#ff7a95'),
      line: own(outlineMaterial('#8a4a00', 0.8)),
    })
    built.disposers.push(() => made.clear())
    return made
  }
  face.fx?.drape(surface, () => {}, (i, x, y) => eyeDepth[i]!(x, y), {
    map: (x, y) => {
      const dx = x - mx
      // below the lip line the drawing's drop would hang past the chin
      const py = y > my ? my + (y - my) * 0.62 : y - 1
      return [x, py, front - dx * dx * 0.032 - Math.max(0, py - my - 3) * 0.25]
    },
    open: (lowest) => {
      if (jaw) jaw.rotation.x = lowest === null ? 0 : Math.min(0.5, Math.max(0, lowest - my - 1.5) / 20)
    },
    beak: (shapes, mouth) => (beak ??= makeBeak()).draw(shapes, mouth),
  })
}
