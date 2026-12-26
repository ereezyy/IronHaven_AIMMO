import React, { useMemo } from 'react';
import * as THREE from 'three';

// Canvas-generated neon signs — a dead city is a city with no words on it.
const SIGNS: { text: string; x: number; z: number; color: string }[] = [
  { text: 'NOODLE', x: 6, z: 10, color: '#3ad6ff' },
  { text: '24H', x: 0, z: -46, color: '#ffb066' },
  { text: 'MOTEL', x: 18, z: -8, color: '#ffb066' },
  { text: 'VICE', x: -42, z: -20, color: '#ff2d6b' },
  { text: '\u7ACB\u5165\u7981\u6B62', x: 46, z: 14, color: '#a855f7' },
  { text: '\u96FB\u6C17', x: -8, z: 52, color: '#c9a15a' },
  { text: 'REPAIR', x: -12, z: 8, color: '#3ad6ff' },
  // Spawn-ring densify — readable in the first 10s look.
  { text: 'SPIRE', x: -9, z: -11, color: '#ff2d2d' },
  { text: 'BAR', x: 11, z: 5, color: '#ff2d6b' },
  { text: 'PAWN', x: -5, z: 12, color: '#c9a15a' },
  { text: 'GUNS', x: 8, z: -14, color: '#3ad6ff' },
];

function makeSignTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, 256, 96);
  ctx.font = 'bold 46px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 26;
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 50);
  return new THREE.CanvasTexture(canvas);
}

const NeonSigns: React.FC = () => {
  const signs = useMemo(
    () =>
      SIGNS.map((s) => ({
        ...s,
        tex: makeSignTexture(s.text, s.color),
        yaw: Math.atan2(s.x, s.z),
      })),
    []
  );

  return (
    <>
      {signs.map((s, i) => (
        <mesh key={i} position={[s.x, 9, s.z]} rotation={[0, s.yaw, 0]}>
          <planeGeometry args={[7, 2.6]} />
          <meshBasicMaterial
            map={s.tex}
            toneMapped={false}
            transparent
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </>
  );
};

export default NeonSigns;
