import { getSpeciesById } from "@/lib/oasis/catalog";
import { drawAnimatedRiver } from "@/lib/oasis/river-painter";
import {
  createBackdropCache,
  drawCachedStaticSky,
  drawParallaxTerrain,
  ENVIRONMENT_PALETTES,
  sampleMeadowGroundY,
} from "@/lib/oasis/terrain";
import { paintPositionedForestTree } from "@/lib/oasis/tree-painter";
import type { OasisSpeciesId } from "@/lib/oasis/types";

export interface MilestonePosterInput {
  totalTrees: number;
  todayDrops: number;
  todaySpeciesId: OasisSpeciesId;
  todaySeed: number;
  todayCompleted: boolean;
  treeStreakDays: number;
  masteredAyahs: number;
  activeSurahTitle: string;
  circleJuzCompleted: number;
}

export async function renderMilestonePosterPng(
  input: MilestonePosterInput,
): Promise<Blob | null> {
  if (typeof document === "undefined") {
    return null;
  }

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  const palette = ENVIRONMENT_PALETTES.moonlight;
  const species = getSpeciesById(input.todaySpeciesId);
  const clampedStage = Math.max(0, Math.min(10, Math.floor(input.todayDrops)));

  // Midnight Sanctuary outer canvas backdrop
  ctx.fillStyle = "#10121C";
  ctx.fillRect(0, 0, width, height);

  // Framed sanctuary backdrop panel
  ctx.fillStyle = "#181B28";
  ctx.beginPath();
  ctx.roundRect(44, 44, width - 88, height - 88, 28);
  ctx.fill();
  ctx.strokeStyle = "rgba(167, 181, 245, 0.24)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header eyebrow & Arabic title
  ctx.textAlign = "center";
  ctx.fillStyle = "#A7B5F5";
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("SAFH · JANNAH OASIS CONSISTENCY MILESTONE", width / 2, 118);

  ctx.fillStyle = "#E5E7F0";
  ctx.font = "700 62px serif";
  ctx.fillText("صَفْح · ذِكْرٌ وَحِفْظٌ", width / 2, 198);

  // Botanical Canvas Window (live artwork, zero generic circle blobs)
  const artX = 96;
  const artY = 242;
  const artW = width - 192;
  const artH = 420;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(artX, artY, artW, artH, 24);
  ctx.clip();
  ctx.translate(artX, artY);

  const cache = createBackdropCache();
  drawCachedStaticSky(ctx, artW, artH, 1, palette, cache);
  drawParallaxTerrain(ctx, artW, artH, 0, palette);
  drawAnimatedRiver(ctx, artW, artH, 0, 0.2, palette, []);

  const worldCenterX = artW / 2;
  const groundY = sampleMeadowGroundY(worldCenterX, artH, 0.72);
  paintPositionedForestTree(
    ctx,
    worldCenterX,
    groundY,
    1.18,
    input.todayCompleted ? "rooted" : "growing",
    clampedStage,
    species.id,
    {
      environment: palette,
      riverPhase: 0.2,
      swayOffset: 0,
      isSelected: false,
      growthPulse: 0,
      variationSeed: input.todaySeed,
    },
  );
  ctx.restore();

  ctx.strokeStyle = "rgba(167, 181, 245, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(artX, artY, artW, artH, 24);
  ctx.stroke();

  // Headline & Today's Species caption
  ctx.fillStyle = "#E5E7F0";
  ctx.font = "700 64px Georgia, serif";
  const countLabel =
    input.totalTrees === 1 ? "1 Tree Grown" : `${input.totalTrees} Trees Grown`;
  ctx.fillText(countLabel, width / 2, 742);

  ctx.fillStyle = "#A3A9BC";
  ctx.font = "500 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `Today: ${species.nameEn} · ${input.todayDrops}/10 drops · Active Surah: ${input.activeSurahTitle}`,
    width / 2,
    798,
  );

  // 3 Honest Stats Tiles (real verified user metrics only)
  const stats = [
    { label: "TREE STREAK", value: `${input.treeStreakDays}d` },
    { label: "AYAHS MASTERED", value: `${input.masteredAyahs}` },
    { label: "CIRCLE KHATAM", value: `${input.circleJuzCompleted}/30` },
  ];
  const cardWidth = 276;
  const cardGap = 28;
  const startX = (width - (cardWidth * 3 + cardGap * 2)) / 2;

  stats.forEach((stat, idx) => {
    const x = startX + idx * (cardWidth + cardGap);
    const y = 858;
    ctx.fillStyle = "#222636";
    ctx.strokeStyle = "rgba(229, 231, 240, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, cardWidth, 164, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#A7B5F5";
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(stat.label, x + cardWidth / 2, y + 58);

    ctx.fillStyle = "#E5E7F0";
    ctx.font = "700 44px system-ui, -apple-system, sans-serif";
    ctx.fillText(stat.value, x + cardWidth / 2, y + 118);
  });

  // Authentic Quran Verse Attribution (no claim of guaranteed reward)
  ctx.fillStyle = "rgba(229, 231, 240, 0.86)";
  ctx.font = "500 23px Georgia, serif";
  ctx.fillText(
    "“And We have certainly made the Qur'an easy to remember...” — Surah Al-Qamar (54:17)",
    width / 2,
    1098,
  );

  // Official Safh Brand Mark + Footer
  try {
    const logoImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Logo load skipped"));
      img.src = "/safh-logo.png";
    });
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(width / 2 - 34, 1144, 68, 68, 16);
    ctx.clip();
    ctx.drawImage(logoImg, width / 2 - 34, 1144, 68, 68);
    ctx.restore();
  } catch {
    // Non-blocking fallback
  }

  ctx.fillStyle = "#E5E7F0";
  ctx.font = "600 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("Safh · Hifz Studio", width / 2, 1246);

  ctx.fillStyle = "#A3A9BC";
  ctx.font = "500 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("Powered by Quran Foundation APIs · One Day, One Tree", width / 2, 1280);

  return await new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}
