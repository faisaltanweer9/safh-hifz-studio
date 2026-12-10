export interface MilestonePosterInput {
  treesPlanted: number;
  currentDrops: number;
  dropsPerTree: number;
  masteredAyahs: number;
  streakDays: number;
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

  // Solid realistic Graphite Sanctuary background (no gradients)
  ctx.fillStyle = "#131518";
  ctx.fillRect(0, 0, width, height);

  // Subtle solid inner sanctuary card backing
  ctx.fillStyle = "#181b20";
  ctx.beginPath();
  ctx.roundRect(48, 48, width - 96, height - 96, 28);
  ctx.fill();

  // Subtle geometric lattice
  ctx.strokeStyle = "rgba(230, 172, 62, 0.09)";
  ctx.lineWidth = 2;
  for (let x = -60; x < width + 120; x += 140) {
    for (let y = -60; y < height + 120; y += 140) {
      ctx.beginPath();
      ctx.moveTo(x, y - 48);
      ctx.lineTo(x + 48, y);
      ctx.lineTo(x, y + 48);
      ctx.lineTo(x - 48, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Outer gilded frame
  ctx.strokeStyle = "rgba(230, 172, 62, 0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Top eyebrow
  ctx.fillStyle = "#e6ac3e";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("RAMADAN HIFZ & CONSISTENCY MILESTONE", width / 2, 138);

  // Arabic calligraphy centerpiece
  ctx.fillStyle = "#f7efe0";
  ctx.font = "700 72px serif";
  ctx.fillText("صَفْح · اِقْرَأْ وَاحْفَظْ", width / 2, 232);

  // Stylized geometric Sanctuary Tree emblem
  ctx.save();
  ctx.translate(width / 2, 470);
  ctx.fillStyle = "rgba(20, 184, 130, 0.16)";
  ctx.beginPath();
  ctx.arc(0, 0, 165, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(230, 172, 62, 0.5)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Trunk & canopy shapes
  ctx.fillStyle = "#b7793c";
  ctx.fillRect(-14, 10, 28, 105);

  const canopyCircles = [
    { x: 0, y: -55, r: 74, color: "#159a6e" },
    { x: -58, y: -15, r: 54, color: "#117a56" },
    { x: 58, y: -15, r: 54, color: "#117a56" },
    { x: 0, y: -95, r: 48, color: "#1fd094" },
  ];
  for (const c of canopyCircles) {
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blossom sparks
  ctx.fillStyle = "#f2c15a";
  for (const [fx, fy] of [[-46, -24], [42, -32], [-14, -84], [24, -64], [0, -14]]) {
    ctx.beginPath();
    ctx.arc(fx, fy, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Headline milestone
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 76px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `${input.treesPlanted} ${input.treesPlanted === 1 ? "Tree" : "Trees"} Grown`,
    width / 2,
    728,
  );

  ctx.fillStyle = "#9de7cb";
  ctx.font = "600 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `Active Surah: ${input.activeSurahTitle} · ${input.currentDrops}/${input.dropsPerTree} drops to next stage`,
    width / 2,
    785,
  );

  // 3 Stat Tiles
  const stats = [
    { label: "AYAHS MASTERED", value: `${input.masteredAyahs}` },
    { label: "CONSISTENCY", value: `${input.streakDays}d Streak` },
    { label: "CIRCLE KHATAM", value: `${input.circleJuzCompleted}/30 Juz` },
  ];
  const cardWidth = 280;
  const cardGap = 32;
  const startX = (width - (cardWidth * 3 + cardGap * 2)) / 2;

  stats.forEach((stat, idx) => {
    const x = startX + idx * (cardWidth + cardGap);
    const y = 860;
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.strokeStyle = "rgba(230, 172, 62, 0.32)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardWidth, 185, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e6ac3e";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(stat.label, x + cardWidth / 2, y + 66);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 46px system-ui, -apple-system, sans-serif";
    ctx.fillText(stat.value, x + cardWidth / 2, y + 132);
  });

  // Verified Quran inspiration with source attribution
  ctx.fillStyle = "rgba(247, 239, 224, 0.86)";
  ctx.font = "500 24px Georgia, serif";
  ctx.fillText(
    "“And We have certainly made the Qur'an easy to remember...” — Surah Al-Qamar (54:17)",
    width / 2,
    1124,
  );

  // Official Safh + Quran Foundation Footer (with brand emblem)
  try {
    const logoImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Logo load skipped"));
      img.src = "/safh-logo.png";
    });
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(width / 2 - 36, 1170, 72, 72, 18);
    ctx.clip();
    ctx.drawImage(logoImg, width / 2 - 36, 1170, 72, 72);
    ctx.restore();
  } catch {
    // Non-blocking fallback
  }

  ctx.fillStyle = "#e5b55c";
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.fillText("Safh · Hifz Studio", width / 2, 1272);

  ctx.fillStyle = "rgba(244, 244, 246, 0.65)";
  ctx.font = "500 21px system-ui, -apple-system, sans-serif";
  ctx.fillText("Powered by Quran Foundation APIs · Ramadan Buildathon 2026", width / 2, 1304);

  return await new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}
