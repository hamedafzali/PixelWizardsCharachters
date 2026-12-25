import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from 'react';
import { defaultFrame } from './types.js';
import { ActorRig } from './rig.js';
import { renderActorSVG } from './render.js';
import './builtins.js';
import { knownCharacter } from './registry.js';
import { characterRoster, keyTarget } from './picker.js';
import { adoptStyles } from './csp.js';
function useIdSuffix() {
    return 'u' + React.useId().replace(/[^\w-]/g, '');
}
function assignRef(ref, value) {
    if (typeof ref === 'function')
        ref(value);
    else if (ref)
        ref.current = value;
}
function isProduction() {
    try {
        return process.env.NODE_ENV === 'production';
    }
    catch {
        return false;
    }
}
const warned = new Set();
function warnUnknown(character) {
    if (warned.has(character) || isProduction())
        return;
    warned.add(character);
    console.warn(`[pixel-wizards-charachters] <CharacterActor character=${JSON.stringify(character)}> ` +
        'is not a built-in character, so nothing is rendered. See CHARACTER_SLUGS for the names.');
}
export function CharacterActor({ character, frame, emotions, size = 160, blink = true, className, style, ssr = true, rigRef, onFrame, onSettled, onGestureBlocked, onInvalidFrame, reducedMotion, motion, micro, interpolation, }) {
    const hostRef = React.useRef(null);
    const rig = React.useRef(null);
    const callbacks = React.useRef({});
    callbacks.current = { onFrame, onSettled, onGestureBlocked, onInvalidFrame };
    const latest = React.useRef({ frame, emotions, motion, rigRef });
    latest.current = { frame, emotions, motion, rigRef };
    const given = React.useRef({});
    const spec = knownCharacter(character);
    if (!spec)
        warnUnknown(character);
    const idSuffix = useIdSuffix();
    const [markup] = React.useState(() => ssr && spec
        ? { __html: renderActorSVG(spec, { ...defaultFrame(spec.slug), ...frame }, size, emotions, { motion, idSuffix }) }
        : undefined);
    const build = { micro, interpolation };
    const buildKey = JSON.stringify(build);
    const buildRef = React.useRef(build);
    buildRef.current = build;
    React.useEffect(() => {
        if (!hostRef.current || !spec)
            return;
        const { frame, emotions, motion, rigRef } = latest.current;
        const cb = () => callbacks.current;
        const r = new ActorRig(spec, {
            ...buildRef.current,
            size,
            blink,
            reducedMotion,
            emotions,
            onFrame: (f) => cb().onFrame?.(f),
            onSettled: (f) => cb().onSettled?.(f),
            onGestureBlocked: (g, why) => cb().onGestureBlocked?.(g, why),
            onInvalidFrame: (e) => cb().onInvalidFrame?.(e),
        });
        if (motion)
            r.setMotion(motion);
        given.current = { emotions, motion };
        if (frame)
            r.apply(frame);
        r.mount(hostRef.current);
        rig.current = r;
        assignRef(rigRef, r);
        return () => {
            r.destroy();
            if (rig.current === r)
                rig.current = null;
            assignRef(rigRef, null);
        };
    }, [spec, size, blink, reducedMotion, buildKey]);
    React.useEffect(() => {
        if (!rig.current || given.current.emotions === emotions)
            return;
        given.current.emotions = emotions;
        rig.current.setEmotions(emotions);
    }, [emotions]);
    React.useEffect(() => {
        if (!rig.current || given.current.motion === motion)
            return;
        given.current.motion = motion;
        rig.current.setMotion(motion);
    }, [motion]);
    React.useEffect(() => {
        if (rig.current && frame)
            rig.current.apply(frame);
    }, [frame]);
    return _jsx("div", { ref: hostRef, className: className, style: style, dangerouslySetInnerHTML: markup });
}
export function useActor() {
    const [rig, setRig] = React.useState(null);
    const current = React.useRef(null);
    const rigRef = React.useCallback((r) => {
        current.current = r;
        setRig(r);
    }, []);
    return React.useMemo(() => ({
        rigRef,
        rig,
        apply: (frame) => current.current?.apply(frame),
        speak: (input, options) => current.current?.speak(input, options),
        playGesture: (g, opts = {}) => {
            if (current.current)
                current.current.playGesture(g, opts);
            else
                opts.onEnd?.('skipped');
        },
        blink: () => current.current?.blink(),
        finish: () => current.current?.finish(),
    }), [rig, rigRef]);
}
export function CharacterPicker({ value, onChange, className, label = 'character', ...roster }) {
    const ownSuffix = useIdSuffix();
    const idSuffix = roster.idSuffix ?? ownSuffix;
    const entries = React.useMemo(() => characterRoster({ ...roster, idSuffix }), 
    [roster.size, roster.emotion, roster.intensity, idSuffix]);
    const selected = entries.some((e) => e.slug === value) ? value : entries[0]?.slug;
    const box = React.useRef(null);
    React.useEffect(() => {
        if (box.current)
            adoptStyles(box.current);
    }, [entries]);
    const onKeyDown = (ev) => {
        const from = ev.target.closest('[data-slug]')?.getAttribute('data-slug');
        const i = keyTarget(ev, entries.findIndex((e) => e.slug === from), entries.length);
        if (i === null)
            return;
        ev.preventDefault();
        const next = entries[i].slug;
        box.current?.querySelector(`[data-slug="${next}"]`)?.focus();
        onChange?.(next);
    };
    return (_jsx("div", { ref: box, className: className ? `ca-picker ${className}` : 'ca-picker', role: "radiogroup", "aria-label": label, onKeyDown: onKeyDown, children: entries.map((e) => (_jsxs("button", { type: "button", role: "radio", "data-slug": e.slug, "aria-label": e.name, "aria-checked": e.slug === selected, tabIndex: e.slug === selected ? 0 : -1, className: e.slug === selected ? 'ca-picker-item is-selected' : 'ca-picker-item', onClick: () => onChange?.(e.slug), children: [_jsx("span", { "aria-hidden": "true", dangerouslySetInnerHTML: { __html: e.svg } }), _jsx("span", { className: "ca-picker-name", children: e.name })] }, e.slug))) }));
}
