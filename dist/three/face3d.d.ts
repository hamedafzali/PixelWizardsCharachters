/**
 * The emotion half of the 3D face: the same mouth, lids, closed eyes, hearts
 * and marks the 2D art draws, as flat meshes laid on the head.
 *
 * Nothing is re-described here. The mouth is `drawMouth`'s own markup and the
 * marks are `faceMark`'s, turned into triangles, so a change to a 2D shape
 * changes the 3D one. Neutral keeps the model's own mouth.
 */
import * as THREE from 'three';
import type { MouthName, ActorFrame, CharacterSpec, EmotionSpec } from '../types.js';
import type { BeakShape } from './beak.js';
import { type BuiltModel } from './build.js';
type P = [number, number];
interface Shape {
    /** polygons to fill, or polylines to stroke */
    points: P[];
    color: string;
    opacity: number;
    /** stroke width; 0 fills */
    width: number;
    /** thins the stroke toward its ends */
    taper?: boolean;
}
/** Face markup → shapes, in paint order. */
export declare function shapesOf(svg: string): Shape[];
/** Where a point of the mouth goes on a sculpted head: art (x, y), and a depth it may not sink behind. */
export interface MouthMap {
    map(x: number, y: number, mouth: MouthName): [number, number, number];
    /** the lowest art y the mouth now reaches, or null when there is none to open for */
    open(lowest: number | null): void;
    /** build the solid beak from the 2D drawing's shapes */
    beak(shapes: readonly BeakShape[], mouth: MouthName): void;
}
export declare class Expression3D {
    private built;
    private spec;
    /** art-space depth of the head's surface at (x, y); set when the model is skinned */
    private surface;
    /** applied to every new mesh: the skin's depth bias */
    dress: ((mesh: THREE.Mesh) => void) | null;
    /** depth of a sculpted eye's surface, in the eye's own frame */
    private eyeZ;
    /** moves a point of the mouth in art space before it is laid on the head */
    private mouthMap;
    private mouth;
    private mark;
    private eyes;
    private art;
    constructor(built: BuiltModel, spec: CharacterSpec);
    /** Follow the skinned head instead of the plane the mouth sits on. */
    drape(surface: (x: number, y: number) => number, dress: (mesh: THREE.Mesh) => void, eyeZ?: ((i: number, x: number, y: number) => number) | null, mouthMap?: MouthMap | null): void;
    /** Art (x, y) on the head, `lift` above it, in the head joint's frame. */
    private onHead;
    update(frame: ActorFrame, e: EmotionSpec, speaking: boolean, blinking?: boolean, posed?: boolean): void;
    private updateMouth;
    private updateEyes;
    private updateMark;
}
export {};
