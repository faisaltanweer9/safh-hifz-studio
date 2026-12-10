import type { EnvironmentPalette } from "./terrain";
import type { OasisSpeciesId } from "./types";

export interface TreePaintContext {
  environment: EnvironmentPalette;
  riverPhase: number;
  swayOffset: number;
  isSelected: boolean;
  growthPulse: number; // 0..1 smooth transition during growth/watering
  treeSeed: number;
}

function drawGroundIsland(
  ctx: CanvasRenderingContext2D,
  palette: EnvironmentPalette,
  isSelected: boolean,
  isGrowing: boolean,
) {
  // Ground contact shadow
  ctx.save();
  ctx.fillStyle = palette.shadowTint;
  ctx.beginPath();
  ctx.ellipse(6, 5, 48, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soil island mound
  const moundGrad = ctx.createRadialGradient(0, 2, 4, 0, 4, 50);
  moundGrad.addColorStop(0, isGrowing ? "#2B5B44" : "#224B39");
  moundGrad.addColorStop(1, "#123026");
  ctx.fillStyle = moundGrad;
  ctx.beginPath();
  ctx.ellipse(0, 3, 46, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Selection or active rim highlight
  if (isSelected || isGrowing) {
    ctx.strokeStyle = isSelected
      ? palette.lightRimHex
      : "rgba(167, 181, 245, 0.45)";
    ctx.lineWidth = isSelected ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 3, isSelected ? 52 : 42, isSelected ? 14 : 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function paintFlaredTrunk(
  ctx: CanvasRenderingContext2D,
  height: number,
  baseHalfW: number,
  topHalfW: number,
  leanX: number,
  barkLight: string,
  barkDark: string,
) {
  ctx.save();

  // Flared lateral roots gripping soil
  ctx.strokeStyle = barkDark;
  ctx.lineWidth = Math.max(2, baseHalfW * 0.42);
  ctx.lineCap = "round";
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * baseHalfW * 0.55, -2);
    ctx.quadraticCurveTo(dir * (baseHalfW + 8), 3, dir * (baseHalfW + 15), 5.5);
    ctx.stroke();
  }

  // Main tapered organic trunk
  const grad = ctx.createLinearGradient(-baseHalfW, -height, baseHalfW + leanX, 2);
  grad.addColorStop(0, barkLight);
  grad.addColorStop(1, barkDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-baseHalfW, 2);
  ctx.quadraticCurveTo(
    -baseHalfW * 0.55 + leanX * 0.35,
    -height * 0.52,
    leanX - topHalfW,
    -height,
  );
  ctx.lineTo(leanX + topHalfW, -height);
  ctx.quadraticCurveTo(
    baseHalfW * 0.55 + leanX * 0.35,
    -height * 0.52,
    baseHalfW,
    2,
  );
  ctx.closePath();
  ctx.fill();

  // Forked primary limbs extending into crown
  ctx.strokeStyle = barkDark;
  ctx.lineWidth = Math.max(2.4, topHalfW * 1.1);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(leanX * 0.65, -height * 0.72);
  ctx.quadraticCurveTo(leanX - 10, -height * 0.9, leanX - 20, -height - 10);
  ctx.moveTo(leanX * 0.7, -height * 0.68);
  ctx.quadraticCurveTo(leanX + 10, -height * 0.88, leanX + 22, -height - 8);
  ctx.stroke();

  // Subtle sunlit bark edge along left contour
  ctx.strokeStyle = "rgba(255, 248, 225, 0.16)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-baseHalfW * 0.7, -4);
  ctx.quadraticCurveTo(
    -baseHalfW * 0.4 + leanX * 0.35,
    -height * 0.5,
    leanX - topHalfW * 0.6,
    -height + 4,
  );
  ctx.stroke();

  ctx.restore();
}

function paintLeafBlade(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  angle: number,
  len: number,
  wid: number,
  lightColor: string,
  darkColor: string,
) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(angle);
  const grad = ctx.createLinearGradient(0, -len, 0, 0);
  grad.addColorStop(0, lightColor);
  grad.addColorStop(1, darkColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(wid, -len * 0.45, 0, -len);
  ctx.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(0, -len * 0.76);
  ctx.stroke();
  ctx.restore();
}

function paintBotanicalCrownCluster(
  ctx: CanvasRenderingContext2D,
  centers: Array<[number, number]>,
  radius: number,
  lightColor: string,
  midColor: string,
  darkShadowColor: string,
  rimHighlight: string,
) {
  ctx.save();
  // Deep under-canopy shadow lobes for 3D depth
  for (let i = 0; i < centers.length; i++) {
    const [cx, cy] = centers[i]!;
    const r = i === centers.length - 1 ? radius * 1.12 : radius;
    ctx.fillStyle = darkShadowColor;
    ctx.beginPath();
    ctx.arc(cx + 2.5, cy + 4.5, r * 0.98, 0, Math.PI * 2);
    ctx.fill();
  }

  // Primary lit foliage volumes
  for (let i = 0; i < centers.length; i++) {
    const [cx, cy] = centers[i]!;
    const r = i === centers.length - 1 ? radius * 1.15 : radius;
    const grad = ctx.createRadialGradient(
      cx - r * 0.34,
      cy - r * 0.38,
      r * 0.1,
      cx,
      cy,
      r,
    );
    grad.addColorStop(0, lightColor);
    grad.addColorStop(0.55, midColor);
    grad.addColorStop(1, darkShadowColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Organic leaf sprigs breaking up circular geometry
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI * 0.85 + k * 0.78 + (i % 2) * 0.25;
      const lx = cx + Math.cos(a) * (r * 0.78);
      const ly = cy + Math.sin(a) * (r * 0.78);
      paintLeafBlade(ctx, lx, ly, a + Math.PI * 0.5, r * 0.46, r * 0.18, lightColor, midColor);
    }
  }

  // Top atmospheric light rim
  const top = centers[centers.length - 1] ?? [0, -90];
  const rimGrad = ctx.createRadialGradient(top[0] - 4, top[1] - 8, 1, top[0], top[1] - 4, radius * 1.25);
  rimGrad.addColorStop(0, `${rimHighlight}33`);
  rimGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(top[0], top[1] - 3, radius * 1.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function paintFivePetalBlossom(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  radius: number,
  petalColor: string,
  coreColor: string,
) {
  ctx.save();
  ctx.translate(bx, by);
  ctx.fillStyle = petalColor;
  for (let p = 0; p < 5; p++) {
    const a = (p * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * radius * 0.52, Math.sin(a) * radius * 0.52, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintPinnateDatePalm(
  ctx: CanvasRenderingContext2D,
  sway: number,
  trunkLight = "#DDA45E",
  trunkDark = "#844B1A",
  frondLight = "#4ADE80",
  frondDark = "#047857",
) {
  ctx.save();
  // Gently arching ringed palm trunk
  const crownX = 7 + sway * 1.1;
  const crownY = -108;

  const trunkGrad = ctx.createLinearGradient(-9, -108, 12, 2);
  trunkGrad.addColorStop(0, trunkLight);
  trunkGrad.addColorStop(1, trunkDark);
  ctx.fillStyle = trunkGrad;
  ctx.beginPath();
  ctx.moveTo(-7.5, 2);
  ctx.quadraticCurveTo(-11, -52, crownX - 3, crownY);
  ctx.lineTo(crownX + 3.5, crownY);
  ctx.quadraticCurveTo(0, -52, 7.5, 2);
  ctx.closePath();
  ctx.fill();

  // Horizontal bark ring bands for botanical texture
  ctx.strokeStyle = "rgba(62, 32, 10, 0.36)";
  ctx.lineWidth = 1.2;
  for (let r = 1; r <= 7; r++) {
    const t = r / 8;
    const ry = -t * 98;
    const rx = (1 - t) * 0 + t * crownX - t * 2;
    ctx.beginPath();
    ctx.moveTo(rx - 4.5, ry);
    ctx.lineTo(rx + 4.5, ry - 1);
    ctx.stroke();
  }

  // Date fruit clusters under crown
  for (const dx of [-8, 8]) {
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.arc(crownX + dx, crownY + 11, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FEF3C7";
    ctx.beginPath();
    ctx.arc(crownX + dx - 1.3, crownY + 9.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7 pinnate arched palm fronds with individual leaflet blades
  const angles = [-2.55, -2.05, -1.55, -1.02, -0.52, -0.1, 0.38];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i]! + sway * 0.015;
    const len = 58;
    const endX = crownX + Math.cos(a) * len;
    const endY = crownY + Math.sin(a) * len + 18;
    const ctrlX = crownX + Math.cos(a) * (len * 0.52);
    const ctrlY = crownY + Math.sin(a) * (len * 0.52) - 11;

    // Spine
    ctx.strokeStyle = frondLight;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(crownX, crownY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();

    // Pinnate leaflets hanging along curve
    ctx.strokeStyle = frondDark;
    ctx.lineWidth = 1.65;
    for (let s = 2; s <= 7; s++) {
      const t = s / 8;
      const omt = 1 - t;
      const px = omt * omt * crownX + 2 * omt * t * ctrlX + t * t * endX;
      const py = omt * omt * crownY + 2 * omt * t * ctrlY + t * t * endY;
      const droop = 7 + (1 - Math.abs(t - 0.5)) * 7;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a + 0.9) * droop, py + droop * 0.88);
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a - 0.8) * (droop * 0.72), py + droop * 0.62);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Paints progressive 11-stage growing plant (0..10). */
export function paintStagePlant(
  ctx: CanvasRenderingContext2D,
  stage: number,
  paintCtx: TreePaintContext,
) {
  const { environment, swayOffset } = paintCtx;
  const rim = environment.lightRimHex;

  switch (stage) {
    case 0: {
      // Stage 0: Seed of Intention resting on fertile soil with gentle radial halo
      const halo = ctx.createRadialGradient(0, -10, 2, 0, -10, 26);
      halo.addColorStop(0, "rgba(253, 230, 138, 0.30)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -10, 26, 0, Math.PI * 2);
      ctx.fill();

      const seedGrad = ctx.createLinearGradient(-10, -24, 10, 0);
      seedGrad.addColorStop(0, "#FDE68A");
      seedGrad.addColorStop(1, "#B45309");
      ctx.fillStyle = seedGrad;
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.bezierCurveTo(11, -18, 12, -3, 0, -1);
      ctx.bezierCurveTo(-12, -3, -11, -18, 0, -25);
      ctx.fill();
      break;
    }

    case 1: {
      // Stage 1: First Sprout
      ctx.strokeStyle = "#86EFAC";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-3 + swayOffset * 0.2, -20, swayOffset * 0.4, -40);
      ctx.stroke();
      paintLeafBlade(ctx, swayOffset * 0.35, -34, -0.75 + swayOffset * 0.01, 28, 11, "#A7F3D0", "#10B981");
      paintLeafBlade(ctx, swayOffset * 0.35, -36, 0.75 + swayOffset * 0.01, 26, 10, "#6EE7B7", "#059669");
      break;
    }

    case 2: {
      // Stage 2: Growing Seedling
      ctx.strokeStyle = "#6EE7B7";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(4 + swayOffset * 0.3, -28, swayOffset * 0.5, -62);
      ctx.stroke();
      paintLeafBlade(ctx, swayOffset * 0.25, -30, -0.9, 28, 11, "#86EFAC", "#16A34A");
      paintLeafBlade(ctx, swayOffset * 0.3, -36, 0.9, 28, 11, "#6EE7B7", "#059669");
      paintLeafBlade(ctx, swayOffset * 0.45, -56, -0.55, 32, 12, "#BEF264", "#10B981");
      paintLeafBlade(ctx, swayOffset * 0.48, -58, 0.55, 30, 11, "#A7F3D0", "#059669");
      break;
    }

    case 3:
    case 4: {
      // Stage 3: Nurtured Plant | Stage 4: Strong Roots
      if (stage === 4) {
        ctx.strokeStyle = "#D99B4E";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        for (const dx of [-22, -11, 11, 22]) {
          ctx.beginPath();
          ctx.moveTo(0, -3);
          ctx.quadraticCurveTo(dx * 0.6, 2, dx, 5.5);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = "#4ADE80";
      ctx.lineCap = "round";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-2 + swayOffset * 0.3, -38, swayOffset * 0.6, -78);
      ctx.stroke();

      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-1, -34);
      ctx.quadraticCurveTo(-16, -46, -24 + swayOffset * 0.5, -60);
      ctx.moveTo(1, -40);
      ctx.quadraticCurveTo(18, -50, 26 + swayOffset * 0.5, -64);
      ctx.stroke();

      paintLeafBlade(ctx, -24 + swayOffset * 0.5, -60, -0.65, 30, 12, "#BEF264", "#16A34A");
      paintLeafBlade(ctx, -14, -46, -1.1, 24, 10, "#86EFAC", "#059669");
      paintLeafBlade(ctx, 26 + swayOffset * 0.5, -64, 0.65, 30, 12, "#A7F3D0", "#0D9488");
      paintLeafBlade(ctx, 15, -50, 1.1, 24, 10, "#6EE7B7", "#059669");
      paintLeafBlade(ctx, swayOffset * 0.6, -76, -0.28, 34, 13, "#FEF08A", "#22C55E");
      paintLeafBlade(ctx, swayOffset * 0.6, -76, 0.34, 32, 12, "#A7F3D0", "#10B981");

      if (stage === 4) {
        paintFivePetalBlossom(ctx, swayOffset * 0.6, -90, 5.5, "#FDE68A", "#F59E0B");
      }
      break;
    }

    case 5: {
      paintFlaredTrunk(ctx, 74, 7.5, 3, swayOffset * 0.25, "#A16207", "#5C3311");
      paintBotanicalCrownCluster(
        ctx,
        [
          [-25 + swayOffset * 0.4, -74],
          [25 + swayOffset * 0.4, -72],
          [-14 + swayOffset * 0.5, -96],
          [16 + swayOffset * 0.5, -94],
          [swayOffset * 0.6, -110],
        ],
        21,
        "#86EFAC",
        "#10B981",
        "#064E3B",
        rim,
      );
      break;
    }

    case 6: {
      // Stage 6: Sturdy Conifer Pine
      paintFlaredTrunk(ctx, 48, 7, 3.5, swayOffset * 0.15, "#854D0E", "#451A03");
      const tiers = [
        { y: -34, w: 46, h: 42, c1: "#34D399", c2: "#064E3B" },
        { y: -58, w: 38, h: 40, c1: "#6EE7B7", c2: "#047857" },
        { y: -82, w: 30, h: 38, c1: "#A7F3D0", c2: "#059669" },
      ];
      for (const tier of tiers) {
        const tipX = swayOffset * (0.2 + Math.abs(tier.y) / 140);
        const grad = ctx.createLinearGradient(0, tier.y - tier.h, 0, tier.y);
        grad.addColorStop(0, tier.c1);
        grad.addColorStop(1, tier.c2);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(tipX, tier.y - tier.h);
        ctx.lineTo(tier.w + tipX * 0.4, tier.y);
        ctx.quadraticCurveTo(0, tier.y + 7, -tier.w + tipX * 0.4, tier.y);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 7: {
      paintPinnateDatePalm(ctx, swayOffset);
      break;
    }

    case 8: {
      paintFlaredTrunk(ctx, 76, 8, 3.2, swayOffset * 0.25, "#A16207", "#5C3311");
      paintBotanicalCrownCluster(
        ctx,
        [
          [-26 + swayOffset * 0.4, -76],
          [26 + swayOffset * 0.4, -74],
          [-14 + swayOffset * 0.5, -98],
          [16 + swayOffset * 0.5, -96],
          [swayOffset * 0.6, -112],
        ],
        22,
        "#6EE7B7",
        "#059669",
        "#064E3B",
        rim,
      );
      const blossoms: Array<[number, number]> = [
        [-28, -82],
        [-14, -104],
        [4, -118],
        [22, -98],
        [30, -76],
        [-6, -84],
        [12, -74],
      ];
      for (const [bx, by] of blossoms) {
        paintFivePetalBlossom(ctx, bx + swayOffset * 0.5, by, 5.2, "#FDA4AF", "#FEF08A");
      }
      break;
    }

    case 9: {
      const aura = ctx.createRadialGradient(0, -92, 6, 0, -92, 54);
      aura.addColorStop(0, "rgba(52, 211, 153, 0.24)");
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -92, 54, 0, Math.PI * 2);
      ctx.fill();

      paintFlaredTrunk(ctx, 76, 8.5, 3.4, swayOffset * 0.25, "#A16207", "#5C3311");
      paintBotanicalCrownCluster(
        ctx,
        [
          [-26 + swayOffset * 0.4, -76],
          [26 + swayOffset * 0.4, -74],
          [-15 + swayOffset * 0.5, -98],
          [16 + swayOffset * 0.5, -96],
          [swayOffset * 0.6, -112],
        ],
        22,
        "#86EFAC",
        "#10B981",
        "#047857",
        rim,
      );
      const fruits: Array<[number, number, string]> = [
        [-24, -82, "#FB7185"],
        [20, -84, "#FBBF24"],
        [-10, -102, "#FBBF24"],
        [10, -104, "#FB7185"],
        [-4, -76, "#FB7185"],
        [14, -68, "#FBBF24"],
      ];
      for (const [fx, fy, color] of fruits) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(fx + swayOffset * 0.5, fy, 5.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
        ctx.beginPath();
        ctx.arc(fx + swayOffset * 0.5 - 1.2, fy - 1.2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    default: {
      const crownAura = ctx.createRadialGradient(0, -96, 8, 0, -96, 62);
      crownAura.addColorStop(0, "rgba(255, 213, 79, 0.28)");
      crownAura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = crownAura;
      ctx.beginPath();
      ctx.arc(0, -96, 62, 0, Math.PI * 2);
      ctx.fill();

      paintStagePlant(ctx, 8, paintCtx);
      const gems: Array<[number, number]> = [
        [-18, -90],
        [18, -88],
        [0, -106],
        [-8, -72],
        [10, -70],
      ];
      for (const [gx, gy] of gems) {
        ctx.fillStyle = "#FFD54F";
        ctx.beginPath();
        ctx.arc(gx + swayOffset * 0.5, gy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(gx + swayOffset * 0.5 - 1, gy - 1, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
}

/** Paints any of the 15 named botanical species trees inside the landscape. */
export function paintSacredSpeciesTree(
  ctx: CanvasRenderingContext2D,
  speciesId: OasisSpeciesId,
  paintCtx: TreePaintContext,
) {
  const { environment, swayOffset } = paintCtx;
  const rim = environment.lightRimHex;

  switch (speciesId) {
    case "ajwaPalm":
      paintPinnateDatePalm(ctx, swayOffset);
      break;

    case "firdawsPomegranate":
      paintFlaredTrunk(ctx, 76, 8, 3.2, swayOffset * 0.22, "#9A5B1A", "#5C3311");
      paintBotanicalCrownCluster(
        ctx,
        [[-24, -74], [24, -72], [-14, -96], [16, -94], [0, -108]],
        21,
        "#86EFAC",
        "#10B981",
        "#065F46",
        rim,
      );
      for (const [px, py] of [[-22, -74], [16, -86], [-6, -104], [24, -66]] as const) {
        ctx.fillStyle = "#F43F5E";
        ctx.beginPath();
        ctx.arc(px + swayOffset * 0.4, py, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FECDD3";
        ctx.beginPath();
        ctx.arc(px + swayOffset * 0.4 - 1.1, py - 1.2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;

    case "sinaiOlive":
      paintFlaredTrunk(ctx, 74, 8, 3.5, swayOffset * 0.2, "#B4834B", "#624321");
      paintBotanicalCrownCluster(
        ctx,
        [[-24, -76], [24, -74], [-13, -96], [15, -95], [0, -108]],
        21,
        "#A7F3D0",
        "#34D399",
        "#14532D",
        rim,
      );
      for (const [ox, oy] of [[-18, -80], [18, -78], [0, -102], [8, -68]] as const) {
        ctx.fillStyle = "#FACC15";
        ctx.beginPath();
        ctx.ellipse(ox + swayOffset * 0.4, oy, 3, 4.3, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;

    case "kawtharVine": {
      ctx.strokeStyle = "#854D0E";
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-24, 2);
      ctx.lineTo(-24, -74);
      ctx.quadraticCurveTo(0, -106, 24, -74);
      ctx.lineTo(24, 2);
      ctx.stroke();

      paintBotanicalCrownCluster(
        ctx,
        [[-16, -82], [16, -82], [0, -94]],
        17,
        "#6EE7B7",
        "#10B981",
        "#047857",
        rim,
      );
      for (const [gx, gy] of [[-14, -64], [0, -70], [14, -64]] as const) {
        ctx.fillStyle = "#C084FC";
        ctx.beginPath();
        ctx.arc(gx, gy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#A855F7";
        ctx.beginPath();
        ctx.arc(gx + 2, gy + 5.5, 4.1, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "sidratAlMuntaha": {
      const aura = ctx.createRadialGradient(0, -90, 6, 0, -90, 52);
      aura.addColorStop(0, "rgba(45, 212, 191, 0.28)");
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -90, 52, 0, Math.PI * 2);
      ctx.fill();

      paintFlaredTrunk(ctx, 78, 8.5, 3.2, swayOffset * 0.22, "#9A6736", "#543318");
      paintBotanicalCrownCluster(
        ctx,
        [[-25, -76], [25, -74], [-14, -98], [16, -96], [0, -110]],
        22,
        "#5EEAD4",
        "#14B8A6",
        "#0F766E",
        rim,
      );
      for (const [gx, gy] of [[-16, -88], [16, -86], [0, -106]] as const) {
        ctx.fillStyle = "#FDE68A";
        ctx.beginPath();
        ctx.arc(gx + swayOffset * 0.4, gy, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "atTinFig":
      paintFlaredTrunk(ctx, 74, 8, 3.2, swayOffset * 0.2, "#92571C", "#573210");
      paintBotanicalCrownCluster(
        ctx,
        [[-23, -74], [23, -74], [-13, -95], [14, -95], [0, -108]],
        21,
        "#86EFAC",
        "#22C55E",
        "#166534",
        rim,
      );
      for (const [fx, fy] of [[-20, -78], [18, -74], [-4, -100], [10, -88]] as const) {
        ctx.fillStyle = "#9333EA";
        ctx.beginPath();
        ctx.ellipse(fx, fy, 3.8, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#E9D5FF";
        ctx.beginPath();
        ctx.arc(fx - 1, fy - 1.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;

    case "talhAcacia":
      paintFlaredTrunk(ctx, 78, 6.5, 2.8, swayOffset * 0.25, "#A16207", "#63380E");
      paintBotanicalCrownCluster(
        ctx,
        [[-28, -74], [0, -78], [28, -74], [-14, -92], [14, -92]],
        17,
        "#A7F3D0",
        "#10B981",
        "#059669",
        rim,
      );
      for (const [bx, by] of [[-24, -84], [0, -98], [24, -84], [-10, -72], [14, -72]] as const) {
        paintFivePetalBlossom(ctx, bx + swayOffset * 0.4, by, 4.6, "#FACC15", "#FEF9C3");
      }
      break;

    case "thornlessSidr":
      paintFlaredTrunk(ctx, 76, 8, 3.2, swayOffset * 0.2, "#9A5B1A", "#573210");
      paintBotanicalCrownCluster(
        ctx,
        [[-24, -75], [24, -75], [-14, -96], [15, -96], [0, -108]],
        21,
        "#6EE7B7",
        "#10B981",
        "#047857",
        rim,
      );
      for (const [bx, by] of [[-18, -76], [18, -78], [-6, -98], [10, -90]] as const) {
        ctx.fillStyle = "#FBBF24";
        ctx.beginPath();
        ctx.arc(bx, by, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FEF3C7";
        ctx.beginPath();
        ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;

    case "extendedShade": {
      paintFlaredTrunk(ctx, 82, 7.5, 3, swayOffset * 0.2, "#854D0E", "#4A270A");
      paintBotanicalCrownCluster(
        ctx,
        [[-30, -68], [-18, -86], [0, -96], [18, -86], [30, -68]],
        19,
        "#34D399",
        "#059669",
        "#064E3B",
        rim,
      );
      ctx.strokeStyle = "rgba(110, 231, 183, 0.78)";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      for (const dx of [-26, -13, 13, 26]) {
        ctx.beginPath();
        ctx.moveTo(dx, -66);
        ctx.quadraticCurveTo(dx * 1.15 + swayOffset * 0.6, -42, dx * 1.1 + swayOffset, -24);
        ctx.stroke();
      }
      break;
    }

    case "camphorBlossom":
      paintFlaredTrunk(ctx, 74, 6.5, 2.8, swayOffset * 0.2, "#E2E8F0", "#94A3B8");
      paintBotanicalCrownCluster(
        ctx,
        [[-20, -76], [20, -76], [-10, -96], [10, -96], [0, -106]],
        19,
        "#E0F2FE",
        "#38BDF8",
        "#0369A1",
        rim,
      );
      for (const [cx, cy] of [[-16, -86], [14, -84], [0, -104], [-4, -72]] as const) {
        paintFivePetalBlossom(ctx, cx, cy, 4.6, "#FFFFFF", "#FDE68A");
      }
      break;

    case "zanjabilBloom":
      paintFlaredTrunk(ctx, 74, 7.5, 3.2, swayOffset * 0.22, "#9A5B1A", "#573210");
      paintBotanicalCrownCluster(
        ctx,
        [[-24, -74], [24, -74], [-13, -96], [15, -94], [0, -108]],
        21,
        "#86EFAC",
        "#16A34A",
        "#065F46",
        rim,
      );
      for (const [zx, zy] of [[-20, -74], [18, -76], [-8, -98], [12, -92]] as const) {
        paintFivePetalBlossom(ctx, zx, zy, 5.2, "#FB7185", "#FDE047");
      }
      break;

    case "rayhanBasil":
      paintFlaredTrunk(ctx, 44, 6.5, 2.8, swayOffset * 0.16, "#854D0E", "#4A270A");
      paintBotanicalCrownCluster(
        ctx,
        [[0, -48], [-18, -56], [18, -56], [0, -78], [0, -98]],
        20,
        "#5EEAD4",
        "#14B8A6",
        "#0F766E",
        rim,
      );
      for (const [bx, by] of [[-16, -64], [16, -64], [0, -92]] as const) {
        paintFivePetalBlossom(ctx, bx, by, 4, "#BAE6FD", "#FFFFFF");
      }
      break;

    case "afnanBoughs":
      for (const dx of [-14, 14]) {
        ctx.fillStyle = "#6D3B14";
        ctx.fillRect(dx - 3.5, -40, 7, 42);
        const spireGrad = ctx.createLinearGradient(dx, -112, dx, -28);
        spireGrad.addColorStop(0, "#6EE7B7");
        spireGrad.addColorStop(1, "#064E3B");
        ctx.fillStyle = spireGrad;
        ctx.beginPath();
        ctx.moveTo(dx + swayOffset * 0.45, -112);
        ctx.lineTo(dx + 18, -34);
        ctx.quadraticCurveTo(dx, -27, dx - 18, -34);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#A7F3D0";
      ctx.beginPath();
      ctx.arc(-14, -92, 3, 0, Math.PI * 2);
      ctx.arc(14, -84, 3, 0, Math.PI * 2);
      ctx.fill();
      break;

    case "tasbihSeedlings": {
      const palmAura = ctx.createRadialGradient(5, -104, 3, 5, -104, 28);
      palmAura.addColorStop(0, "rgba(254, 240, 138, 0.30)");
      palmAura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = palmAura;
      ctx.beginPath();
      ctx.arc(5, -104, 28, 0, Math.PI * 2);
      ctx.fill();
      paintPinnateDatePalm(ctx, swayOffset, "#FDE68A", "#B45309", "#6EE7B7", "#059669");
      break;
    }

    case "tubaCanopy": {
      const tubaAura = ctx.createRadialGradient(0, -94, 8, 0, -94, 58);
      tubaAura.addColorStop(0, "rgba(251, 191, 36, 0.30)");
      tubaAura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = tubaAura;
      ctx.beginPath();
      ctx.arc(0, -94, 58, 0, Math.PI * 2);
      ctx.fill();

      paintFlaredTrunk(ctx, 84, 8.5, 3.2, swayOffset * 0.25, "#D97706", "#78350F");
      paintBotanicalCrownCluster(
        ctx,
        [[-30, -76], [30, -76], [-16, -98], [16, -98], [0, -112]],
        22,
        "#FEF08A",
        "#34D399",
        "#059669",
        rim,
      );
      for (const [sx, sy] of [[-22, -88], [22, -88], [0, -112], [0, -82]] as const) {
        ctx.fillStyle = "#FFD54F";
        ctx.beginPath();
        ctx.arc(sx, sy, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
}

/** Paints a positioned landscape tree (rooted species or active stage plant). */
export function paintPositionedForestTree(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  groundY: number,
  scale: number,
  status: "rooted" | "growing",
  stage: number,
  speciesId: OasisSpeciesId,
  paintCtx: TreePaintContext,
) {
  ctx.save();
  ctx.translate(screenX, groundY);

  drawGroundIsland(ctx, paintCtx.environment, paintCtx.isSelected, status === "growing");

  const growthEase =
    paintCtx.growthPulse > 0
      ? 1 + Math.sin(paintCtx.growthPulse * Math.PI) * 0.085
      : 1;
  ctx.scale(scale * growthEase, scale * growthEase);

  if (status === "rooted") {
    paintSacredSpeciesTree(ctx, speciesId, paintCtx);
  } else {
    paintStagePlant(ctx, stage, paintCtx);
  }

  // Luminous upward nourishment ring during growth transition
  if (paintCtx.growthPulse > 0.02 && status === "growing") {
    const p = paintCtx.growthPulse;
    const alpha = Math.max(0, (1 - p) * 0.65);
    ctx.strokeStyle = `rgba(253, 230, 138, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -p * 78, 36 + p * 20, 11 + p * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/** Paints interactive falling water droplet (0..0.55) + soil splash ripple (0.55..1). */
export function paintWaterDropletSplash(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  groundY: number,
  canvasHeight: number,
  splashProgress: number,
) {
  if (splashProgress <= 0.001 || splashProgress >= 0.999) return;

  ctx.save();
  if (splashProgress < 0.55) {
    const fallT = splashProgress / 0.55;
    const eased = fallT * fallT * fallT; // Cubic easeIn matching Flutter Curves.easeIn
    const startY = canvasHeight * 0.14;
    const endY = groundY - 42;
    const dropY = startY + (endY - startY) * eased;

    const grad = ctx.createLinearGradient(screenX, dropY - 14, screenX, dropY + 7);
    grad.addColorStop(0, "#E0F2FE");
    grad.addColorStop(1, "#0EA5E9");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(screenX, dropY - 14);
    ctx.quadraticCurveTo(screenX + 9, dropY, screenX, dropY + 7);
    ctx.quadraticCurveTo(screenX - 9, dropY, screenX, dropY - 14);
    ctx.fill();
  } else {
    const rippleT = (splashProgress - 0.55) / 0.45;
    const alpha = Math.max(0, (1 - rippleT) * 0.88);
    ctx.strokeStyle = `rgba(103, 232, 249, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(
      screenX,
      groundY + 3,
      24 + rippleT * 52,
      6.5 + rippleT * 13,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.restore();
}
