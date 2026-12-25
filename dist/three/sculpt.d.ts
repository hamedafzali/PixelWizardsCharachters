/**
 * A sculpted 3D body, for a character that declares `body3d.sculpt`.
 *
 * The other renderer, `skin.ts`, inflates the flat drawing, which is exact face
 * on and has no more to say from the side: features lie on one plane and are
 * smeared round the flanks. Here the body is modelled: soft shapes blended into
 * one surface per part, and markings defined as volumes in space, so a muzzle
 * has a profile, a mark stays where it is from every angle, and the back is
 * designed. Joints, pivots and the face rig are the model's own, untouched.
 *
 * Needs no DOM: it is plain geometry, built from the character's data.
 */
import * as THREE from 'three';
import type { CharacterSpec } from '../types.js';
import type { SculptShape } from '../body3d.js';
import { type BuiltModel } from './build.js';
/** A signed distance in world units: − inside. */
type Field = (x: number, y: number, z: number) => number;
/** The shapes blended in order: each one joins (or, with `cut`, carves) what came before. */
export declare function sculptField(shapes: readonly SculptShape[]): Field;
/**
 * The field's zero surface as triangles (surface nets): one vertex per grid cell
 * the surface passes through, moved onto the surface, joined across every grid
 * edge that crosses it. Closed wherever the box holds the whole shape.
 */
export declare function surfaceNets(f: Field, lo: number[], hi: number[], cell: number): THREE.BufferGeometry;
/**
 * Replace a built model's stand-in shapes with the character's sculpt, in short
 * pieces. Stops for good once `isCurrent` says the model was abandoned.
 */
export declare function sculptModel(built: BuiltModel, spec: CharacterSpec, isCurrent: () => boolean): Promise<void>;
export {};
