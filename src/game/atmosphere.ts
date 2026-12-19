// Fog / atmosphere colour story (Badass Pass, Phase 4). Pure — the render
// layer lerps the scene fog toward these per-zone tints.

export type FogColor = [number, number, number];

const FOG_COLORS: Record<string, FogColor> = {
  safe_spawn: [0.04, 0.03, 0.07], // Spawn Sanctum — cool blue-black
  pve_north: [0.09, 0.05, 0.03], // Dead Circuit — amber
  pvp_arena: [0.09, 0.03, 0.04], // Blood Grid — red
  pvp_rooftops: [0.08, 0.03, 0.09], // Neon Killbox — magenta
  boss_crater: [0.07, 0.04, 0.12], // Titan Crater — violet
  open: [0.04, 0.03, 0.07], // Open streets — cool
};

/** Fog tint for a zone id; unknown zones use the open-street tint. */
export function fogColorForZone(zoneId: string): FogColor {
  return FOG_COLORS[zoneId] ?? FOG_COLORS.open;
}
