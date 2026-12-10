import type { OasisEnvironmentMode } from "./types";

export interface EnvironmentPalette {
  mode: OasisEnvironmentMode;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  celestialCore: string;
  celestialGlow: string;
  starAlpha: number;
  farRidge: string;
  midHillTop: string;
  midHillBottom: string;
  meadowTop: string;
  meadowBottom: string;
  grassAccent: string;
  stoneLight: string;
  stoneDark: string;
  riverColors: [string, string, string, string];
  riverReflectionAlpha: number;
  lightRimHex: string;
  shadowTint: string;
}

export const ENVIRONMENT_PALETTES: Record<OasisEnvironmentMode, EnvironmentPalette> = {
  daylight: {
    mode: "daylight",
    skyTop: "#1A4248",
    skyMid: "#2A5F5E",
    skyHorizon: "#8DB5A2",
    celestialCore: "#FFF4CC",
    celestialGlow: "rgba(255, 226, 150, 0.28)",
    starAlpha: 0.04,
    farRidge: "rgba(30, 72, 68, 0.65)",
    midHillTop: "#245447",
    midHillBottom: "#173A32",
    meadowTop: "#295E47",
    meadowBottom: "#143328",
    grassAccent: "rgba(167, 224, 192, 0.22)",
    stoneLight: "#5B6F68",
    stoneDark: "#31403C",
    // Restrained natural river water tones rather than neon cyan
    riverColors: ["#1D5E78", "#2B7A7C", "#4E98A2", "#184F68"],
    riverReflectionAlpha: 0.16,
    lightRimHex: "#FDE68A",
    shadowTint: "rgba(11, 29, 23, 0.34)",
  },
  sunset: {
    mode: "sunset",
    skyTop: "#1B1F36",
    skyMid: "#5D3E52",
    skyHorizon: "#C47A53",
    celestialCore: "#FFD89E",
    celestialGlow: "rgba(244, 146, 90, 0.34)",
    starAlpha: 0.18,
    farRidge: "rgba(44, 34, 52, 0.72)",
    midHillTop: "#2B3C3B",
    midHillBottom: "#192427",
    meadowTop: "#31473A",
    meadowBottom: "#16231F",
    grassAccent: "rgba(245, 190, 118, 0.20)",
    stoneLight: "#5D5258",
    stoneDark: "#2F2A33",
    riverColors: ["#334966", "#6D5B70", "#B98062", "#263952"],
    riverReflectionAlpha: 0.2,
    lightRimHex: "#FDBA74",
    shadowTint: "rgba(18, 16, 28, 0.42)",
  },
  moonlight: {
    mode: "moonlight",
    skyTop: "#0B0E18",
    skyMid: "#141C30",
    skyHorizon: "#26324E",
    celestialCore: "#E5E7F5",
    celestialGlow: "rgba(167, 181, 245, 0.24)",
    starAlpha: 0.48,
    farRidge: "rgba(20, 29, 48, 0.80)",
    midHillTop: "#173337",
    midHillBottom: "#0E1E25",
    meadowTop: "#1A3D36",
    meadowBottom: "#0A1B1D",
    grassAccent: "rgba(167, 181, 245, 0.18)",
    stoneLight: "#3E4A5E",
    stoneDark: "#1E2636",
    riverColors: ["#13334B", "#1F4F64", "#5B7CA8", "#0E283D"],
    riverReflectionAlpha: 0.18,
    lightRimHex: "#C7D2FE",
    shadowTint: "rgba(7, 10, 20, 0.48)",
  },
};

export interface BackdropCacheEntry {
  key: string;
  canvas: HTMLCanvasElement;
}

export function createBackdropCache(): { entry: BackdropCacheEntry | null } {
  return { entry: null };
}

/** Draws cached atmospheric sky, celestial glow & crescent moon / sun orb. */
export function drawCachedStaticSky(
  targetCtx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
  palette: EnvironmentPalette,
  cache: { entry: BackdropCacheEntry | null },
) {
  const key = `${Math.round(width)}x${Math.round(height)}@${dpr}:${palette.mode}`;
  if (!cache.entry || cache.entry.key !== key) {
    const offscreen = document.createElement("canvas");
    offscreen.width = Math.max(1, Math.round(width * dpr));
    offscreen.height = Math.max(1, Math.round(height * dpr));
    const octx = offscreen.getContext("2d");
    if (octx) {
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const skyGrad = octx.createLinearGradient(0, 0, 0, height * 0.78);
      skyGrad.addColorStop(0, palette.skyTop);
      skyGrad.addColorStop(0.55, palette.skyMid);
      skyGrad.addColorStop(1, palette.skyHorizon);
      octx.fillStyle = skyGrad;
      octx.fillRect(0, 0, width, height);

      const celestialX = palette.mode === "moonlight" ? width * 0.78 : width * 0.52;
      const celestialY = palette.mode === "sunset" ? height * 0.45 : height * 0.24;
      const glowRadius = Math.max(width * 0.36, 220);

      const halo = octx.createRadialGradient(
        celestialX,
        celestialY,
        0,
        celestialX,
        celestialY,
        glowRadius,
      );
      halo.addColorStop(0, palette.celestialGlow);
      halo.addColorStop(0.48, "rgba(255, 255, 255, 0.03)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      octx.fillStyle = halo;
      octx.fillRect(0, 0, width, height);

      if (palette.mode === "moonlight") {
        const moonCanvas = document.createElement("canvas");
        moonCanvas.width = 48;
        moonCanvas.height = 48;
        const mctx = moonCanvas.getContext("2d");
        if (mctx) {
          mctx.fillStyle = palette.celestialCore;
          mctx.beginPath();
          mctx.arc(24, 24, 15.5, 0, Math.PI * 2);
          mctx.fill();
          mctx.globalCompositeOperation = "destination-out";
          mctx.beginPath();
          mctx.arc(30.5, 19.5, 13.5, 0, Math.PI * 2);
          mctx.fill();
          octx.drawImage(moonCanvas, celestialX - 24, celestialY - 24);
        }
      } else {
        const orbGrad = octx.createRadialGradient(
          celestialX,
          celestialY,
          2,
          celestialX,
          celestialY,
          palette.mode === "sunset" ? 26 : 21,
        );
        orbGrad.addColorStop(0, palette.celestialCore);
        orbGrad.addColorStop(1, "rgba(255, 232, 178, 0)");
        octx.fillStyle = orbGrad;
        octx.beginPath();
        octx.arc(
          celestialX,
          celestialY,
          palette.mode === "sunset" ? 26 : 21,
          0,
          Math.PI * 2,
        );
        octx.fill();
      }

      // Faint sky starlight points (kept subtle so stars feel calm rather than noisy)
      for (let i = 0; i < 22; i++) {
        const sx = (((i * 97 + 31) % 997) / 997) * width;
        const sy = (((i * 53 + 17) % 419) / 419) * (height * 0.46);
        const r = i % 4 === 0 ? 1.25 : 0.85;
        octx.fillStyle = `rgba(229, 231, 240, ${(palette.starAlpha * (0.4 + (i % 4) * 0.14)).toFixed(3)})`;
        octx.beginPath();
        octx.arc(sx, sy, r, 0, Math.PI * 2);
        octx.fill();
      }
    }
    cache.entry = { key, canvas: offscreen };
  }

  targetCtx.drawImage(cache.entry.canvas, 0, 0, width, height);
}

/** Restrained drifting motes (6 subtle light motes rather than noisy particle clouds). */
export function drawAmbientMotes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  riverPhase: number,
  palette: EnvironmentPalette,
) {
  const twoPi = Math.PI * 2;
  for (let i = 0; i < 6; i++) {
    const seed = i * 1.67;
    const mx = width * (0.12 + ((i * 31) % 79) / 100);
    const my =
      height * (0.20 + ((i * 19) % 34) / 100) +
      Math.sin(riverPhase * twoPi + seed) * 4;
    const alpha =
      (0.14 + 0.24 * (0.5 + 0.5 * Math.cos(riverPhase * twoPi + seed))) *
      (palette.mode === "daylight" ? 0.45 : 0.65);
    ctx.fillStyle =
      palette.mode === "moonlight"
        ? `rgba(216, 221, 244, ${alpha.toFixed(3)})`
        : `rgba(255, 224, 140, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSmoothRiverRock(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  palette: EnvironmentPalette,
) {
  ctx.save();
  ctx.fillStyle = palette.shadowTint;
  ctx.beginPath();
  ctx.ellipse(rx + 2, ry + rh * 0.35, rw * 0.56, rh * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createLinearGradient(rx - rw * 0.4, ry - rh, rx + rw * 0.5, ry + rh * 0.4);
  grad.addColorStop(0, palette.stoneLight);
  grad.addColorStop(1, palette.stoneDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(rx - rw * 0.5, ry + rh * 0.2);
  ctx.quadraticCurveTo(rx - rw * 0.45, ry - rh * 0.65, rx - rw * 0.06, ry - rh * 0.72);
  ctx.quadraticCurveTo(rx + rw * 0.42, ry - rh * 0.62, rx + rw * 0.5, ry + rh * 0.22);
  ctx.quadraticCurveTo(rx, ry + rh * 0.4, rx - rw * 0.5, ry + rh * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws layered distant mountains, rolling ridges, natural grass tufts,
 * and smooth riverbank stones (zero decorative trees).
 */
export function drawParallaxTerrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cameraX: number,
  palette: EnvironmentPalette,
) {
  const step = 28;

  // 1. Far mountain horizon silhouette (0.22 parallax)
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let sx = 0; sx <= width + step; sx += step) {
    const wx = sx + cameraX * 0.22;
    const ry =
      height * 0.565 -
      Math.sin(wx * 0.0036) * (height * 0.05) -
      Math.cos(wx * 0.0088) * (height * 0.02);
    ctx.lineTo(sx, ry);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = palette.farRidge;
  ctx.fill();

  // 2. Mid-ground meadow ridge (0.48 parallax)
  const midGrad = ctx.createLinearGradient(0, height * 0.54, 0, height * 0.85);
  midGrad.addColorStop(0, palette.midHillTop);
  midGrad.addColorStop(1, palette.midHillBottom);

  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let sx = 0; sx <= width + step; sx += step) {
    const wx = sx + cameraX * 0.48;
    const hy =
      height * 0.63 +
      Math.sin(wx * 0.005 + 0.8) * (height * 0.028) +
      Math.cos(wx * 0.0112) * (height * 0.012);
    ctx.lineTo(sx, hy);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = midGrad;
  ctx.fill();

  // 3. Foreground riverbank pasture (1.0 world space)
  const meadowGrad = ctx.createLinearGradient(0, height * 0.65, 0, height);
  meadowGrad.addColorStop(0, palette.meadowTop);
  meadowGrad.addColorStop(1, palette.meadowBottom);

  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let sx = 0; sx <= width + step; sx += step) {
    const wx = sx + cameraX;
    const my =
      height * 0.67 +
      Math.sin(wx * 0.0062 + 1.4) * (height * 0.016) +
      Math.cos(wx * 0.0128) * (height * 0.008);
    ctx.lineTo(sx, my);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = meadowGrad;
  ctx.fill();

  // Organic grass blades & occasional weathered riverbank stones
  ctx.strokeStyle = palette.grassAccent;
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  const firstFeature = Math.floor(cameraX / 68) * 68;
  for (let wx = firstFeature; wx < cameraX + width + 68; wx += 68) {
    const sx = wx - cameraX;
    const seed = Math.abs(Math.sin(wx * 0.043));
    const baseY =
      height * 0.705 +
      Math.sin(wx * 0.0062 + 1.4) * (height * 0.015) +
      seed * 12;

    ctx.beginPath();
    ctx.moveTo(sx, baseY);
    ctx.quadraticCurveTo(sx - 3.5, baseY - 6.5, sx - 6, baseY - 11);
    ctx.moveTo(sx + 3.5, baseY + 1);
    ctx.quadraticCurveTo(sx + 6, baseY - 6, sx + 8.5, baseY - 9.5);
    ctx.moveTo(sx + 7, baseY + 1.5);
    ctx.quadraticCurveTo(sx + 10, baseY - 4, sx + 12, baseY - 7);
    ctx.stroke();

    if (Math.floor(wx / 68) % 5 === 0) {
      const rockY = height * 0.768 + Math.sin(wx * 0.0044) * (height * 0.024);
      drawSmoothRiverRock(ctx, sx + 18, rockY - 2, 16 + seed * 10, 8 + seed * 4, palette);
    }
  }
}

/** Computes terrain ground Y coordinate for a tree slot's worldX. */
export function sampleMeadowGroundY(
  worldX: number,
  height: number,
  groundYRatio: number,
): number {
  return (
    height * groundYRatio +
    Math.sin(worldX * 0.0062 + 1.4) * (height * 0.012)
  );
}
