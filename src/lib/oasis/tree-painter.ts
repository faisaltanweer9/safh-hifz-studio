import type { EnvironmentPalette } from "./terrain";
import type { OasisSpeciesId } from "./types";

export interface TreePaintContext {
  environment: EnvironmentPalette;
  riverPhase: number;
  swayOffset: number;
  isSelected: boolean;
  growthPulse: number;
  variationSeed: number;
}

type BotanicalFamily = "palm" | "conifer" | "willow" | "vine" | "acacia" | "shrub" | "broadleaf";

interface SpeciesVisualStyle {
  family: BotanicalFamily;
  barkLight: string;
  barkDark: string;
  foliageLight: string;
  foliageMid: string;
  foliageShadow: string;
  accentKind: "none" | "pomegranate" | "olive" | "grape" | "gold-fruit" | "fig" | "blossom-gold" | "blossom-white" | "blossom-coral" | "blossom-sky" | "dew" | "gem";
  heightFactor: number;
}

const SPECIES_STYLES: Record<OasisSpeciesId, SpeciesVisualStyle> = {
  ajwaPalm: {
    family: "palm",
    barkLight: "#C28B4E",
    barkDark: "#6E4118",
    foliageLight: "#49B675",
    foliageMid: "#1B8350",
    foliageShadow: "#0C4B32",
    accentKind: "gold-fruit",
    heightFactor: 1.06,
  },
  tasbihSeedlings: {
    family: "palm",
    barkLight: "#D7AC5D",
    barkDark: "#82521B",
    foliageLight: "#5CC88C",
    foliageMid: "#22915F",
    foliageShadow: "#0F5239",
    accentKind: "blossom-gold",
    heightFactor: 1.0,
  },
  afnanBoughs: {
    family: "conifer",
    barkLight: "#7F4D26",
    barkDark: "#43240E",
    foliageLight: "#56B985",
    foliageMid: "#1D7B52",
    foliageShadow: "#0C422E",
    accentKind: "dew",
    heightFactor: 1.08,
  },
  extendedShade: {
    family: "willow",
    barkLight: "#7A4C24",
    barkDark: "#3F240D",
    foliageLight: "#52BA88",
    foliageMid: "#1D8058",
    foliageShadow: "#0B4230",
    accentKind: "none",
    heightFactor: 1.04,
  },
  kawtharVine: {
    family: "vine",
    barkLight: "#8F5A2B",
    barkDark: "#512E12",
    foliageLight: "#59BF89",
    foliageMid: "#228554",
    foliageShadow: "#0E4A2F",
    accentKind: "grape",
    heightFactor: 0.94,
  },
  talhAcacia: {
    family: "acacia",
    barkLight: "#98632C",
    barkDark: "#533111",
    foliageLight: "#7EC78B",
    foliageMid: "#2E8B57",
    foliageShadow: "#134E31",
    accentKind: "blossom-gold",
    heightFactor: 1.02,
  },
  rayhanBasil: {
    family: "shrub",
    barkLight: "#7B4E25",
    barkDark: "#452810",
    foliageLight: "#65C9B6",
    foliageMid: "#1D8B7E",
    foliageShadow: "#0E4C49",
    accentKind: "blossom-sky",
    heightFactor: 0.88,
  },
  firdawsPomegranate: {
    family: "broadleaf",
    barkLight: "#8E5828",
    barkDark: "#4B2A10",
    foliageLight: "#69C58B",
    foliageMid: "#1F8653",
    foliageShadow: "#0D472E",
    accentKind: "pomegranate",
    heightFactor: 0.98,
  },
  sinaiOlive: {
    family: "broadleaf",
    barkLight: "#A6845E",
    barkDark: "#57432B",
    foliageLight: "#95C9A2",
    foliageMid: "#448A5E",
    foliageShadow: "#1F4F37",
    accentKind: "olive",
    heightFactor: 0.96,
  },
  sidratAlMuntaha: {
    family: "broadleaf",
    barkLight: "#8D6035",
    barkDark: "#472B14",
    foliageLight: "#61C4AE",
    foliageMid: "#1C8879",
    foliageShadow: "#0D4A48",
    accentKind: "gem",
    heightFactor: 1.05,
  },
  atTinFig: {
    family: "broadleaf",
    barkLight: "#8C633A",
    barkDark: "#4A2E16",
    foliageLight: "#6BC27E",
    foliageMid: "#257E48",
    foliageShadow: "#124528",
    accentKind: "fig",
    heightFactor: 0.97,
  },
  thornlessSidr: {
    family: "broadleaf",
    barkLight: "#8E5B2B",
    barkDark: "#4D2C11",
    foliageLight: "#65C392",
    foliageMid: "#1B8356",
    foliageShadow: "#0C4832",
    accentKind: "gold-fruit",
    heightFactor: 0.99,
  },
  camphorBlossom: {
    family: "broadleaf",
    barkLight: "#CBD5DF",
    barkDark: "#7C8B9B",
    foliageLight: "#A2D4E8",
    foliageMid: "#3E89AA",
    foliageShadow: "#1C4F6B",
    accentKind: "blossom-white",
    heightFactor: 1.01,
  },
  zanjabilBloom: {
    family: "broadleaf",
    barkLight: "#8C5828",
    barkDark: "#4B2B10",
    foliageLight: "#6CC580",
    foliageMid: "#21804B",
    foliageShadow: "#0F4529",
    accentKind: "blossom-coral",
    heightFactor: 0.97,
  },
  tubaCanopy: {
    family: "broadleaf",
    barkLight: "#B67329",
    barkDark: "#60360E",
    foliageLight: "#B8CE79",
    foliageMid: "#2F8B58",
    foliageShadow: "#134B30",
    accentKind: "blossom-gold",
    heightFactor: 1.1,
  },
};

function seededOffset(seed: number, step: number): number {
  const v = Math.sin(seed * 19.37 + step * 7.91) * 43758.5453;
  return v - Math.floor(v);
}

function drawGroundedEarthMound(
  ctx: CanvasRenderingContext2D,
  palette: EnvironmentPalette,
  isSelected: boolean,
  isGrowing: boolean,
  widthScale: number,
) {
  ctx.save();
  // Elongated angled shadow away from light source
  const shadowDir = palette.mode === "sunset" ? 10 : 7;
  ctx.fillStyle = palette.shadowTint;
  ctx.beginPath();
  ctx.ellipse(shadowDir, 5, 44 * widthScale, 10, 0.06, 0, Math.PI * 2);
  ctx.fill();

  const moundGrad = ctx.createRadialGradient(0, 2, 3, 0, 4, 42 * widthScale);
  moundGrad.addColorStop(0, isGrowing ? "#2B4F3C" : "#224232");
  moundGrad.addColorStop(1, "rgba(18, 42, 32, 0)");
  ctx.fillStyle = moundGrad;
  ctx.beginPath();
  ctx.ellipse(0, 3, 42 * widthScale, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isSelected) {
    ctx.strokeStyle = palette.lightRimHex;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 3.5, 46 * widthScale, 12.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLeafSprig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  lightColor: string,
  darkColor: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const grad = ctx.createLinearGradient(0, -length, 0, 0);
  grad.addColorStop(0, lightColor);
  grad.addColorStop(1, darkColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(width, -length * 0.34, width * 0.72, -length * 0.78, 0, -length);
  ctx.bezierCurveTo(-width * 0.72, -length * 0.78, -width, -length * 0.34, 0, 0);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(0, -length * 0.76);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws irregular, organically layered botanical leaf canopy lobes + scalloped leaf edge
 * instead of plain geometric spheres.
 */
function drawIrregularFoliageMass(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  style: SpeciesVisualStyle,
  seed: number,
  sway: number,
) {
  ctx.save();
  ctx.translate(cx + sway * 0.35, cy);

  // Build organic irregular polygon/bezier silhouette (7 undulating lobes)
  const buildContourPath = (scaleX: number, scaleY: number, ox: number, oy: number) => {
    const pts = 10;
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const wobble = 0.82 + seededOffset(seed + i, Math.round(cx + cy)) * 0.32;
      const px = ox + Math.cos(a) * rx * scaleX * wobble;
      const py = oy + Math.sin(a) * ry * scaleY * wobble;
      const na = ((i + 0.5) / pts) * Math.PI * 2;
      const nwobble = 0.94 + seededOffset(seed + i + 17, 3) * 0.24;
      const cpx = ox + Math.cos(na) * rx * scaleX * nwobble;
      const cpy = oy + Math.sin(na) * ry * scaleY * nwobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.quadraticCurveTo(cpx, cpy, px, py);
    }
    ctx.closePath();
  };

  // Under-shadow mass
  buildContourPath(1.04, 0.98, 2.5, 4.5);
  ctx.fillStyle = style.foliageShadow;
  ctx.fill();

  // Mid body lit slightly from upper-left
  buildContourPath(1.0, 1.0, 0, 0);
  const grad = ctx.createRadialGradient(-rx * 0.28, -ry * 0.35, 2, 0, 0, Math.max(rx, ry));
  grad.addColorStop(0, style.foliageLight);
  grad.addColorStop(0.58, style.foliageMid);
  grad.addColorStop(1, style.foliageShadow);
  ctx.fillStyle = grad;
  ctx.fill();

  // Perimeter botanical leaf sprigs breaking up smooth curve
  const sprigCount = 6;
  for (let k = 0; k < sprigCount; k++) {
    const a = -Math.PI * 0.95 + (k / (sprigCount - 1)) * Math.PI * 1.15;
    const lx = Math.cos(a) * (rx * 0.86);
    const ly = Math.sin(a) * (ry * 0.82);
    drawLeafSprig(
      ctx,
      lx,
      ly,
      a + Math.PI * 0.45,
      Math.max(8, ry * 0.44),
      Math.max(3.5, rx * 0.14),
      style.foliageLight,
      style.foliageMid,
    );
  }

  ctx.restore();
}

function drawTaperedBarkTrunk(
  ctx: CanvasRenderingContext2D,
  height: number,
  baseHalfW: number,
  topHalfW: number,
  leanX: number,
  style: SpeciesVisualStyle,
  variationSeed: number,
  branches = true,
) {
  ctx.save();

  // Flared lateral root spurs anchoring cleanly into earth
  ctx.strokeStyle = style.barkDark;
  ctx.lineWidth = Math.max(1.8, baseHalfW * 0.42);
  ctx.lineCap = "round";
  for (const [dir, span] of [[-1, 14], [1, 13], [-0.45, 9], [0.5, 8]] as const) {
    ctx.beginPath();
    ctx.moveTo(dir * baseHalfW * 0.45, -3);
    ctx.quadraticCurveTo(dir * (baseHalfW + 5), 2.5, dir * (baseHalfW + span), 5);
    ctx.stroke();
  }

  // Tapered organic curved bole
  const grad = ctx.createLinearGradient(-baseHalfW, -height, baseHalfW + leanX, 2);
  grad.addColorStop(0, style.barkLight);
  grad.addColorStop(0.55, style.barkLight);
  grad.addColorStop(1, style.barkDark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-baseHalfW, 2.5);
  ctx.quadraticCurveTo(-baseHalfW * 0.5 + leanX * 0.3, -height * 0.52, leanX - topHalfW, -height);
  ctx.lineTo(leanX + topHalfW, -height);
  ctx.quadraticCurveTo(baseHalfW * 0.5 + leanX * 0.3, -height * 0.52, baseHalfW, 2.5);
  ctx.closePath();
  ctx.fill();

  // Subtle vertical bark striations
  ctx.strokeStyle = "rgba(255, 245, 225, 0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-baseHalfW * 0.35, -3);
  ctx.quadraticCurveTo(leanX * 0.25 - 1, -height * 0.45, leanX - topHalfW * 0.3, -height * 0.9);
  ctx.stroke();

  if (branches && height >= 40) {
    const forkRatio = 0.66 + (variationSeed % 0.1);
    ctx.strokeStyle = style.barkDark;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2.2, topHalfW * 1.15);
    ctx.beginPath();
    ctx.moveTo(leanX * 0.65, -height * forkRatio);
    ctx.quadraticCurveTo(leanX - 11, -height * 0.88, leanX - 24, -height - 9);
    ctx.moveTo(leanX * 0.68, -height * (forkRatio - 0.04));
    ctx.quadraticCurveTo(leanX + 12, -height * 0.86, leanX + 23, -height - 7);
    ctx.stroke();

    // Secondary twigs
    ctx.lineWidth = Math.max(1.5, topHalfW * 0.65);
    ctx.beginPath();
    ctx.moveTo(leanX - 13, -height * 0.89);
    ctx.lineTo(leanX - 28, -height + 3);
    ctx.moveTo(leanX + 14, -height * 0.87);
    ctx.lineTo(leanX + 27, -height + 5);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSubtleBlossomOrFruit(
  ctx: CanvasRenderingContext2D,
  style: SpeciesVisualStyle,
  points: Array<[number, number]>,
  stageScale: number,
  sway: number,
) {
  if (style.accentKind === "none" || stageScale <= 0) return;

  for (let i = 0; i < points.length; i++) {
    const [bx, by] = points[i]!;
    const x = bx + sway * 0.4;
    const y = by;

    if (
      style.accentKind === "blossom-gold" ||
      style.accentKind === "blossom-white" ||
      style.accentKind === "blossom-coral" ||
      style.accentKind === "blossom-sky"
    ) {
      const petal =
        style.accentKind === "blossom-white"
          ? "#F1F5F9"
          : style.accentKind === "blossom-coral"
            ? "#E87A82"
            : style.accentKind === "blossom-sky"
              ? "#93C5FD"
              : "#F5D06B";
      const r = 4.2 * stageScale;
      ctx.fillStyle = petal;
      for (let p = 0; p < 5; p++) {
        const a = (p * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#FEF3C7";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (style.accentKind === "pomegranate" || style.accentKind === "gold-fruit") {
      const color = style.accentKind === "pomegranate" ? "#D6455A" : "#D99B32";
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 4.4 * stageScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.beginPath();
      ctx.arc(x - 1, y - 1.2, 1.3 * stageScale, 0, Math.PI * 2);
      ctx.fill();
    } else if (style.accentKind === "fig" || style.accentKind === "grape") {
      const color = style.accentKind === "fig" ? "#7C3AED" : "#9F6BE8";
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, 3.4 * stageScale, 4.4 * stageScale, 0, 0, Math.PI * 2);
      ctx.fill();
      if (style.accentKind === "grape") {
        ctx.beginPath();
        ctx.ellipse(x + 2.5, y + 4.2, 3.0 * stageScale, 3.8 * stageScale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style.accentKind === "olive") {
      ctx.fillStyle = "#D1B03F";
      ctx.beginPath();
      ctx.ellipse(x, y, 2.7 * stageScale, 3.8 * stageScale, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (style.accentKind === "gem") {
      ctx.fillStyle = "#E8C367";
      ctx.beginPath();
      ctx.arc(x, y, 3.4 * stageScale, 0, Math.PI * 2);
      ctx.fill();
    } else if (style.accentKind === "dew") {
      ctx.fillStyle = "rgba(167, 243, 208, 0.65)";
      ctx.beginPath();
      ctx.arc(x, y, 2.3 * stageScale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Paints organic Palm family progression across Stages 1..10. */
function paintPalmSpecies(
  ctx: CanvasRenderingContext2D,
  stage: number,
  style: SpeciesVisualStyle,
  paintCtx: TreePaintContext,
) {
  const { swayOffset } = paintCtx;
  if (stage === 1) {
    // Spear palm sprout shoot
    drawLeafSprig(ctx, 0, 0, -0.25 + swayOffset * 0.01, 32, 7.5, style.foliageLight, style.foliageShadow);
    drawLeafSprig(ctx, 0, -2, 0.35 + swayOffset * 0.01, 26, 6.5, style.foliageMid, style.foliageShadow);
    return;
  }
  if (stage <= 3) {
    // Juvenile fan palm shoots rising from basal collar
    const frondCount = stage === 2 ? 3 : 4;
    const angles = [-1.95, -1.52, -1.15, -0.78].slice(0, frondCount);
    for (const a of angles) {
      const len = 30 + stage * 5;
      const ex = Math.cos(a) * len + swayOffset * 0.4;
      const ey = -10 + Math.sin(a) * len;
      ctx.strokeStyle = style.foliageMid;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(ex * 0.5, ey - 8, ex, ey);
      ctx.stroke();
      drawLeafSprig(ctx, ex * 0.72, ey * 0.72, a + 1.5, 16, 4.5, style.foliageLight, style.foliageShadow);
    }
    return;
  }

  // Stage 4..10 rising ringed palm trunk + arched pinnate fronds
  const trunkH = 38 + (stage - 3) * 10.5;
  const leanX = 3 + (stage - 3) * 0.8 + swayOffset * 0.8;
  drawTaperedBarkTrunk(ctx, trunkH, 6.5, 2.8, leanX, style, paintCtx.variationSeed, false);

  // Ringed palm leaf-scar textures
  ctx.strokeStyle = "rgba(44, 24, 9, 0.32)";
  ctx.lineWidth = 1.1;
  const rings = Math.floor(trunkH / 12);
  for (let r = 1; r <= rings; r++) {
    const t = r / (rings + 1);
    const ry = -t * trunkH;
    const rx = leanX * t;
    ctx.beginPath();
    ctx.moveTo(rx - 4, ry);
    ctx.lineTo(rx + 4, ry - 0.8);
    ctx.stroke();
  }

  const frondCount = stage <= 5 ? 5 : stage <= 7 ? 6 : 8;
  const baseAngles = [-2.6, -2.18, -1.76, -1.34, -0.92, -0.5, -0.1, 0.32];
  const frondLen = 34 + (stage - 3) * 4.2;

  for (let i = 0; i < frondCount; i++) {
    const a = baseAngles[i % baseAngles.length]! + swayOffset * 0.015;
    const endX = leanX + Math.cos(a) * frondLen;
    const endY = -trunkH + Math.sin(a) * frondLen + 15;
    const ctrlX = leanX + Math.cos(a) * (frondLen * 0.52);
    const ctrlY = -trunkH + Math.sin(a) * (frondLen * 0.52) - 10;

    ctx.strokeStyle = style.foliageLight;
    ctx.lineWidth = 2.3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leanX, -trunkH);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();

    ctx.strokeStyle = style.foliageShadow;
    ctx.lineWidth = 1.45;
    const leaflets = stage >= 7 ? 8 : 5;
    for (let s = 2; s <= leaflets; s++) {
      const t = s / (leaflets + 1);
      const omt = 1 - t;
      const px = omt * omt * leanX + 2 * omt * t * ctrlX + t * t * endX;
      const py = omt * omt * -trunkH + 2 * omt * t * ctrlY + t * t * endY;
      const droop = (6 + (1 - Math.abs(t - 0.5)) * 7) * (stage >= 7 ? 1 : 0.78);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a + 0.9) * droop, py + droop * 0.9);
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a - 0.85) * (droop * 0.7), py + droop * 0.62);
      ctx.stroke();
    }
  }

  if (stage >= 8) {
    drawSubtleBlossomOrFruit(
      ctx,
      style,
      [
        [leanX - 7, -trunkH + 10],
        [leanX + 7, -trunkH + 10],
      ],
      stage === 10 ? 1 : 0.78,
      swayOffset,
    );
  }
}

/** Paints natural branch-tiered Conifer/Cypress (`afnanBoughs`) across Stages 1..10 without geometric triangles. */
function paintConiferSpecies(
  ctx: CanvasRenderingContext2D,
  stage: number,
  style: SpeciesVisualStyle,
  paintCtx: TreePaintContext,
) {
  const { swayOffset, variationSeed } = paintCtx;
  if (stage <= 3) {
    // Needle sapling shoots (paired conifer stems from Stage 2+)
    const stems = stage === 1 ? [0] : [-7, 7];
    for (const dx of stems) {
      const h = 24 + stage * 11;
      ctx.strokeStyle = style.barkLight;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(dx, 0);
      ctx.lineTo(dx + swayOffset * 0.25, -h);
      ctx.stroke();

      for (let b = 0; b < stage + 2; b++) {
        const y = -10 - b * ((h - 10) / (stage + 2));
        drawIrregularFoliageMass(ctx, dx - 6, y, 8, 5, style, variationSeed + b, swayOffset * 0.3);
        drawIrregularFoliageMass(ctx, dx + 6, y, 8, 5, style, variationSeed + b + 5, swayOffset * 0.3);
      }
    }
    return;
  }

  // Twin cypress stems anchored with layered organic needle clusters (Stages 4..10)
  const height = 56 + (stage - 3) * 8.5;
  const tiers = Math.min(6, Math.floor((stage + 2) / 2));
  for (const dx of [-13, 13]) {
    const lean = (dx < 0 ? -1.5 : 1.5) + swayOffset * 0.35;
    drawTaperedBarkTrunk(ctx, height * 0.85, 5.2, 2.0, lean, style, variationSeed, false);
    ctx.save();
    ctx.translate(dx, 0);
    for (let t = 0; t < tiers; t++) {
      const frac = t / tiers;
      const y = -28 - frac * (height - 24);
      const rx = (21 - frac * 11) * (stage >= 8 ? 1.05 : 0.88);
      const ry = 10 + (1 - frac) * 4;
      drawIrregularFoliageMass(ctx, lean * frac, y, rx, ry, style, variationSeed + t * 3 + dx, swayOffset * (frac + 0.2));
    }
    ctx.restore();
  }
}

/** Paints Broadleaf / Willow / Acacia / Vine / Shrub species organically across Stages 1..10. */
function paintOrganicWoodySpecies(
  ctx: CanvasRenderingContext2D,
  stage: number,
  style: SpeciesVisualStyle,
  paintCtx: TreePaintContext,
) {
  const { swayOffset, variationSeed } = paintCtx;
  const hFactor = style.heightFactor * (0.92 + variationSeed * 0.16);

  if (stage === 1) {
    ctx.strokeStyle = style.foliageMid;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-2, -16, swayOffset * 0.25, -34);
    ctx.stroke();
    drawLeafSprig(ctx, 0, -28, -0.75, 22, 8.5, style.foliageLight, style.foliageShadow);
    drawLeafSprig(ctx, 0, -30, 0.72, 20, 8, style.foliageMid, style.foliageShadow);
    return;
  }

  if (stage <= 3) {
    const stemH = stage === 2 ? 48 : 62;
    ctx.strokeStyle = style.barkLight;
    ctx.lineWidth = stage === 2 ? 3.8 : 4.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(3, -stemH * 0.5, swayOffset * 0.4, -stemH);
    ctx.stroke();

    if (style.family === "vine") {
      // Early wooden trellis stake beside young climbing vine
      ctx.strokeStyle = style.barkDark;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-10, 2);
      ctx.lineTo(-10, -56);
      ctx.stroke();
    }

    const leaves = stage === 2 ? 4 : 6;
    for (let l = 0; l < leaves; l++) {
      const side = l % 2 === 0 ? -1 : 1;
      const ly = -22 - (l * (stemH - 22)) / leaves;
      drawLeafSprig(ctx, side * 2, ly, side * (0.65 + (l % 3) * 0.2), 24, 9.5, style.foliageLight, style.foliageShadow);
    }
    return;
  }

  // Vine Pergola Family (Stages 4..10)
  if (style.family === "vine") {
    const postH = (56 + (stage - 4) * 3.5) * hFactor;
    ctx.strokeStyle = style.barkDark;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-23, 2);
    ctx.lineTo(-23, -postH);
    ctx.quadraticCurveTo(0, -postH - 28, 23, -postH);
    ctx.lineTo(23, 2);
    ctx.stroke();

    drawIrregularFoliageMass(ctx, -15, -postH - 8, 17, 13, style, variationSeed + 1, swayOffset * 0.4);
    drawIrregularFoliageMass(ctx, 15, -postH - 8, 17, 13, style, variationSeed + 2, swayOffset * 0.4);
    drawIrregularFoliageMass(ctx, 0, -postH - 20, 20, 15, style, variationSeed + 3, swayOffset * 0.5);

    if (stage >= 8) {
      drawSubtleBlossomOrFruit(ctx, style, [[-14, -postH + 8], [0, -postH + 3], [14, -postH + 8]], stage === 10 ? 1 : 0.78, swayOffset);
    }
    return;
  }

  // Shrub Family (rayhanBasil, Stages 4..10)
  if (style.family === "shrub") {
    const trunkH = 34 * hFactor;
    drawTaperedBarkTrunk(ctx, trunkH, 5.5, 2.5, (variationSeed - 0.5) * 3, style, variationSeed, true);
    const scale = 0.66 + (stage - 4) * 0.065;
    drawIrregularFoliageMass(ctx, -16 * scale, -44 * scale, 18 * scale, 15 * scale, style, variationSeed + 1, swayOffset * 0.3);
    drawIrregularFoliageMass(ctx, 16 * scale, -44 * scale, 18 * scale, 15 * scale, style, variationSeed + 2, swayOffset * 0.3);
    drawIrregularFoliageMass(ctx, 0, -64 * scale, 21 * scale, 19 * scale, style, variationSeed + 3, swayOffset * 0.45);
    if (stage >= 8) {
      drawSubtleBlossomOrFruit(ctx, style, [[-14, -50], [14, -50], [0, -76]], stage === 10 ? 1 : 0.75, swayOffset);
    }
    return;
  }

  // Acacia / Willow / Broadleaf (Stages 4..10 grow continuously in height & canopy depth)
  const maturity = (stage - 3) / 7; // 0.14 at 4 -> 1.0 at 10
  const trunkH = (44 + maturity * 38) * hFactor;
  const lean = (variationSeed - 0.5) * 6 + swayOffset * 0.2;
  drawTaperedBarkTrunk(ctx, trunkH, 6 + maturity * 2.5, 2.4 + maturity * 1.1, lean, style, variationSeed, true);

  const canopyScale = 0.58 + maturity * 0.46;
  const isAcacia = style.family === "acacia";
  const lobes: Array<[number, number, number, number]> = isAcacia
    ? [
        [lean - 28 * canopyScale, -trunkH - 2, 20 * canopyScale, 12 * canopyScale],
        [lean + 28 * canopyScale, -trunkH - 2, 20 * canopyScale, 12 * canopyScale],
        [lean - 12 * canopyScale, -trunkH - 16 * canopyScale, 21 * canopyScale, 13 * canopyScale],
        [lean + 12 * canopyScale, -trunkH - 16 * canopyScale, 21 * canopyScale, 13 * canopyScale],
        [lean, -trunkH - 24 * canopyScale, 23 * canopyScale, 14 * canopyScale],
      ]
    : [
        [lean - 24 * canopyScale, -trunkH - 3, 21 * canopyScale, 17 * canopyScale],
        [lean + 24 * canopyScale, -trunkH - 1, 21 * canopyScale, 17 * canopyScale],
        [lean - 13 * canopyScale, -trunkH - 22 * canopyScale, 20 * canopyScale, 18 * canopyScale],
        [lean + 14 * canopyScale, -trunkH - 21 * canopyScale, 20 * canopyScale, 18 * canopyScale],
        [lean, -trunkH - 34 * canopyScale, 24 * canopyScale, 21 * canopyScale],
      ];

  for (let i = 0; i < lobes.length; i++) {
    const [lx, ly, lrx, lry] = lobes[i]!;
    drawIrregularFoliageMass(ctx, lx, ly, lrx, lry, style, variationSeed + i * 2.3, swayOffset * (0.4 + i * 0.08));
  }

  // Weeping Willow delicate trailing leaf strands from Stage 5+
  if (style.family === "willow" && stage >= 5) {
    ctx.strokeStyle = style.foliageLight;
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    for (const dx of [-25, -13, 13, 25]) {
      const startY = -trunkH + 2;
      const tipY = startY + 26 + maturity * 20;
      ctx.beginPath();
      ctx.moveTo(lean + dx * canopyScale, startY);
      ctx.quadraticCurveTo(
        lean + dx * canopyScale * 1.12 + swayOffset * 0.7,
        (startY + tipY) * 0.5,
        lean + dx * canopyScale * 1.08 + swayOffset * 1.1,
        tipY,
      );
      ctx.stroke();
    }
  }

  // Subtle species-authentic blossoms or fruit emerging at Stages 8..10
  if (stage >= 8) {
    const pts: Array<[number, number]> = [
      [lean - 22 * canopyScale, -trunkH - 8],
      [lean + 19 * canopyScale, -trunkH - 10],
      [lean - 8 * canopyScale, -trunkH - 28 * canopyScale],
      [lean + 11 * canopyScale, -trunkH - 24 * canopyScale],
    ];
    drawSubtleBlossomOrFruit(ctx, style, pts, stage === 10 ? 1 : 0.75, swayOffset);
  }
}

/**
 * Renders ANY species consistently across all 11 growth stages (0..10),
 * preserving species botanical identity from Stage 0 seed to Stage 10 Jannah Tree.
 */
export function paintSpeciesAtStage(
  ctx: CanvasRenderingContext2D,
  speciesId: OasisSpeciesId,
  stage: number,
  paintCtx: TreePaintContext,
) {
  const style = SPECIES_STYLES[speciesId] ?? SPECIES_STYLES.ajwaPalm;
  const clampedStage = Math.max(0, Math.min(10, Math.floor(stage)));

  if (clampedStage === 0) {
    // Stage 0: Dormant seed nestled gently in rich earth (zero artificial aura blur)
    const grad = ctx.createLinearGradient(-8, -18, 8, 0);
    grad.addColorStop(0, "#E7C578");
    grad.addColorStop(1, "#8D5A1C");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.bezierCurveTo(9, -15, 10, -2, 0, -1);
    ctx.bezierCurveTo(-10, -2, -9, -15, 0, -21);
    ctx.fill();
    return;
  }

  if (style.family === "palm") {
    paintPalmSpecies(ctx, clampedStage, style, paintCtx);
  } else if (style.family === "conifer") {
    paintConiferSpecies(ctx, clampedStage, style, paintCtx);
  } else {
    paintOrganicWoodySpecies(ctx, clampedStage, style, paintCtx);
  }
}

/** Paints a positioned landscape tree (preserving species identity & natural variation). */
export const TREE_MAX_UNSCALED_CROWN_HEIGHT = 212;
export const TREE_MAX_UNSCALED_CROWN_HALF_WIDTH = 118;

/**
 * Computes a responsive botanical scale so roots, trunk, and mature Stage 10 crowns
 * never clip against top sky margins, fullscreen overlays, or narrow mobile viewport widths
 * across all 15 species and 11 growth stages.
 */
export function computeSafeTreeScale(
  requestedScale: number,
  groundY: number,
  canvasHeight: number,
  canvasWidth: number,
  options: {
    topMarginPx?: number;
    sideMarginPx?: number;
    bottomRootMarginPx?: number;
  } = {},
): number {
  const topMargin = options.topMarginPx ?? 14;
  const sideMargin = options.sideMarginPx ?? 18;
  const bottomRootMargin = options.bottomRootMarginPx ?? 16;

  const usableSkyHeight = Math.max(48, groundY - topMargin);
  const usableRootDepth = Math.max(12, canvasHeight - groundY - bottomRootMargin);
  const maxByHeight = usableSkyHeight / TREE_MAX_UNSCALED_CROWN_HEIGHT;
  const maxByRoot = usableRootDepth / 18;
  const usableHalfWidth = Math.max(60, canvasWidth * 0.5 - sideMargin);
  const maxByWidth = usableHalfWidth / TREE_MAX_UNSCALED_CROWN_HALF_WIDTH;

  return Math.max(0.38, Math.min(requestedScale, maxByHeight, maxByRoot, maxByWidth));
}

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

  drawGroundedEarthMound(ctx, paintCtx.environment, paintCtx.isSelected, status === "growing", scale);

  const growthEase =
    paintCtx.growthPulse > 0
      ? 1 + Math.sin(paintCtx.growthPulse * Math.PI) * 0.075
      : 1;
  ctx.scale(scale * growthEase, scale * growthEase);

  paintSpeciesAtStage(ctx, speciesId, status === "rooted" ? 10 : stage, paintCtx);

  if (paintCtx.growthPulse > 0.02) {
    const p = paintCtx.growthPulse;
    const alpha = Math.max(0, (1 - p) * 0.45);
    ctx.strokeStyle = `rgba(253, 230, 138, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -p * 72, 32 + p * 18, 10 + p * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function paintWaterDropletSplash(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  groundY: number,
  canvasHeight: number,
  splashProgress: number,
  sourceScreen?: { x: number; y: number } | null,
) {
  if (splashProgress <= 0.001 || splashProgress >= 0.999) return;
  ctx.save();
  if (splashProgress < 0.58) {
    const fallT = splashProgress / 0.58;
    let dropX = screenX;
    let dropY: number;

    if (sourceScreen) {
      // Smooth Bezier arc from the bottom-right Dhikr dock to the tree roots
      const p0x = sourceScreen.x;
      const p0y = sourceScreen.y;
      const p2x = screenX;
      const p2y = groundY - 4;
      const ctrlX = (p0x + p2x) * 0.5;
      const ctrlY = Math.max(22, Math.min(p0y, p2y) - 96);
      const u = 1 - fallT;
      dropX = u * u * p0x + 2 * u * fallT * ctrlX + fallT * fallT * p2x;
      dropY = u * u * p0y + 2 * u * fallT * ctrlY + fallT * fallT * p2y;
    } else {
      const eased = fallT * fallT * fallT;
      const startY = canvasHeight * 0.14;
      const endY = groundY - 38;
      dropY = startY + (endY - startY) * eased;
    }

    // Soft luminous glow around flying droplet so it stays crisp in Daylight & Moonlight
    const halo = ctx.createRadialGradient(dropX, dropY - 2, 1, dropX, dropY - 2, 18);
    halo.addColorStop(0, "rgba(186, 230, 253, 0.55)");
    halo.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(dropX, dropY - 2, 18, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(dropX, dropY - 16, dropX, dropY + 8);
    grad.addColorStop(0, "#E0F2FE");
    grad.addColorStop(0.55, "#38BDF8");
    grad.addColorStop(1, "#0284C7");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(dropX, dropY - 16);
    ctx.quadraticCurveTo(dropX + 10.5, dropY - 1, dropX, dropY + 8);
    ctx.quadraticCurveTo(dropX - 10.5, dropY - 1, dropX, dropY - 16);
    ctx.fill();

    // Subtle specular gleam
    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    ctx.beginPath();
    ctx.ellipse(dropX - 2.5, dropY - 3, 2.2, 4.2, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const rippleT = (splashProgress - 0.58) / 0.42;
    const alpha = Math.max(0, (1 - rippleT) * 0.85);
    ctx.strokeStyle = `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      screenX,
      groundY + 3,
      24 + rippleT * 54,
      7 + rippleT * 14,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();

    if (rippleT > 0.15) {
      const innerT = (rippleT - 0.15) / 0.85;
      const innerAlpha = Math.max(0, (1 - innerT) * 0.55);
      ctx.strokeStyle = `rgba(224, 242, 254, ${innerAlpha.toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(
        screenX,
        groundY + 3,
        12 + innerT * 34,
        3.5 + innerT * 9,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}
