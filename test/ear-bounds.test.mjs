import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CHARACTERS, EMOTIONS, GESTURE_NAMES, planGesture, sampleAction, samplePhase, GAITS,
  renderActorSVG, defaultFrame,
} from '../dist/index.js'
import { CARRIER_ORIGIN } from '../dist/render.js'
import { ELEPHANT } from '../dist/characters/provisional.js'

/**
 * The elephant's ears are the widest thing about it. A held pose (any emotion,
 * standing or leaning into a walk) keeps them inside the 200×200 art box, where
 * a static SVG is cut off. A gesture may carry them past it, since the live rig
 * draws beyond its box, but only by `SPILL`, well inside the margin ThreeActor
 * reserves (32 a side, 44 on top). The pose chain is composed here, ear
 * outwards, from what the renderer and the gesture planner themselves emit.
 */
const SPILL = { side: 14, top: 20 }
const spec = CHARACTERS[ELEPHANT.slug]

/** How far the ear springs are let swing past the posture, degrees. */
const FLOP = spec.motion.secondary.layers.earL.limit

const points = (art) => [...art.matchAll(/<path d="([^"]*)"/g)].flatMap(([, d]) => {
  // Sampled along the curves: `M` then `C` segments and `Z`.
  const n = d.match(/-?\d*\.?\d+/g).map(Number)
  const out = []
  let [x, y] = n
  for (let i = 2; i + 5 < n.length; i += 6) {
    const [ax, ay, bx, by, cx, cy] = n.slice(i, i + 6)
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, u = 1 - t
      out.push([u ** 3 * x + 3 * u * u * t * ax + 3 * u * t * t * bx + t ** 3 * cx,
        u ** 3 * y + 3 * u * u * t * ay + 3 * u * t * t * by + t ** 3 * cy])
    }
    ;[x, y] = [cx, cy]
  }
  return out
})

/** CSS order: scale, then rotate, then translate, all about `origin`. */
function place(p, pose, [ox, oy]) {
  const { x = 0, y = 0, rot = 0, sx = 1, sy = 1 } = pose
  const c = Math.cos((rot * Math.PI) / 180), s = Math.sin((rot * Math.PI) / 180)
  const dx = (p[0] - ox) * sx, dy = (p[1] - oy) * sy
  return [ox + x + dx * c - dy * s, oy + y + dx * s + dy * c]
}

/** The transform the static renderer wrote on the group of this class. */
function baked(svg, cls) {
  const tag = new RegExp(`<g class="${cls}"[^>]*>`).exec(svg)?.[0] ?? ''
  const css = /transform:([^;"]*)/.exec(tag)?.[1] ?? ''
  const nums = (name) => new RegExp(`${name}\\(([^)]*)\\)`).exec(css)?.[1].split(',').map(parseFloat)
  const [x = 0, y = 0] = nums('translate') ?? []
  const [rot = 0] = nums('rotate') ?? []
  const [sx = 1, sy = sx] = nums('scale') ?? []
  return { x, y, rot, sx, sy }
}

const origin = (css) => css.split(' ').map(parseFloat)

/** Every whole-body pose a gesture or the walk passes through. */
function bodyPoses() {
  const out = [['still', {}]]
  for (const g of GESTURE_NAMES) {
    const plan = planGesture(g, 'idle', null, (l) => l === 'rig-body' || !!spec.body3d.layers[l.slice(4)], spec.gestureFallback, spec)
    for (const part of plan.parts ?? []) {
      // A turn about the vertical only narrows the figure.
      if (part.layer !== 'rig-body') continue
      for (let i = 0; i <= 60; i++) out.push([g, sampleAction(part.action, i / 60)])
    }
  }
  return out
}

/** Worst distance past each allowed edge, over every emotion and the given body poses. */
function cut(gestures, allow) {
  const { layers } = spec.render({ emotion: { squint: 0, wide: 0, brow: 'idle', mouth: 'smile' }, intensity: 1 })
  const poses = gestures ? bodyPoses() : [['still', {}]]
  if (gestures) assert.ok(poses.length > 500, 'the gestures were sampled')
  const bad = new Map()
  for (const emotion of Object.keys(EMOTIONS)) {
    for (const locomotion of gestures ? ['idle'] : ['idle', 'walk']) {
      const svg = renderActorSVG(spec, { ...defaultFrame(spec.slug), emotion, intensity: 1, locomotion })
      const root = locomotion === 'walk'
        ? Array.from({ length: 12 }, (_, i) => samplePhase(GAITS.walk.tracks.root, i / 12))
        : [baked(svg, 'rig-root')]
      for (const ear of ['earL', 'earR']) {
        for (const flop of [-FLOP, 0, FLOP]) {
          const own = { ...baked(svg, `lyr-${ear}`) }
          own.rot += flop
          const onTorso = points(layers[ear].art).map((p) =>
            place(place(p, own, layers[ear].origin), baked(svg, 'lyr-torso'), layers.torso.origin))
          for (const [name, body] of locomotion === 'walk' ? [['walk', {}]] : poses) {
            for (const r of root) {
              for (const q of onTorso) {
                const [x, y] = place(place(q, body, origin(CARRIER_ORIGIN.body)), r, origin(CARRIER_ORIGIN.root))
                const sides = { left: -x - allow.side, right: x - 200 - allow.side, top: -y - allow.top, bottom: y - 200 }
                for (const [side, over] of Object.entries(sides)) {
                  const key = `${emotion} ${name} ${side}`
                  if (over > (bad.get(key) ?? 0)) bad.set(key, over)
                }
              }
            }
          }
        }
      }
    }
  }
  return [...bad].map(([k, v]) => `${k}: ${v.toFixed(1)}`)
}

test('no emotion or walking lean puts the elephant\'s ears outside the art box', () => {
  assert.deepEqual(cut(false, { side: 0, top: 0 }), [])
})

test('no gesture carries the elephant\'s ears far past the art box', () => {
  assert.deepEqual(cut(true, SPILL), [])
})
