import test from 'node:test'
import assert from 'node:assert/strict'
import { CHARACTERS, planGesture } from '../dist/index.js'
import { GESTURES_3D, armPose, armRig } from '../dist/three/index.js'
import { boundArm } from '../dist/three/arms.js'

const has = () => true
const earParts = (g) => planGesture(g, 'idle', null, has).parts.filter((p) => /lyr-(ear|tail)/.test(p.layer))

test('nod, shrug, bow and the big arm gestures add their ear swing to the posture', () => {
  for (const g of ['nod', 'shrug', 'bow', 'wave', 'clap', 'cheer', 'highfive']) {
    const parts = earParts(g)
    assert.ok(parts.length >= 2, `${g} moves no ears`)
    for (const p of parts) {
      assert.equal(p.add, true, `${g} ${p.layer} would replace the posture`)
      assert.equal(p.optional, true)
      assert.ok(p.action.poses.some((q) => Math.abs(q.rot) >= 5), `${g} ${p.layer} does not swing`)
      assert.equal(Math.abs(p.action.poses.at(-1).rot), 0, `${g} ${p.layer} does not come back`)
    }
  }
})

test('a character without ears or a tail is planned without them', () => {
  const plan = planGesture('cheer', 'idle', null, (l) => !/lyr-(ear|tail)/.test(l))
  assert.ok(plan.parts.every((p) => !/lyr-(ear|tail)/.test(p.layer)))
})

test('in 2D a wave is raised well above a level point, on every character with both', () => {
  const peak = (poses) => Math.max(...poses.map((p) => Math.abs(p.rot ?? 0)))
  let checked = 0
  for (const [slug, spec] of Object.entries(CHARACTERS)) {
    const wave = spec.gestureArms?.wave?.['lyr-nearArm']
    const point = spec.gestureArms?.point?.['lyr-nearArm']
    if (!wave || !point || slug === 'simorgh' || slug === 'fili') continue
    checked++
    assert.ok(peak(wave) - peak(point) >= 40, `${slug}: wave ${peak(wave)}, point ${peak(point)}`)
  }
  assert.ok(checked >= 12, `only ${checked} characters`)
})

test('in 3D a wave is held near upright and a point level', () => {
  const [wave] = GESTURES_3D.wave.parts
  const [point] = GESTURES_3D.point.parts
  for (const key of wave.keys.filter((k) => k !== 'rest')) assert.ok(key.out >= 135, `wave out ${key.out}`)
  for (const key of point.keys.filter((k) => k !== 'rest')) assert.ok(key.out <= 95, `point out ${key.out}`)
})

test('clapDrop reaches the arm rig, and only the characters that need it have one', () => {
  assert.equal(armRig(CHARACTERS.roozi, 'nearArm').drop, 11)
  assert.equal(armRig(CHARACTERS.nilu, 'farArm').drop, 8)
  assert.equal(armRig(CHARACTERS.ava, 'nearArm').drop, undefined)
})

test('the trunk goes back and forth in a 3D wave instead of holding one pose', () => {
  const rig = armRig(CHARACTERS.fili, 'nearArm')
  const [wave] = GESTURES_3D.wave.parts
  const [out, back] = wave.keys.slice(0, 2).map((k) => boundArm(rig, armPose(rig, k)))
  assert.ok(Math.abs(out.rot - back.rot) >= 15, `rot ${out.rot} and ${back.rot}`)
})
