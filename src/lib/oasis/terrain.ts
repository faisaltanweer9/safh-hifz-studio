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
  riverColors: [string, string, string, string];
  riverReflectionAlpha: number;
  lightRimHex: string;
  shadowTint: string;
  foliageLightMix: number;
}

export const ENVIRONMENT_PALETTES: Record<OasisEnvironmentMode, EnvironmentPalette> = {
  daylight: {
    mode: "daylight",
    skyTop: "#134248",
    skyMid: "#1F6461",
    skyHorizon: "#7FB6A4",
    celestialCore: "#FFF3C4",
    celestialGlow: "rgba(255, 224, 140, 0.34)",
    starAlpha: 0.08,
    farRidge: "rgba(25, 76, 68, 0.72)",
    midHillTop: "#1D5E4C",
    midHillBottom: "#124136",
    meadowTop: "#246B50",
    meadowBottom: "#0F382B",
    grassAccent: "rgba(167, 243, 208, 0.24)",
    riverColors: ["#0D88B8", "#23BEB0", "#7CE7F5", "#0B76A4"],
    riverReflectionAlpha: 0.18,
    lightRimHex: "#FEF08A",
    shadowTint: "rgba(9, 31, 25, 0.32)",
    foliageLightMix: 0.12,
  },
  sunset: {
    mode: "sunset",
    skyTop: "#191E36",
    skyMid: "#5D3B4F",
    skyHorizon: "#CF7E52",
    celestialCore: "#FFD89B",
    celestialGlow: "rgba(249, 148, 86, 0.38)",
    starAlpha: 0.22,
    farRidge: "rgba(44, 34, 52, 0.78)",
    midHillTop: "#2C3E3D",
    midHillBottom: "#182528",
    meadowTop: "#334C3E",
    meadowBottom: "#14231F",
    grassAccent: "rgba(251, 191, 36, 0.22)",
    riverColors: ["#33496B", "#7C627A", "#E39B6D", "#253B59"],
    riverReflectionAlpha: 0.22,
    lightRimHex: "#FDBA74",
    shadowTint: "rgba(18, 16, 30, 0.42)",
    foliageLightMix: 0.24,
  },
  moonlight: {
    mode: "moonlight",
    skyTop: "#090C16",
    skyMid: "#131A2F",
    skyHorizon: "#253252",
    celestialCore: "#E5E7F5",
    celestialGlow: "rgba(167, 181, 245, 0.28)",
    starAlpha: 0.52,
    farRidge: "rgba(19, 28, 48, 0.84)",
    midHillTop: "#143438",
    midHillBottom: "#0C1F26",
    meadowTop: "#17423B",
    meadowBottom: "#081C1D",
    grassAccent: "rgba(167, 181, 245, 0.20)",
    riverColors: ["#0F334C", "#1B5B6E", "#7EA5D6", "#0D2A42"],
    riverReflectionAlpha: 0.2,
    lightRimHex: "#C7D2FE",
    shadowTint: "rgba(7, 10, 20, 0.50)",
    foliageLightMix: 0.16,
  },
};

export interface BackdropCacheEntry {
  key: string;
  canvas: HTMLCanvasElement;
}

export function createBackdropCache(): { entry: BackdropCacheEntry | null } {
  return { entry: null };
}

/** Draws static sky, celestial glow & ambient stars onto a cached offscreen canvas. */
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

      // 1. Atmospheric multi-stop sky gradient
      const skyGrad = octx.createLinearGradient(0, 0, 0, height * 0.78);
      skyGrad.addColorStop(0, palette.skyTop);
      skyGrad.addColorStop(0.54, palette.skyMid);
      skyGrad.addColorStop(1, palette.skyHorizon);
      octx.fillStyle = skyGrad;
      octx.fillRect(0, 0, width, height);

      // 2. Celestial orb + soft atmospheric scatter
      const celestialX =
        palette.mode === "moonlight" ? width * 0.78 : width * 0.52;
      const celestialY =
        palette.mode === "sunset" ? height * 0.44 : height * 0.24;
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
      halo.addColorStop(0.45, "rgba(255, 255, 255, 0.04)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      octx.fillStyle = halo;
      octx.fillRect(0, 0, width, height);

      if (palette.mode === "moonlight") {
        // Transparent cutout crescent moon composited onto starry sky
        const moonCanvas = document.createElement("canvas");
        moonCanvas.width = 48;
        moonCanvas.height = 48;
        const mctx = moonCanvas.getContext("2d");
        if (mctx) {
          mctx.fillStyle = palette.celestialCore;
          mctx.beginPath();
          mctx.arc(24, 24, 16, 0, Math.PI * 2);
          mctx.fill();
          mctx.globalCompositeOperation = "destination-out";
          mctx.beginPath();
          mctx.arc(30.5, 19.5, 14, 0, Math.PI * 2);
          mctx.fill();
          octx.drawImage(moonCanvas, celestialX - 24, celestialY - 24);
        }
      } else {
        // Soft sunlit disc
        const orbGrad = octx.createRadialGradient(
          celestialX,
          celestialY,
          2,
          celestialX,
          celestialY,
          palette.mode === "sunset" ? 28 : 22,
        );
        orbGrad.addColorStop(0, palette.celestialCore);
        orbGrad.addColorStop(1, "rgba(255, 232, 178, 0)");
        octx.fillStyle = orbGrad;
        octx.beginPath();
        octx.arc(
          celestialX,
          celestialY,
          palette.mode === "sunset" ? 28 : 22,
          0,
          Math.PI * 2,
        );
        octx.fill();
      }

      // 3. Distant subtle starlight points in sky upper third
      for (let i = 0; i < 26; i++) {
        const sx = ((i * 97 + 31) % 997) / 997 * width;
        const sy = ((i * 53 + 17) % 419) / 419 * (height * 0.48);
        const r = i % 3 === 0 ? 1.4 : 0.9;
        octx.fillStyle = `rgba(229, 231, 240, ${(palette.starAlpha * (0.45 + (i % 4) * 0.14)).toFixed(3)})`;
        octx.beginPath();
        octx.arc(sx, sy, r, 0, Math.PI * 2);
        octx.fill();
      }
    }
    cache.entry = { key, canvas: offscreen };
  }

  targetCtx.drawImage(cache.entry.canvas, 0, 0, width, height);
}

/** Draws floating soft nur motes drifting slowly in air. */
export function drawAmbientMotes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  riverPhase: number,
  palette: EnvironmentPalette,
) {
  const twoPi = Math.PI * 2;
  for (let i = 0; i < 14; i++) {
    const seed = i * 1.43;
    const mx = width * (0.06 + ((i * 29) % 89) / 100);
    const my =
      height * (0.14 + ((i * 17) % 42) / 100) +
      Math.sin(riverPhase * twoPi + seed) * 5.5;
    const alpha =
      (0.18 + 0.36 * (0.5 + 0.5 * Math.cos(riverPhase * twoPi + seed))) *
      (palette.mode === "daylight" ? 0.55 : 0.72);
    ctx.fillStyle =
      palette.mode === "moonlight"
        ? `rgba(216, 221, 244, ${alpha.toFixed(3)})`
        : `rgba(255, 224, 130, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, i % 2 === 0 ? 1.7 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draws layered parallax ridges, meadow banks & soft grass accents in world space.
 */
export function drawParallaxTerrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cameraX: number,
  palette: EnvironmentPalette,
) {
  const step = 28;

  // 1. Far misty mountain silhouettes (parallax 0.24)
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let sx = 0; sx <= width + step; sx += step) {
    const wx = sx + cameraX * 0.24;
    const ry =
      height * 0.56 -
      Math.sin(wx * 0.0038) * (height * 0.048) -
      Math.cos(wx * 0.0091) * (height * 0.022);
    ctx.lineTo(sx, ry);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = palette.farRidge;
  ctx.fill();

  // 2. Mid-ground rolling Sanctuary hills (parallax 0.52)
  const midGrad = ctx.createLinearGradient(0, height * 0.54, 0, height * 0.84);
  midGrad.addColorStop(0, palette.midHillTop);
  midGrad.addColorStop(1, palette.midHillBottom);

  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let sx = 0; sx <= width + step; sx += step) {
    const wx = sx + cameraX * 0.52;
    const hy =
      height * 0.625 +
      Math.sin(wx * 0.0052 + 0.8) * (height * 0.03) +
      Math.cos(wx * 0.0115) * (height * 0.014);
    ctx.lineTo(sx, hy);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = midGrad;
  ctx.fill();

  // 3. Foreground meadow terrace supporting trees cleanly (1.0 world space)
  const meadowGrad = ctx.createLinearGradient(0, height * 0.64, 0, height);
  meadowGrad.addColorStop(0, palette.meadowTop);
  meadowGrad.addColorStop(1, palette.meadowBottom);

  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let sx = 0; sx <= width + step; sx += step) {
    const wx = sx + cameraX;
    const my =
      height * 0.665 +
      Math.sin(wx * 0.0064 + 1.4) * (height * 0.018) +
      Math.cos(wx * 0.013) * (height * 0.009);
    ctx.lineTo(sx, my);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = meadowGrad;
  ctx.fill();

  // Subtle repeating botanical grass blade accents along meadow ridge
  ctx.strokeStyle = palette.grassAccent;
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  const firstGrass = Math.floor(cameraX / 54) * 54;
  for (let wx = firstGrass; wx < cameraX + width + 54; wx += 54) {
    const sx = wx - cameraX;
    const baseY =
      height * 0.695 +
      Math.sin(wx * 0.0064 + 1.4) * (height * 0.016) +
      Math.cos(wx * 0.017) * 6;
    ctx.beginPath();
    ctx.moveTo(sx, baseY);
    ctx.quadraticCurveTo(sx - 4, baseY - 7, sx - 6, baseY - 11);
    ctx.moveTo(sx + 4, baseY + 1);
    ctx.quadraticCurveTo(sx + 7, baseY - 6, sx + 9, baseY - 10);
    ctx.stroke();
  }
}

/** Computes consistent terrain ground Y coordinate for a tree's worldX. */
export function sampleMeadowGroundY(
  worldX: number,
  height: number,
  groundYRatio: number,
): number {
  return (
    height * groundYRatio +
    Math.sin(worldX * 0.0064 + 1.4) * (height * 0.012)
  );
}
