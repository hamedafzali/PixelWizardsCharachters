const BREATH_PERIOD = {
    neutral: 3.8, happy: 3.2, excited: 1.9, thinking: 4.2, encouraging: 3.0,
    sad: 5.2, surprised: 2.4, sleepy: 6.5, love: 3.4,
    confused: 3.6, proud: 3.0, shy: 4.6,
};
const BLINK = {
    neutral: { minGap: 2.4, maxGap: 5.6, dur: 0.11, doubleChance: 0.15 },
    happy: { minGap: 2.2, maxGap: 5.0, dur: 0.10, doubleChance: 0.20 },
    excited: { minGap: 1.4, maxGap: 3.2, dur: 0.09, doubleChance: 0.25 },
    thinking: { minGap: 1.2, maxGap: 3.0, dur: 0.11, doubleChance: 0.35 },
    encouraging: { minGap: 2.0, maxGap: 4.6, dur: 0.10, doubleChance: 0.20 },
    sad: { minGap: 2.8, maxGap: 6.0, dur: 0.20, doubleChance: 0.10 },
    surprised: { minGap: 0.9, maxGap: 2.2, dur: 0.07, doubleChance: 0.40 },
    sleepy: { minGap: 2.2, maxGap: 4.0, dur: 0.42, doubleChance: 0.05 },
    love: { minGap: 2.0, maxGap: 4.4, dur: 0.14, doubleChance: 0.30 },
    confused: { minGap: 1.1, maxGap: 2.6, dur: 0.10, doubleChance: 0.40 },
    proud: { minGap: 2.6, maxGap: 5.4, dur: 0.12, doubleChance: 0.10 },
    shy: { minGap: 1.6, maxGap: 3.6, dur: 0.16, doubleChance: 0.45 },
};
export function blinkStyle(emotion) {
    return BLINK[emotion];
}
export const BLINK_STYLES = BLINK;
const TAU = Math.PI * 2;
const hump = (t) => {
    const s = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
    return s;
};
export class IdleMicroMotion {
    constructor(cfg = {}) {
        this.t = 0;
        this.gazeFrom = { x: 0, y: 0 };
        this.gazeTo = { x: 0, y: 0 };
        this.dartT = -1;
        this.dartDur = 0.05;
        this.dwell = 0.4;
        this.shiftT = -1;
        this.shiftDur = 1.1;
        this.shiftDir = 1;
        this.amount = cfg.amount ?? 1;
        this.movingAmount = cfg.movingAmount ?? 0.35;
        this.saccadeAmount = cfg.saccade ?? 1;
        this.rand = cfg.random ?? Math.random;
        this.nextShift = 2 + this.rand() * 4;
    }
    tick(dt, frame) {
        this.t += dt;
        const idle = frame.locomotion === 'idle';
        const a = this.amount * (idle ? 1 : this.movingAmount);
        if (a <= 0)
            return { torso: {}, head: {}, gaze: { x: 0, y: 0 } };
        const period = BREATH_PERIOD[frame.emotion] ?? 3.8;
        const b = Math.sin((this.t / period) * TAU);
        const torso = { sy: 1 + 0.014 * b * a, sx: 1 - 0.008 * b * a };
        const head = { y: -0.9 * b * a };
        const s = Math.sin((this.t / 5.3) * TAU);
        torso.rot = 0.6 * s * a;
        head.rot = -0.4 * s * a;
        if (idle) {
            if (this.shiftT >= 0) {
                this.shiftT += dt;
                if (this.shiftT >= this.shiftDur) {
                    this.shiftT = -1;
                    this.nextShift = 3.5 + this.rand() * 4.5;
                }
                else {
                    const k = hump(this.shiftT / this.shiftDur) * this.shiftDir * a;
                    torso.x = 2.2 * k;
                    torso.rot += 1.4 * k;
                    head.x = -0.8 * k;
                    head.rot -= 0.9 * k;
                }
            }
            else {
                this.nextShift -= dt;
                if (this.nextShift <= 0) {
                    this.shiftT = 0;
                    this.shiftDur = 0.9 + this.rand() * 0.6;
                    this.shiftDir = this.rand() < 0.5 ? -1 : 1;
                }
            }
        }
        else if (this.shiftT >= 0) {
            this.shiftT = -1;
            this.nextShift = 3.5 + this.rand() * 4.5;
        }
        return { torso, head, gaze: this.tickGaze(dt, a) };
    }
    tickGaze(dt, a) {
        const k = this.saccadeAmount * a;
        if (k <= 0)
            return { x: 0, y: 0 };
        if (this.dartT >= 0) {
            this.dartT += dt;
            if (this.dartT >= this.dartDur) {
                this.dartT = -1;
                this.gazeFrom = this.gazeTo;
                this.dwell = 0.5 + this.rand() * 2.1;
            }
        }
        else {
            this.dwell -= dt;
            if (this.dwell <= 0) {
                this.dartT = 0;
                this.dartDur = 0.035 + this.rand() * 0.035;
                const ang = this.rand() * TAU;
                const rad = 0.05 + this.rand() * 0.11;
                this.gazeTo = { x: Math.cos(ang) * rad * 1.6, y: Math.sin(ang) * rad };
            }
        }
        const t = this.dartT >= 0 ? Math.min(1, this.dartT / this.dartDur) : 1;
        const e = 1 - (1 - t) * (1 - t);
        return {
            x: (this.gazeFrom.x + (this.gazeTo.x - this.gazeFrom.x) * e) * k,
            y: (this.gazeFrom.y + (this.gazeTo.y - this.gazeFrom.y) * e) * k,
        };
    }
}
