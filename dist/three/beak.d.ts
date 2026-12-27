/**
 * A solid beak for a sculpted head, lofted from the shapes `drawMouth` draws.
 *
 * Nothing about the expression is described here: the upper beak, the lower
 * beak and the dark opening between them are the 2D polygons, given depth. So a
 * frown turns the corners down, a grin opens wide and a new viseme needs no work,
 * for every character whose 2D mouth is a beak.
 */
import * as THREE from 'three';
import type { MouthName } from '../types.js';
type P = [number, number];
export interface BeakShape {
    points: P[];
    color: string;
    /** stroke width; 0 fills */
    width: number;
}
export interface BeakSkin {
    /** art-space depth of the head's surface at (x, y) */
    surface: (x: number, y: number) => number;
    /** art space to the frame of the group the beak hangs in */
    local: (x: number, y: number, z: number) => [number, number, number];
    /** centre of the 2D mouth */
    cx: number;
    cy: number;
    upper: THREE.Material;
    lower: THREE.Material;
    inside: THREE.Material;
    tongue: THREE.Material;
    /** the edge line of the upper and lower beak */
    line: THREE.Material;
}
export declare class Beak {
    private skin;
    readonly group: THREE.Group<THREE.Object3DEventMap>;
    private key;
    constructor(parent: THREE.Object3D, skin: BeakSkin);
    draw(shapes: readonly BeakShape[], mouth: MouthName): void;
    private add;
    clear(): void;
}
export {};
