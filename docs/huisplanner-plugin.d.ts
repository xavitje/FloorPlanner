// Types for Huisplanner plugins (API version 1). Gives autocomplete in VS Code:
//   /** @param {import('./huisplanner-plugin').PluginApi} api */
//   export default function activate(api) { ... }
// Copy this file next to your plugin's main.js. Uses the types of three.js (npm i -D @types/three).
import type * as THREE from 'three';
import type { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** plugin.json inside the .hpplugin zip */
export interface Manifest {
  id: string;            // a-z, 0-9 and -
  name: string;
  version?: string;
  author?: string;
  description?: string;
  main: string;          // ES module that exports `default function activate(api)`
  apiVersion?: number;   // default 1
  minApp?: string;       // lowest Huisplanner version, e.g. "0.4.2"
}

export type Point = [x: number, z: number];   // metres, plan seen from above

export interface Wall {
  id: string; a: Point; b: Point; th: number;
  kind: 'wall' | 'window' | 'door' | 'opening' | 'glassdoor';
  sill?: number; head?: number; open?: number; hinge?: number; side?: number; cap?: boolean;
  opt?: Record<string, Record<string, unknown>>;
}
export interface Room { id: string; name: string; color?: string; pts: Point[]; opt?: Record<string, Record<string, unknown>> }
export interface Item {
  id: string; t: string;          // catalog key, or 'm:<id>' for an imported model
  x: number; z: number; y?: number; r: number;
  col?: string; lock?: boolean; w?: number; d?: number; h?: number; label?: string;
  opt?: Record<string, Record<string, unknown>>;
}
export interface Project {
  id: string; name: string; version: number; wallH: number;
  walls: Wall[]; rooms: Room[]; items: Item[];
  opt?: Record<string, Record<string, unknown>>;
  sun?: { hour: number; month: number; north: number };
}

/** One catalog entry. Built from boxes in `f`; sizes in metres. */
export interface CatalogEntry {
  n: string;             // Dutch name (key for translations)
  cat: string;           // category (Dutch)
  w: number; d: number; h: number;
  c?: number;            // default colour 0xRRGGBB
  f: (p: { w: number; d: number; h: number; m: THREE.Material; [k: string]: unknown }) => void;
  rs?: number;           // 1 = can be resized
  top?: number;          // 1 = snaps onto the surface below
  lh?: number;           // light height: lights up at night
}

/** Passed to every hook: read your own options with get/setting. */
export interface HookContext {
  project: Project;
  get<T = unknown>(obj: Wall | Room | Item, key: string, def?: T): T;   // per wall/room/item option
  setting<T = unknown>(key: string, def?: T): T;                        // project-wide option
}

export interface OptionField {
  key: string;
  label: string;         // Dutch; translated with addTranslations
  type?: 'select' | 'color' | 'check';    // default select
  options?: [value: string, label: string][];
  default?: string | boolean;
}

export interface PluginApi {
  apiVersion: 1;
  THREE: typeof THREE;
  lib: { RoomEnvironment: typeof RoomEnvironment; RoundedBoxGeometry: typeof RoundedBoxGeometry; GLTFLoader: typeof GLTFLoader };
  /** Shared materials, recognised by material.name: wall, floor, frame, main, wood, oak, stone, cream, white, metal, mirror, glass, glow, screen, deco… */
  materials: Record<'wood' | 'oak' | 'dark' | 'grey' | 'cream' | 'metal' | 'mirror' | 'glass' | 'white' | 'stone' | 'glow' | 'screen', THREE.MeshStandardMaterial>;
  catalog: Record<string, CatalogEntry>;
  lang(): 'nl' | 'en';
  t(dutch: string, vars?: Record<string, string | number>): string;
  /** URL of a file inside your .hpplugin (textures, .glb models) */
  asset(path: string): string;
  addTranslations(en: Record<string, string>): void;
  /** Adds a catalog entry under key `<plugin id>:<key>` */
  addCatalog(key: string, def: CatalogEntry): void;

  onWall(fn: (g: THREE.Group, wall: Wall, ctx: HookContext) => void): void;
  onRoom(fn: (g: THREE.Group, room: Room, ctx: HookContext) => void): void;
  onItem(fn: (g: THREE.Group, item: Item, ctx: HookContext) => void): void;
  onScene(fn: (c: { scene: THREE.Scene; renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera } & HookContext) => void): void;

  itemOptions(fn: (item: Item, project: Project) => OptionField[]): void;
  roomOptions(fn: (room: Room, project: Project) => OptionField[]): void;
  projectOptions(list: OptionField[]): void;
}

export type Activate = (api: PluginApi) => void | Promise<void>;
