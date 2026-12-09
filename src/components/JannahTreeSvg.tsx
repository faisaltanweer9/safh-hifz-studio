"use client";

import React from "react";

interface JannahTreeSvgProps {
  stageIndex: number; // 0..3
  currentDrops: number;
  dropsPerTree: number;
  treesPlanted: number;
}

export default function JannahTreeSvg({
  stageIndex,
  currentDrops,
  dropsPerTree,
  treesPlanted,
}: JannahTreeSvgProps) {
  const leafOpacity = 0.45 + Math.min(1, currentDrops / dropsPerTree) * 0.55;
  const canopyScale = 0.72 + stageIndex * 0.1 + (currentDrops / dropsPerTree) * 0.08;

  return (
    <svg
      viewBox="0 0 360 320"
      width="100%"
      height="280"
      aria-label={`Jannah Oasis tree stage ${stageIndex + 1}, ${treesPlanted} trees planted`}
      style={{ maxWidth: 360, display: "block", margin: "0 auto" }}
    >
      <defs>
        <radialGradient id="oasisAura" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor="#14b882" stopOpacity="0.34" />
          <stop offset="65%" stopColor="#e6ac3e" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="trunkGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#b97b42" />
          <stop offset="100%" stopColor="#774720" />
        </linearGradient>
        <linearGradient id="emeraldLeaf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#26e0a1" />
          <stop offset="100%" stopColor="#0f7c58" />
        </linearGradient>
        <linearGradient id="deepLeaf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#16a373" />
          <stop offset="100%" stopColor="#0b5c41" />
        </linearGradient>
      </defs>

      {/* Halo background */}
      <circle cx="180" cy="145" r="132" fill="url(#oasisAura)" />
      <circle
        cx="180"
        cy="145"
        r="122"
        fill="none"
        stroke="#e6ac3e"
        strokeOpacity="0.22"
        strokeDasharray="6 6"
      />

      {/* Horizon soil & spring stream */}
      <ellipse cx="180" cy="276" rx="124" ry="18" fill="#103628" />
      <ellipse cx="180" cy="274" rx="92" ry="11" fill="#154d38" />
      <path
        d="M95 278 Q145 266 180 278 Q215 290 268 274"
        fill="none"
        stroke="#2dd4bf"
        strokeWidth="3.5"
        strokeOpacity="0.55"
        strokeLinecap="round"
      />

      {/* Trunk & roots */}
      <path
        d="M170 272 C172 242 174 205 174 170 L188 170 C188 205 191 242 195 272 Z"
        fill="url(#trunkGrad)"
      />
      {stageIndex >= 1 && (
        <>
          <path d="M175 205 L145 175" stroke="#8b5527" strokeWidth="7" strokeLinecap="round" />
          <path d="M186 196 L216 170" stroke="#8b5527" strokeWidth="7" strokeLinecap="round" />
        </>
      )}

      {/* Living Canopy scaling smoothly by current drops */}
      <g
        transform={`translate(180, 152) scale(${canopyScale}) translate(-180, -152)`}
        style={{ transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)" }}
      >
        {stageIndex === 0 ? (
          <>
            <path
              d="M180 185 C154 170 144 146 156 130 C172 135 182 158 180 185 Z"
              fill="url(#emeraldLeaf)"
              opacity={leafOpacity}
            />
            <path
              d="M180 185 C206 170 216 146 204 130 C188 135 178 158 180 185 Z"
              fill="url(#deepLeaf)"
              opacity={leafOpacity}
            />
          </>
        ) : (
          <>
            <circle cx="136" cy="142" r="42" fill="url(#deepLeaf)" opacity={leafOpacity} />
            <circle cx="224" cy="142" r="42" fill="url(#deepLeaf)" opacity={leafOpacity} />
            <circle cx="180" cy="112" r="56" fill="url(#emeraldLeaf)" opacity={leafOpacity} />
            {stageIndex >= 2 && (
              <>
                <circle cx="152" cy="96" r="34" fill="url(#emeraldLeaf)" opacity={leafOpacity} />
                <circle cx="208" cy="96" r="34" fill="url(#emeraldLeaf)" opacity={leafOpacity} />
              </>
            )}
            {stageIndex >= 3 && (
              <circle cx="180" cy="70" r="32" fill="#2ee8aa" opacity={0.92} />
            )}
          </>
        )}

        {/* Golden fruits / blossoms reflecting completed drops */}
        {Array.from({ length: Math.min(currentDrops, dropsPerTree) }).map((_, i) => {
          const coords = [
            [152, 132],
            [208, 128],
            [180, 96],
            [134, 148],
            [226, 146],
            [164, 114],
            [196, 112],
            [180, 68],
            [144, 102],
            [216, 102],
          ];
          const [cx, cy] = coords[i % coords.length];
          return (
            <g key={i}>
              <circle cx={cx} cy={cy} r="5.5" fill="#f7c962" />
              <circle cx={cx} cy={cy} r="9" fill="#f7c962" fillOpacity="0.24" />
            </g>
          );
        })}
      </g>

      {/* Ambient floating light sparks */}
      <circle cx="96" cy="92" r="2.5" fill="#e6ac3e" fillOpacity="0.8" />
      <circle cx="272" cy="84" r="3" fill="#26e0a1" fillOpacity="0.7" />
      <circle cx="262" cy="204" r="2" fill="#e6ac3e" fillOpacity="0.6" />
    </svg>
  );
}
