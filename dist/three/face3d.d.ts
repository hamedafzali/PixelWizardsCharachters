/**
 * The emotion half of the 3D face: the same mouth, lids, closed eyes, hearts
 * and marks the 2D art draws, as flat meshes laid on the head.
 *
 * Nothing is re-described here. The mouth is `drawMouth`'s own markup and the
 * marks are `faceMark`'s, turned into triangles, so a change to a 2D shape
 * changes the 3D one. Neutral keeps the model's own mouth.
 */
import * as THREE from 'three';
import type { ActorFrame, CharacterSpec, EmotionSpec } from '../types.js';
import { type BuiltModel } from './build.js';
type P = [number, number];
interface Shape {
    /** polygons to fill, or polylines to stroke */
    points: P[];
    color: string;
    opacity: number;
    /** stroke width; 0 fills */
    width: number;
}
/** Face markup → shapes, in paint order. */
export declare function shapesOf(svg: string): Shape[];
export declare class Expression3D {
    private built;
    private spec;
    /** art-space depth of the head's surface at (x, y); set when the model is skinned */
    private surface;
    /** applied to every new mesh: the skin's depth bias */
    dress: ((mesh: THREE.Mesh) => void) | null;
    private mouth;
    private mark;
    private eyes;
    private art;
    constructor(built: BuiltModel, spec: CharacterSpec);
    /** Follow the skinned head instead of the plane the mouth sits on. */
    drape(surface: (x: number, y: number) => number, dress: (mesh: THREE.Mesh) => void): void;
    /** Art (x, y) on the head, `lift` above it, in the head joint's frame. */
    private onHead;
    update(frame: ActorFrame, e: EmotionSpec, speaking: boolean, blinking?: boolean, posed?: boolean): void;
    private updateMouth;
    private updateEyes;
    private updateMark;
}
export {};
//# sourceMappingURL=face3d.d.ts.map