export const EASINGS = {
    linear: (t) => t,
    easeIn: (t) => t * t,
    easeOut: (t) => 1 - (1 - t) * (1 - t),
    easeInOut: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
    easeOutQuint: (t) => 1 - Math.pow(1 - t, 5),
    easeOutBack: (t) => {
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    snap: (t) => (t >= 1 ? 1 : 0),
};
export const DEFAULT_PROFILE = {
    viseme: { duration: 0, delay: 0, easing: 'snap' },
    mouthOpen: { duration: 40, delay: 0, easing: 'easeOut' },
    gazeX: { duration: 90, delay: 18, easing: 'easeOutQuint' },
    gazeY: { duration: 90, delay: 18, easing: 'easeOutQuint' },
    emotion: { duration: 0, delay: 0, easing: 'snap' },
    intensity: { duration: 260, delay: 20, easing: 'easeInOut' },
    browRaise: { duration: 300, delay: 90, easing: 'easeOutBack' },
    speed: { duration: 400, delay: 0, easing: 'easeInOut' },
    yaw: { duration: 320, delay: 30, easing: 'easeInOut' },
    facing: { duration: 0, delay: 0, easing: 'snap' },
    locomotion: { duration: 0, delay: 60, easing: 'snap' },
    gesture: { duration: 0, delay: 0, easing: 'snap' },
    character: { duration: 0, delay: 0, easing: 'snap' },
};
const CLAMP = {
    intensity: [0, 1],
    mouthOpen: [0, 1],
    browRaise: [0, 1],
    gazeX: [-1, 1],
    gazeY: [-1, 1],
    yaw: [-1, 1],
};
const NUMERIC = ['intensity', 'mouthOpen', 'gazeX', 'gazeY', 'browRaise', 'speed', 'yaw'];
const DISCRETE = ['emotion', 'viseme', 'facing', 'locomotion', 'character', 'gesture'];
const DEFAULT_EPSILON = 0.001;
function clampChannel(c, v) {
    if (!Number.isFinite(v))
        return 0;
    const range = CLAMP[c];
    if (!range)
        return v;
    return Math.min(range[1], Math.max(range[0], v));
}
export function clampFrame(f) {
    return {
        ...f,
        intensity: clampChannel('intensity', f.intensity),
        mouthOpen: clampChannel('mouthOpen', f.mouthOpen),
        browRaise: clampChannel('browRaise', f.browRaise),
        yaw: clampChannel('yaw', f.yaw ?? 0),
        gaze: { x: clampChannel('gazeX', f.gaze.x), y: clampChannel('gazeY', f.gaze.y) },
    };
}
function easingOf(spec) {
    const e = spec.easing ?? 'linear';
    return typeof e === 'function' ? e : EASINGS[e];
}
export class FrameInterpolator {
    constructor(initial, profile) {
        this.num = {};
        this.dis = {};
        this.profile = { ...DEFAULT_PROFILE };
        if (profile) {
            for (const k of Object.keys(profile)) {
                const s = profile[k];
                if (s)
                    this.profile[k] = s;
            }
        }
        for (const c of NUMERIC) {
            const v = clampChannel(c, readNumeric(initial, c));
            this.num[c] = { from: v, to: v, value: v, elapsed: Infinity };
        }
        for (const c of DISCRETE) {
            const v = readDiscrete(initial, c);
            this.dis[c] = { value: v, to: v, elapsed: Infinity };
        }
    }
    target(frame) {
        for (const c of NUMERIC) {
            const raw = readPartialNumeric(frame, c);
            if (raw === undefined)
                continue;
            const to = clampChannel(c, raw);
            const st = this.num[c];
            if (st.to === to)
                continue;
            st.from = st.value;
            st.to = to;
            st.elapsed = 0;
            const spec = this.profile[c];
            if (Math.abs(to - st.from) < (spec.epsilon ?? DEFAULT_EPSILON)) {
                st.value = to;
                st.elapsed = Infinity;
            }
        }
        for (const c of DISCRETE) {
            if (!(c in frame))
                continue;
            const to = readDiscrete(frame, c);
            const st = this.dis[c];
            if (st.to === to)
                continue;
            st.to = to;
            st.elapsed = 0;
            const spec = this.profile[c];
            if ((spec.delay ?? 0) + spec.duration <= 0) {
                st.value = to;
                st.elapsed = Infinity;
            }
        }
    }
    tick(dtMs) {
        const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
        for (const c of NUMERIC) {
            const st = this.num[c];
            if (st.elapsed === Infinity)
                continue;
            st.elapsed += dt;
            const spec = this.profile[c];
            const delay = spec.delay ?? 0;
            if (st.elapsed < delay)
                continue;
            const p = spec.duration > 0 ? Math.min((st.elapsed - delay) / spec.duration, 1) : 1;
            st.value = st.from + (st.to - st.from) * easingOf(spec)(p);
            if (p >= 1) {
                st.value = st.to;
                st.elapsed = Infinity;
            }
        }
        for (const c of DISCRETE) {
            const st = this.dis[c];
            if (st.elapsed === Infinity)
                continue;
            st.elapsed += dt;
            const spec = this.profile[c];
            if (st.elapsed >= (spec.delay ?? 0) + spec.duration) {
                st.value = st.to;
                st.elapsed = Infinity;
            }
        }
        return this.current;
    }
    get settling() {
        for (const c of NUMERIC)
            if (this.num[c].elapsed !== Infinity)
                return true;
        for (const c of DISCRETE)
            if (this.dis[c].elapsed !== Infinity)
                return true;
        return false;
    }
    get current() {
        return {
            character: this.dis.character.value,
            emotion: this.dis.emotion.value,
            intensity: this.num.intensity.value,
            viseme: this.dis.viseme.value,
            mouthOpen: this.num.mouthOpen.value,
            gaze: { x: this.num.gazeX.value, y: this.num.gazeY.value },
            browRaise: this.num.browRaise.value,
            locomotion: this.dis.locomotion.value,
            speed: this.num.speed.value,
            facing: this.dis.facing.value,
            gesture: this.dis.gesture.value,
            yaw: this.num.yaw.value,
        };
    }
    get goal() {
        return {
            character: this.dis.character.to,
            emotion: this.dis.emotion.to,
            intensity: this.num.intensity.to,
            viseme: this.dis.viseme.to,
            mouthOpen: this.num.mouthOpen.to,
            gaze: { x: this.num.gazeX.to, y: this.num.gazeY.to },
            browRaise: this.num.browRaise.to,
            locomotion: this.dis.locomotion.to,
            speed: this.num.speed.to,
            facing: this.dis.facing.to,
            gesture: this.dis.gesture.to,
            yaw: this.num.yaw.to,
        };
    }
    land(c) {
        const n = this.num[c];
        n.value = n.to;
        n.elapsed = Infinity;
    }
    finish() {
        for (const c of NUMERIC) {
            const st = this.num[c];
            st.value = st.from = st.to;
            st.elapsed = Infinity;
        }
        for (const c of DISCRETE) {
            const st = this.dis[c];
            st.value = st.to;
            st.elapsed = Infinity;
        }
    }
}
function readNumeric(f, c) {
    switch (c) {
        case 'gazeX': return f.gaze.x;
        case 'gazeY': return f.gaze.y;
        case 'yaw': return f.yaw ?? 0;
        default: return f[c];
    }
}
function readPartialNumeric(f, c) {
    if (c === 'gazeX' || c === 'gazeY') {
        if (!f.gaze)
            return undefined;
        return c === 'gazeX' ? f.gaze.x : f.gaze.y;
    }
    return f[c];
}
function readDiscrete(f, c) {
    return f[c];
}
