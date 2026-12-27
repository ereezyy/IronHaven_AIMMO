// Pure procedural building pieces — setbacks + caps stay inside the AABB
// so Rapier colliders (outer box) stay valid.

export type SilhouetteRole =
  | 'shaft'
  | 'setback'
  | 'cap'
  | 'ledge'
  | 'antenna'
  | 'window';

export interface SilhouettePiece {
  role: SilhouetteRole;
  /** Center offset relative to the building group's origin (AABB center). */
  position: [number, number, number];
  /** Box extents [w, h, d]. */
  size: [number, number, number];
}

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Break one tower AABB into shaft / setback / cap / windows.
 * All pieces remain inside [±w/2, ±h/2, ±d/2].
 */
export function buildingSilhouette(
  size: [number, number, number],
  idOrSeed: string | number
): SilhouettePiece[] {
  const [w, h, d] = size;
  const rand = mulberry(
    typeof idOrSeed === 'number' ? idOrSeed : hashSeed(idOrSeed)
  );
  const pieces: SilhouettePiece[] = [];

  const setbackFrac = 0.08 + rand() * 0.07;
  const setbackH = h * (0.22 + rand() * 0.12);
  const shaftH = h - setbackH;
  const halfH = h / 2;

  // Main shaft (lower body) — slightly inset so the silhouette isn't a perfect cube.
  const shaftInset = 0.02 + rand() * 0.03;
  pieces.push({
    role: 'shaft',
    position: [0, -halfH + shaftH / 2, 0],
    size: [w * (1 - shaftInset), shaftH, d * (1 - shaftInset)],
  });

  // Upper setback
  const uw = w * (1 - setbackFrac * 2);
  const ud = d * (1 - setbackFrac * 2);
  pieces.push({
    role: 'setback',
    position: [0, -halfH + shaftH + setbackH / 2, 0],
    size: [uw, setbackH, ud],
  });

  // Parapet / cap slab
  const capH = Math.min(1.2, h * 0.04 + 0.35);
  pieces.push({
    role: 'cap',
    position: [0, halfH - capH / 2, 0],
    size: [uw * 1.04, capH, ud * 1.04],
  });

  // Mid ledge belt
  if (h > 14) {
    const ledgeY = -halfH + shaftH * (0.55 + rand() * 0.15);
    pieces.push({
      role: 'ledge',
      position: [0, ledgeY, 0],
      size: [w * 1.02, 0.35, d * 1.02],
    });
  }

  // Antenna on taller towers
  if (h > 24 && rand() > 0.35) {
    const antH = 2.5 + rand() * 4;
    pieces.push({
      role: 'antenna',
      position: [0, halfH + antH / 2, 0],
      size: [0.18, antH, 0.18],
    });
  }

  // Window grid on front (+Z) — replace the giant emissive slab.
  if (h > 8) {
    const cols = Math.max(2, Math.min(5, Math.floor(w / 2.2)));
    const rows = Math.max(2, Math.min(8, Math.floor(h / 3.2)));
    const cellW = (w * 0.72) / cols;
    const cellH = (h * 0.7) / rows;
    const zFace = d / 2 + 0.04;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() < 0.18) continue; // dark windows
        const x = -((cols - 1) * cellW) / 2 + c * cellW;
        const y = -halfH + h * 0.18 + r * cellH;
        pieces.push({
          role: 'window',
          position: [x, y, zFace],
          size: [cellW * 0.72, cellH * 0.55, 0.06],
        });
      }
    }
  }

  return pieces;
}
