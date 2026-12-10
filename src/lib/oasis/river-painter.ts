import type { EnvironmentPalette } from "./terrain";
import type { OasisTreeSlot } from "./types";

/**
 * Computes upper & lower riverbank Y coordinates for continuous winding river geometry.
 */
function sampleRiverBand(
  worldX: number,
  height: number,
): { topY: number; bottomY: number } {
  const waveA = Math.sin(worldX * 0.0044) * (height * 0.028);
  const waveB = Math.cos(worldX * 0.0085 + 0.7) * (height * 0.012);
  const topY = height * 0.775 + waveA + waveB;
  const widthWave = Math.sin(worldX * 0.0032 + 1.2) * (height * 0.018);
  const bottomY = Math.min(height * 0.965, topY + height * 0.145 + widthWave);
  return { topY, bottomY };
}

/**
 * Draws the animated panoramic river across camera space with specular lighting,
 * subtle inverted canopy reflections beneath nearby trees, and drifting current ribbons.
 */
export function drawAnimatedRiver(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cameraX: number,
  riverPhase: number,
  palette: EnvironmentPalette,
  visibleTrees: OasisTreeSlot[],
) {
  const step = 24;

  // Build closed river silhouette spanning [0 .. width] in screen space
  const riverPath = new Path2D();
  const topPoints: Array<{ x: number; y: number }> = [];
  const bottomPoints: Array<{ x: number; y: number }> = [];

  for (let sx = -step; sx <= width + step; sx += step) {
    const { topY, bottomY } = sampleRiverBand(sx + cameraX, height);
    topPoints.push({ x: sx, y: topY });
    bottomPoints.push({ x: sx, y: bottomY });
  }

  if (topPoints.length === 0) return;
  riverPath.moveTo(topPoints[0]!.x, topPoints[0]!.y);
  for (let i = 1; i < topPoints.length; i++) {
    riverPath.lineTo(topPoints[i]!.x, topPoints[i]!.y);
  }
  for (let i = bottomPoints.length - 1; i >= 0; i--) {
    riverPath.lineTo(bottomPoints[i]!.x, bottomPoints[i]!.y);
  }
  riverPath.closePath();

  // 1. Soft atmospheric river mist glow along banks
  ctx.save();
  const mistColor =
    palette.mode === "sunset"
      ? "rgba(251, 146, 60, 0.16)"
      : palette.mode === "moonlight"
        ? "rgba(167, 181, 245, 0.16)"
        : "rgba(56, 189, 248, 0.18)";
  ctx.fillStyle = mistColor;
  ctx.beginPath();
  for (let i = 0; i < topPoints.length; i++) {
    const p = topPoints[i]!;
    if (i === 0) ctx.moveTo(p.x, p.y - 5);
    else ctx.lineTo(p.x, p.y - 5);
  }
  for (let i = bottomPoints.length - 1; i >= 0; i--) {
    const p = bottomPoints[i]!;
    ctx.lineTo(p.x, p.y + 5);
  }
  ctx.closePath();
  ctx.fill();

  // 2. Main crystalline river gradient shimmer
  const shimmerShift = Math.sin(riverPhase * Math.PI * 2) * 0.11;
  const riverGrad = ctx.createLinearGradient(0, height * 0.74, width, height * 0.96);
  riverGrad.addColorStop(0, palette.riverColors[0]);
  riverGrad.addColorStop(Math.max(0.1, Math.min(0.55, 0.36 + shimmerShift)), palette.riverColors[1]);
  riverGrad.addColorStop(Math.max(0.45, Math.min(0.92, 0.68 + shimmerShift)), palette.riverColors[2]);
  riverGrad.addColorStop(1, palette.riverColors[3]);

  ctx.clip(riverPath);
  ctx.fillStyle = riverGrad;
  ctx.fillRect(0, height * 0.7, width, height * 0.3);

  // 3. Subtle inverted tree reflections inside river clip
  for (const slot of visibleTrees) {
    const sx = slot.worldX - cameraX;
    if (sx < -120 || sx > width + 120) continue;
    const { topY, bottomY } = sampleRiverBand(slot.worldX, height);
    const refCenterY = topY + (bottomY - topY) * 0.45;
    const canopySpan = (slot.status === "rooted" ? 36 : 16 + slot.stage * 2) * slot.scale;
    const waveX = Math.sin(riverPhase * Math.PI * 2 + slot.seed) * 4;

    const reflGrad = ctx.createRadialGradient(
      sx + waveX,
      refCenterY,
      2,
      sx + waveX,
      refCenterY,
      canopySpan,
    );
    const tint =
      palette.mode === "sunset"
        ? `rgba(249, 178, 122, ${(palette.riverReflectionAlpha * 0.9).toFixed(2)})`
        : palette.mode === "moonlight"
          ? `rgba(199, 210, 254, ${(palette.riverReflectionAlpha * 0.85).toFixed(2)})`
          : `rgba(110, 231, 183, ${palette.riverReflectionAlpha.toFixed(2)})`;
    reflGrad.addColorStop(0, tint);
    reflGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = reflGrad;
    ctx.beginPath();
    ctx.ellipse(sx + waveX, refCenterY, canopySpan * 0.92, (bottomY - topY) * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Gently flowing specular ribbons moving rightwards along the current
  ctx.strokeStyle =
    palette.mode === "sunset"
      ? "rgba(255, 224, 178, 0.38)"
      : palette.mode === "moonlight"
        ? "rgba(229, 231, 245, 0.34)"
        : "rgba(255, 255, 255, 0.42)";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";

  const ribbonSpacing = 140;
  const totalRibbons = Math.ceil(width / ribbonSpacing) + 3;
  const phaseOffset = riverPhase * ribbonSpacing;
  for (let i = -1; i < totalRibbons; i++) {
    const sx = i * ribbonSpacing + phaseOffset - (cameraX % ribbonSpacing);
    const { topY, bottomY } = sampleRiverBand(sx + cameraX, height);
    const laneOffset = ((i % 3) - 1) * 0.16;
    const ry = topY + (bottomY - topY) * (0.48 + laneOffset) + Math.sin(riverPhase * Math.PI * 2 + i) * 2.5;
    ctx.beginPath();
    ctx.moveTo(sx - 15, ry);
    ctx.quadraticCurveTo(sx, ry - 2, sx + 16, ry + 0.8);
    ctx.stroke();
  }

  ctx.restore();

  // 5. Crisp shoreline highlight line along upper river edge
  ctx.save();
  ctx.strokeStyle =
    palette.mode === "sunset"
      ? "rgba(254, 215, 170, 0.25)"
      : palette.mode === "moonlight"
        ? "rgba(199, 210, 254, 0.20)"
        : "rgba(186, 230, 253, 0.28)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < topPoints.length; i++) {
    const p = topPoints[i]!;
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.restore();
}
