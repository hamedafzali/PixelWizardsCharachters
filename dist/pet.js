export const PET_REACH = 54;
export function petZones(spec) {
    return zonesOf(spec).map((z) => ({ ...z }));
}
const zoneCache = new WeakMap();
function zonesOf(spec) {
    let zones = zoneCache.get(spec);
    if (!zones)
        zoneCache.set(spec, zones = deriveZones(spec));
    return zones;
}
function deriveZones(spec) {
    const zones = [{
            name: 'head',
            cx: (spec.eyes.x[0] + spec.eyes.x[1]) / 2,
            cy: spec.eyes.y,
        }];
    const layers = spec.render({
        emotion: { squint: 0, wide: 0, mouth: 'soft', brow: 'idle' },
        intensity: 0,
    }).layers;
    const torso = layers?.torso?.origin;
    if (torso)
        zones.push({ name: 'back', cx: torso[0], cy: torso[1] });
    const tail = layers?.tail?.origin;
    if (tail)
        zones.push({ name: 'tail', cx: tail[0], cy: tail[1] });
    return zones;
}
export function zoneAt(spec, x, y) {
    let best = null;
    let bestD = PET_REACH;
    for (const z of zonesOf(spec)) {
        const d = Math.hypot(x - z.cx, y - z.cy);
        if (d < bestD) {
            bestD = d;
            best = z.name;
        }
    }
    return best;
}
const REACTIONS = {
    head: { emotion: 'love', greet: 'nuzzle', delight: 'bounce', gain: 1 },
    back: { emotion: 'happy', greet: 'nuzzle', delight: 'bounce', gain: 0.8 },
    tail: { emotion: 'surprised', greet: 'jump', delight: 'spin', gain: 1.25 },
};
const ENGAGE = 0.18;
const DELIGHT = 0.8;
export class PetDriver {
    constructor(spec, cfg = {}) {
        this.affection = 0;
        this.zone = null;
        this.last = null;
        this.hand = null;
        this.greeted = false;
        this.delighted = false;
        this.pending = null;
        this.spec = spec;
        this.travel = cfg.travelForFull ?? 260;
        this.decay = cfg.decayPerSecond ?? 0.55;
        this.reduced = cfg.reducedMotion ?? false;
    }
    stroke(x, y) {
        const zone = zoneAt(this.spec, x, y);
        this.hand = { x, y };
        if (zone === null) {
            this.last = null;
            return;
        }
        if (zone !== this.zone) {
            this.zone = zone;
            this.greeted = false;
            this.delighted = false;
            this.last = { x, y };
            return;
        }
        if (this.last) {
            const moved = Math.hypot(x - this.last.x, y - this.last.y);
            const step = Math.min(moved, 24) * REACTIONS[zone].gain;
            this.affection = Math.min(1, this.affection + step / this.travel);
        }
        this.last = { x, y };
    }
    release() {
        this.last = null;
        this.hand = null;
    }
    reset() {
        this.affection = 0;
        this.zone = null;
        this.last = null;
        this.hand = null;
        this.greeted = false;
        this.delighted = false;
        this.pending = null;
    }
    tick(dt, _frame) {
        if (this.last === null && this.affection > 0) {
            this.affection = Math.max(0, this.affection - this.decay * dt);
            if (this.affection === 0) {
                this.zone = null;
                this.greeted = false;
                this.delighted = false;
            }
        }
        const zone = this.zone;
        const engaged = zone !== null && this.affection >= ENGAGE;
        if (engaged && !this.reduced) {
            if (!this.greeted) {
                this.greeted = true;
                this.pending = REACTIONS[zone].greet;
            }
            else if (this.affection >= DELIGHT && !this.delighted) {
                this.delighted = true;
                this.pending = REACTIONS[zone].delight;
            }
        }
        let emotion = null;
        if (engaged && zone) {
            emotion = REACTIONS[zone].emotion;
            if (zone === 'tail' && this.affection >= DELIGHT)
                emotion = 'excited';
        }
        const gesture = this.pending;
        this.pending = null;
        return {
            zone,
            affection: this.affection,
            emotion,
            intensity: !engaged ? 0
                : this.reduced ? 1
                    : Math.min(1, 0.45 + this.affection * 0.55),
            gaze: this.hand
                ? {
                    x: clamp((this.hand.x - 100) / PET_REACH),
                    y: clamp((this.hand.y - 100) / PET_REACH),
                }
                : null,
            gesture,
        };
    }
}
const clamp = (v) => (v < -1 ? -1 : v > 1 ? 1 : v);
