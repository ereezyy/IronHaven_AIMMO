import fs from 'node:fs';

const p = process.argv[2];
const buf = fs.readFileSync(p);
const magic = buf.readUInt32LE(0).toString(16);
if (magic !== '46546c67') {
  console.error('not a GLB');
  process.exit(1);
}
// header: magic(4) version(4) length(4) = 12 bytes, then chunks
let off = 12;
const jsonChunkType = 0x4e4f534a; // "JSON"
while (off + 8 <= buf.length) {
  const len = buf.readUInt32LE(off);
  const type = buf.readUInt32LE(off + 4);
  off += 8;
  if (type === jsonChunkType) {
    const json = JSON.parse(buf.slice(off, off + len).toString('utf8'));
    const anims = json.animations ?? [];
    console.log('animation count:', anims.length);
    for (const a of anims) console.log(' -', a.name);
    break;
  }
  off += len;
}
