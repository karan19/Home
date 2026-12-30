import { readFileSync } from 'node:fs';
import { lunarGeometry as buildSurface } from '../src/street/lunarGeometry.js';

const bytes=readFileSync(new URL('../public/surfaces/lola.bin',import.meta.url));
const heights=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
export const lunarGeometry=radius=>buildSurface(radius,heights);
