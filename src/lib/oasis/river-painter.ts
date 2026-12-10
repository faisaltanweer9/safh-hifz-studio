import type { EnvironmentPalette } from "./terrain";
import type { OasisTreeSlot } from "./types";

function sampleRiverBand(
  worldX: number,
  height: number,
): { topY: number; bottomY: number } {
  const waveA = Math.sin(worldX * 0.0042) * (height * 0.025);
  const waveB = Math.cos(worldX * 0.0082 + 0.65) * (height * 0.011);
  const topY = height * 0.785 + waveA + waveB;
  const widthWave = Math.sin(worldX * 0.0031 + 1.1) * (height * 0.016);
  const bottomY = Math.min(height * 0.968, topY + height * 0.145 + widthWave);
  return { topY, bottomY };
}

/**
 * Draws a calm, natural riverbank stream with muted specular reflections and gentle ripples.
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

  // Soft mossy shoreline edge strip
  ctx.save();
  ctx.strokeStyle = palette.grassAccent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < topPoints.length; i++) {
    const p = topPoints[i]!;
    if (i === 0) ctx.moveTo(p.x, p.y - 1);
    else ctx.lineTo(p.x, p.y - 1);
  }
  ctx.stroke();

  // Water gradient body
  const shimmerShift = Math.sin(riverPhase * Math.PI * 2) * 0.08;
  const riverGrad = ctx.createLinearGradient(0, height * 0.75, width, height * 0.97);
  riverGrad.addColorStop(0, palette.riverColors[0]);
  riverGrad.addColorStop(Math.max(0.12, Math.min(0.54, 0.36 + shimmerShift)), palette.riverColors[1]);
  riverGrad.addColorStop(Math.max(0.46, Math.min(0.9, 0.68 + shimmerShift)), palette.riverColors[2]);
  riverGrad.addColorStop(1, palette.riverColors[3]);

  ctx.clip(riverPath);
  ctx.fillStyle = riverGrad;
  ctx.fillRect(0, height * 0.72, width, height * 0.28);

  // Subtle vertical canopy reflections under nearby trees
  for (const slot of visibleTrees) {
    const sx = slot.worldX - cameraX;
    if (sx < -120 || sx > width + 120) continue;
    const { topY, bottomY } = sampleRiverBand(slot.worldX, height);
    const refCenterY = topY + (bottomY - topY) * 0.42;
    const canopySpan = (slot.status === "rooted" ? 32 : 14 + slot.stage * 1.8) * slot.scale;
    const waveX = Math.sin(riverPhase * Math.PI * 2 + slot.seed) * 3;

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
        ? `rgba(227, 168, 120, ${(palette.riverReflectionAlpha * 0.78).toFixed(2)})`
        : palette.mode === "moonlight"
          ? `rgba(180, 194, 232, ${(palette.riverReflectionAlpha * 0.75).toFixed(2)})`
          : `rgba(126, 200, 175, ${(palette.riverReflectionAlpha * 0.75).toFixed(2)})`;
    reflGrad.addColorStop(0, tint);
    reflGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = reflGrad;
    ctx.beginPath();
    ctx.ellipse(sx + waveX, refCenterY, canopySpan * 0.85, (bottomY - topY) * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Calm translucent flow lines
  ctx.strokeStyle =
    palette.mode === "sunset"
      ? "rgba(255, 224, 178, 0.24)"
      : palette.mode === "moonlight"
        ? "rgba(218, 224, 244, 0.22)"
        : "rgba(232, 248, 252, 0.28)";
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";

  const ribbonSpacing = 156;
  const totalRibbons = Math.ceil(width / ribbonSpacing) + 3;
  const phaseOffset = riverPhase * ribbonSpacing;
  for (let i = -1; i < totalRibbons; i++) {
    const sx = i * ribbonSpacing + phaseOffset - (cameraX % ribbonSpacing);
    const { topY, bottomY } = sampleRiverBand(sx + cameraX, height);
    const laneOffset = ((i % 3) - 1) * 0.16;
    const ry = topY + (bottomY - topY) * (0.48 + laneOffset) + Math.sin(riverPhase * Math.PI * 2 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(sx - 16, ry);
    ctx.quadraticCurveTo(sx, ry - 1.5, sx + 16, ry + 0.6);
    ctx.stroke();
  }

  ctx.restore();
}
