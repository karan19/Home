// Retain only the outlines used by the cast lettering. Re-run with
// node scripts/pack-shop-fonts.mjs when a building name changes.
import { readFile,writeFile,copyFile } from 'node:fs/promises';
const dir='node_modules/three/examples/fonts/';
const alphabet={optimer_regular:'Chapter 19',helvetiker_bold:'Studio GYM MARINA BOATHOUSE TIDELINE AI LAB'};
const fonts={};
for(const [name,letters] of Object.entries(alphabet)) {
  const {glyphs,resolution,boundingBox,underlineThickness}=JSON.parse(await readFile(dir+name+'.typeface.json','utf8'));
  const subset={};
  for(const char of new Set(letters)) {
    if(!glyphs[char]) throw Error('Missing outline '+char);
    const {ha,o}=glyphs[char];
    subset[char]={ha,o};
  }
  fonts[name]={resolution,boundingBox,underlineThickness,glyphs:subset};
}
await writeFile('src/street/signFonts.json',JSON.stringify(fonts)+'\n');
await copyFile(dir+'LICENSE','public/surfaces/lettering-license.txt');
