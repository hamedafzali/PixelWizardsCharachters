import type { CharacterSpec } from '../types.js';
/**
 * The character roster. Each spec renders illustration-grade "premium flat"
 * art — form gradients + a core-shadow overlay for volume, rim light, sculpted
 * eyes, blush and secondary detail — and exposes the rig hooks
 * (`.iris`, `.browsG`, `#mouthG`). Core-shadow gradient ids are namespaced per
 * character so multiple characters can share one document.
 */
/**
 * Roozi — the reference implementation of the articulated rig. Its art is split
 * into {@link RigLayers} with a pivot per layer, so the rig rotates limbs
 * instead of re-rendering them. The remaining roster still returns flat `art`
 * and keeps working unchanged; see the layer table in the README.
 *
 * A fox has no arms in the original drawing, so the arm layers are newly drawn
 * here rather than extracted — that is the real cost of articulation, and it is
 * per character.
 */
export declare const roozi: CharacterSpec;
/**
 * Ava — a girl: head, hair and a dress. Converted third, after Roozi and Boomi.
 *
 * Structurally she breaks from both:
 *
 * - **No legs.** They are under the dress, and a walking girl in a long dress
 *   is drawn with a swinging hem, not with visible feet. `walk` therefore
 *   cannot be phase-driven for her and correctly falls back to the CSS body
 *   animation — the first converted character to use that path.
 * - **Arms are newly drawn**, like Roozi's. The far arm paints behind the dress
 *   and the near arm in front, which the layer paint order already handles.
 * - **She keeps a head layer.** Her neck is hidden by hair, but head and dress
 *   are two distinct forms meeting on a determinate line at y≈140, so the pivot
 *   is measured, not invented. That is the distinction the authoring rule is
 *   drawing; see the note on {@link RigLayers}.
 * - **No ears, no tail.** The shared presets still compute `ears` and `tail`
 *   droop; both land on nothing.
 */
export declare const ava: CharacterSpec;
/**
 * Pashmak — a two-lobe fluffball: a head sphere sitting on a body sphere, with ear
 * tufts and a curl of tail. What it breaks:
 *
 * - **No arms and no legs.** The side strokes are whiskers, not limbs, and the
 *   body meets the ground directly. So *neither* gait can be phase-driven and
 *   pashmak is the first character on the CSS fallback path for both walk and
 *   fly — ava only exercised the walk half of that branch.
 * - **The head/body line is a silhouette notch, not an edge.** The two lobes
 *   overlap and their gradients are near neighbours, so nothing is *drawn* at
 *   the joint. It is still measured, not invented: the lobe boundaries cross at
 *   y≈113.5, which is where the outline visibly pinches. See the authoring rule.
 * - **Ears and tail both exist**, so unlike boomi and ava the shared posture
 *   preset reaches every channel it has except `arms`.
 */
export declare const pashmak: CharacterSpec;
/**
 * Laki — a turtle, and the first character whose head belongs *behind* its body.
 * What it breaks:
 *
 * - **Head under the shell.** The rim at y≈78 is the hardest joint on the
 *   roster — a real edge with a real colour change — so the pivot is not in
 *   doubt. But the head was drawn *over* the shell, so rotating about that rim
 *   slid the disc across the shell face instead of craning out from under it.
 *   The shell therefore lives in `torsoFront`, which paints after the head.
 * - **Four legs into two leg slots.** The front flippers map to
 *   `nearLeg`/`farLeg` and the back flippers to `nearArm`/`farArm`. That is not
 *   a fudge: the walk table swings each arm opposite the leg on its own side,
 *   which is exactly the diagonal a quadruped trots on.
 * - **Consequently it is `fly`-drivable**, structurally, because it has
 *   "arms". Nothing should ever ask a turtle to fly — see the note in the port
 *   report about `canDrive` being structural rather than intentional.
 */
export declare const laki: CharacterSpec;
/**
 * Tondpa — the fifth character on the articulated rig. What it adds to the
 * roster:
 *
 * - **A determinate seam with no visible line.** The head circle crosses the
 *   body ellipse at y≈121.1 (±21.1 wide, an 11-unit-deep overlap lens), so the
 *   pivot is measured, not argued. But both forms carry the *same* `tpB` fill,
 *   so the seam is invisible at rest and an ordering or range error would not
 *   show up by eye — only as a gap opening at a posture extreme. Hence the
 *   swept guard below rather than a rest-pose check.
 * - **Feet, not legs.** The two pads at (80,178) and (120,178) are the only
 *   leg art: flat ovals half-tucked under the body with no drawn leg and no
 *   hip anywhere to measure. A pivot at the pad's own attachment gives a
 *   3-unit wobble, not a stride; a pivot deep inside the body mass would be
 *   invented, which is exactly what the authoring rule forbids. So there is no
 *   `farLeg`/`nearLeg`, and `walk` falls back — permanently, like Ava's legs
 *   under her dress. The name is an irony the drawing does not support.
 * - **Nothing arm-shaped at all**, so unlike Laki there is no `fly` leak to
 *   withhold; `canDrive('fly')` is already structurally false.
 * - **Ears that are most of the silhouette.** They get the largest droop on the
 *   roster, and they pivot at their base *inside* the head disc, so the base
 *   stays hidden however far the tip swings.
 */
export declare const tondpa: CharacterSpec;
/**
 * Boomi — the second character on the articulated rig, chosen because it breaks
 * roozi's assumptions rather than confirming them:
 *
 * - **No head/torso split, and so no `head` layer at all.** An owl's head *is*
 *   its body: one barrel from talons to tufts, with no line anywhere that the
 *   head could be said to pivot about. The facial mass (discs, eyes, brows,
 *   beak) is drawn straight onto `lyr-torso`, and posture's `headDrop`/
 *   `headTilt` land on nothing — the same dead end as `tail` droop here. The
 *   nod boomi does have is a whole-body lean, which is what an owl does.
 * - **No tail.** The `tail` layer is simply absent, and the shared posture
 *   preset's tail channel lands on nothing.
 * - **Wings, not arms.** They map onto `farArm`/`nearArm` because that is what
 *   the rig drives. The legacy `.wingL`/`.wingR` wrappers are *dropped* here:
 *   nesting them inside a layer made both `.loco-fly .wingL` and
 *   `.loco-fly .lyr-farArm` match, flapping the wing twice about two different
 *   pivots. Converting a character migrates it to the layer classes; an
 *   unconverted flier would keep the old hooks and the old rules (none remain
 *   in the roster as of v1.3.0 — Simorgh, the last one, converted then too;
 *   see its own docstring below).
 * - **Eyes are r=15, the roster's largest**, with facial discs behind them that
 *   deliberately do *not* scale with the widen transform (see below).
 */
export declare const boomi: CharacterSpec;
/**
 * Khersi — the last character onto the articulated rig, and the first whose seam
 * is genuinely *visible*:
 *
 * - **A seam you can see.** The head is `khHh` and the body is `khB` — two
 *   different gradients, unlike Tondpa and Pashmak where head and body share one
 *   fill and only the silhouette carries the join. The crossing is at y≈120.65
 *   (±25.5 wide, a 15-unit-deep lens), so an ordering error or an over-wide
 *   `headDrop` would show as a visible tonal edge in the wrong place rather
 *   than as nothing at all. That makes Khersi the roster's canary for the head
 *   layer: it is the one character where the eye is a real check.
 * - **Ear pivots measured off two-circle geometry.** Each ear disc is centred
 *   *outside* the head (49.52 from the head centre, r 43), so there is no
 *   "attach at the ear's base" point to read off. The pivot is the midpoint of
 *   the head/ear intersection chord — [72.43, 56.81] and [127.57, 56.81] — which
 *   is measured, not chosen, and is where the ear visually emerges from the
 *   skull.
 * - **Feet, not legs; and no arms at all.** The pads at (78,178) and (122,178)
 *   are the same case as Tondpa's: flat ovals in the body's own `khB`, no drawn
 *   leg, no hip to measure. There is no arm art anywhere. So neither gait is
 *   drivable and neither is declared.
 */
export declare const khersi: CharacterSpec;
/**
 * Simorgh — the last unconverted character, and the one most likely to need to
 * point, wave and nuzzle, since it is the app's guide. Converting it follows
 * Boomi's playbook (owl → phoenix, wings map to `farArm`/`nearArm`, the legacy
 * `.wingL`/`.wingR` hooks are dropped) with two decisions of its own:
 *
 * - **The three crest feathers stay inside `head`**, painted before the head
 *   circle exactly as before. They are not `earL`/`earR`: there are three
 *   feathers, not a mirrored pair, and forcing a pair onto them would be the
 *   same invented-pivot mistake the authoring rule on `LayerName` warns
 *   against. Keeping them inside one layer's art string preserves their paint
 *   order, so the picture does not change.
 * - **The tail is its own layer**, not baked into `torso` — five feathers
 *   fanned out behind the body, the closest thing on the roster to Laki's
 *   shell in that it reads as a single ornamental mass, but one that a
 *   `tail`-driven posture (sad droop, excited perk) can now actually reach.
 *   Its pivot is `[100, 132]`: not the visual centroid of the five ellipses
 *   (≈`[100, 158]`, which sits only 18–28 units from the torso pivot below —
 *   see the note on that number), but level with the wing pivots at `cy=132`,
 *   reading the tail as rooted at the same shoulder line the wings root from,
 *   which the art supports (the two outer feathers' own major axes project
 *   back toward `x≈100, y≈132–136` — see the working in the plan doc, not
 *   reproduced here since ellipses don't carry a drawn base the way a path
 *   does).
 * - **The feet move from the end of the flat art string into `torso`.** In
 *   the old unlayered art they painted *after* the face because they were
 *   simply last in the string; nothing made that order meaningful. They sit
 *   at y 180–205 and the head circle ends at y 122, so the two never overlap
 *   and folding the feet into `torso` (paint order: shadow → tail → farArm →
 *   torso → nearArm → head) changes nothing visible.
 * - **One real visual change, same as Boomi's: `nearArm` now paints after
 *   `torso`.** The right wing moves from behind the body to in front of it —
 *   that is what near/far means, and it is a correction, not a regression,
 *   but `npm run sheet` is where to actually look at it.
 * - **Why the tail pivot is not the feathers' own centroid.** `pet.ts` reads
 *   `back` off `torso.origin` and `tail` off `tail.origin` directly, and
 *   `pet.test.mjs` guards a 40-unit floor between every pair of zones on every
 *   character (Charkhi's 44-unit head/back pair is the tightest on the roster
 *   today). `torso.origin` sits at `[100, 176]`, the same near-the-feet hip
 *   pivot every other character's spine lean uses; a tail pivot at the
 *   feathers' own centroid would land 18–28 units away from that, inside the
 *   guard's floor. `[100, 132]` was chosen for the shoulder-line reading
 *   above, and it happens to also clear the guard by a comfortable margin
 *   (44 units from `torso`, 56 from the head zone) — the geometry did not
 *   need bending to pass the test, but the test is what caught the naive
 *   choice before it shipped.
 */
export declare const simorgh: CharacterSpec;
/**
 * Charkhi — the roster's first vehicle, and its first character with no `head`,
 * no `farLeg`/`nearLeg`, and no `farArm`/`nearArm` at all.
 *
 * - **No head layer, for a mechanical reason instead of a biological one.**
 *   The body is one continuous moulded form, bumper to roof, with no
 *   determinate line anywhere that could be called where a "head" would meet
 *   a "body" — the same conclusion as Boomi, arrived at from a car's shape
 *   rather than an owl's. The face sits straight on `torso`.
 * - **No leg layers.** The wheels are structurally the right count and
 *   position to tempt a `farLeg`/`nearLeg` mapping, but `walk`'s ±20°
 *   oscillating swing table is the wrong motion for something that should
 *   spin continuously about a fixed axle — the same "structurally capable,
 *   semantically wrong" trap `gaits` exists to block (Laki's flippers-in-arm-
 *   slots is the precedent). So the wheels are static art baked into `torso`,
 *   not a layer: nothing about them independently rotates relative to the
 *   body in this version, and a layer for a joint that does not move is the
 *   thing the head/torso rule already forbids, applied to a limb instead.
 * - **`earL`/`earR` reused for twin roof antennas**, not side mirrors — a
 *   folded-in mirror does not read as broken (real mirrors fold), so it is a
 *   bad stand-in for the ears/pigtails "did this come loose" check. An
 *   antenna is a clean structural match: `ears` is documented on
 *   `PostureSpec` as "ear / antenna / tuft angle", and this is that case.
 * - **Pivots measured off Boomi's headless convention, not Ava's/Khersi's.**
 *   Each antenna's `origin` is the literal on-curve vertex where the roofline
 *   path already ends: `[58, 80]` is the endpoint of the body path's left
 *   roof-shoulder cubic, `[142, 80]` the mirror point on the right — read
 *   directly off the drawn body, the same way Boomi's tuft origins are read
 *   off its head-triangle paths. The chord-midpoint technique Ava/Khersi use is
 *   specifically for a feature whose own centre sits *outside* the parent
 *   silhouette with no drawn base to read a pivot from; an antenna's base
 *   root is drawn exactly on the roofline, so that case does not apply here.
 * - **A new collision class: clipping in, not pulling out.** Because the
 *   antenna's root is pinned to the roofline vertex it rotates about, it
 *   cannot pull free of the body by construction — the same reason Boomi's
 *   tufts carry no penetration guard in the test suite. What *can* happen at
 *   extreme droop is the opposite: the stalk swings back down far enough that
 *   its tip crosses under the roofline it grows from. `charkhiAntennaClip` in
 *   `tools/lib/probes.mjs` measures this against the real roof cubics (the
 *   same technique `lakiRimY` uses for Laki's shell rim), swept across every
 *   emotion at every intensity; the measured worst case is recorded in
 *   `tools/baselines/geometry.json` rather than guessed.
 */
export declare const charkhi: CharacterSpec;
/**
 * Robo — a small helper robot: a boxy head with a glass face screen on a drawn
 * neck, a body with a chest light, two jointed arms, and a wheeled base. It is
 * the roster's first machine with a face *and* limbs, so it answers the
 * authoring questions differently from Charkhi:
 *
 * - **A `head` layer, because there is a neck.** The neck is a separate drawn
 *   form (torso art) and the head box sits on it, so the head/body line is the
 *   head box's bottom edge at y=102 — measured off the drawing, the same kind
 *   of answer Ava's collar gives. The neck runs from y=90 to y=112, so it
 *   stays tucked under the head across the posture `headDrop` range in both
 *   directions instead of showing a gap.
 * - **Arm layers on drawn shoulder bolts.** Each arm's `origin` is the centre
 *   of the bolt circle drawn on the body side, `[60, 122]` and `[140, 122]`.
 *   The arms are real joints that swing, so wave/point/clap/shrug use them
 *   rather than falling back to the body.
 * - **`earL`/`earR` reused for twin antennas**, as Charkhi does: `ears` on
 *   `PostureSpec` is documented as "ear / antenna / tuft angle". Each root is
 *   an on-curve point of the head path's flat top edge (`H` from x=72 to
 *   x=128 at y=36), `[82, 36]` and `[118, 36]`. Because the stalks stand up
 *   from a flat edge, it would take a droop near 90° before a tip crossed back
 *   under the edge, far past the posture range below.
 * - **`roll` only.** The base is a wheel housing, static art in `torso` like
 *   Charkhi's wheels. The arms make `fly` structurally drivable, but a robot
 *   flapping its arms to hover is the "structurally capable, semantically
 *   wrong" case `gaits` exists for, so it is not declared.
 */
export declare const robo: CharacterSpec;
/**
 * `role` reconciled against KoodakBook's `kit.tsx` module hosting, 2026-09.
 * The two used to disagree (Pashmak `Sounds` hosting stories, Laki
 * `Counting` hosting review, Tondpa `Colours` hosting games,
 * Khersi `Emotions` hosting math) — two independent taxonomies for the
 * same fact, drifted apart. `role` is not read by the app anywhere (grep
 * confirms it), so the app's module assignment is the one that actually
 * matters; `role` now just describes it. Charkhi's `Roads` is
 * unchanged and unmapped in `kit.tsx` on purpose — it is not a module host,
 * it is meant for the home screen's journey-path illustration (see the
 * KoodakBook redesign plan doc), which is a placement decision, not a role
 * one.
 */
/** The built-in roster, keyed by slug. */
export declare const CHARACTERS: Record<string, CharacterSpec>;
/** `CHARACTERS`' own keys, so the roster list can never drift from the registry it lists. */
export declare const CHARACTER_SLUGS: string[];
//# sourceMappingURL=index.d.ts.map