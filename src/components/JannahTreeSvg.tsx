"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";

interface JannahTreeSvgProps {
  stageIndex: number; // 0..3
  currentDrops: number;
  dropsPerTree: number;
  treesPlanted: number;
  forestTreeCount?: number;
  forestLevel?: number;
  streakDays?: number;
  waterDropTick?: number;
  isDropGlowing?: boolean;
  isCelebrating?: boolean;
}

interface CompanionTreeSpec {
  x: number;
  y: number;
  scale: number;
  kind: "cypress" | "palm" | "olive";
  depthOpacity: number;
  swayOffset: number;
}

const FOREST_SLOTS: CompanionTreeSpec[] = [
  { x: 132, y: 242, scale: 0.96, kind: "olive", depthOpacity: 0.94, swayOffset: 0 },
  { x: 388, y: 242, scale: 0.96, kind: "palm", depthOpacity: 0.94, swayOffset: 0.7 },
  { x: 86, y: 248, scale: 0.88, kind: "cypress", depthOpacity: 0.88, swayOffset: 1.4 },
  { x: 434, y: 248, scale: 0.88, kind: "cypress", depthOpacity: 0.88, swayOffset: 2.0 },
  { x: 174, y: 230, scale: 0.74, kind: "cypress", depthOpacity: 0.75, swayOffset: 0.4 },
  { x: 348, y: 230, scale: 0.74, kind: "olive", depthOpacity: 0.75, swayOffset: 1.8 },
  { x: 48, y: 254, scale: 0.72, kind: "palm", depthOpacity: 0.8, swayOffset: 2.4 },
  { x: 472, y: 254, scale: 0.72, kind: "olive", depthOpacity: 0.8, swayOffset: 1.0 },
  { x: 206, y: 224, scale: 0.62, kind: "palm", depthOpacity: 0.62, swayOffset: 0.5 },
  { x: 314, y: 224, scale: 0.62, kind: "cypress", depthOpacity: 0.62, swayOffset: 2.2 },
];

const NOOR_MOTES = [
  { cx: 162, cy: 118, r: 2.1, delay: 0, dur: 4.2, color: "#d89a32" },
  { cx: 358, cy: 108, r: 2.3, delay: 0.9, dur: 4.8, color: "#2b8a62" },
  { cx: 212, cy: 76, r: 1.9, delay: 1.6, dur: 3.9, color: "#e5b55c" },
  { cx: 310, cy: 86, r: 2.0, delay: 0.5, dur: 4.5, color: "#3b8d99" },
  { cx: 186, cy: 174, r: 1.7, delay: 2.1, dur: 4.1, color: "#d89a32" },
  { cx: 336, cy: 170, r: 1.9, delay: 1.2, dur: 4.6, color: "#2b8a62" },
];

const FRUIT_COORDS: Array<[number, number]> = [
  [234, 134],
  [288, 130],
  [260, 98],
  [218, 148],
  [302, 146],
  [244, 116],
  [276, 114],
  [260, 74],
  [226, 110],
  [294, 110],
];

function CompanionForestTree({
  spec,
  index,
}: {
  spec: CompanionTreeSpec;
  index: number;
}) {
  return (
    <motion.g
      initial={{ opacity: 0, scaleY: 0 }}
      animate={{ opacity: spec.depthOpacity, scaleY: 1 }}
      transition={{
        type: "spring",
        stiffness: 210,
        damping: 20,
        delay: Math.min(0.42, index * 0.05),
      }}
      style={{ transformOrigin: `${spec.x}px ${spec.y}px` }}
    >
      <ellipse
        cx={spec.x}
        cy={spec.y + 1}
        rx={16 * spec.scale}
        ry={4 * spec.scale}
        fill="#133d2b"
        opacity="0.22"
      />
      <motion.g
        animate={{ rotate: [-1.0, 1.0, -1.0] }}
        transition={{
          duration: 5 + (index % 3) * 0.7,
          repeat: Infinity,
          ease: "easeInOut",
          delay: spec.swayOffset,
        }}
        style={{ transformOrigin: `${spec.x}px ${spec.y}px` }}
      >
        <g transform={`translate(${spec.x}, ${spec.y}) scale(${spec.scale})`}>
          {spec.kind === "cypress" ? (
            <>
              <path d="M-3 0 L-2 -18 L2 -18 L3 0 Z" fill="#7a4f2c" />
              <path
                d="M0 -76 C14 -54 16 -28 10 -12 C4 -9 -4 -9 -10 -12 C-16 -28 -14 -54 0 -76 Z"
                fill="#1d6546"
              />
              <path
                d="M-2 -68 C5 -50 7 -28 4 -12 L-4 -12 C-7 -28 -5 -50 -2 -68 Z"
                fill="#277d58"
                opacity="0.72"
              />
            </>
          ) : spec.kind === "palm" ? (
            <>
              <path d="M-3 0 Q-1 -28 3 -56 L7 -56 Q3 -28 4 0 Z" fill="#885832" />
              <g transform="translate(5, -56)">
                <path d="M0 0 Q-22 -14 -34 3 Q-17 -3 0 3 Z" fill="#1d6546" />
                <path d="M0 0 Q22 -14 34 3 Q17 -3 0 3 Z" fill="#1d6546" />
                <path d="M0 -1 Q-16 -25 -26 -8 Q-12 -10 0 1 Z" fill="#277d58" />
                <path d="M0 -1 Q16 -25 26 -8 Q12 -10 0 1 Z" fill="#277d58" />
                <path d="M0 0 Q-4 -24 0 -29 Q4 -24 0 0 Z" fill="#2e9368" />
                <circle cx="-4" cy="4" r="2.2" fill="#d89a32" />
                <circle cx="4" cy="4" r="2.2" fill="#d89a32" />
              </g>
            </>
          ) : (
            <>
              <path d="M-4 0 Q-3 -16 -1 -28 L4 -28 Q3 -16 5 0 Z" fill="#7a4f2c" />
              <path
                d="M-22 -26 C-26 -42 -16 -56 -4 -54 C0 -62 12 -62 16 -52 C26 -50 28 -34 20 -26 C12 -22 -14 -22 -22 -26 Z"
                fill="#1d6546"
              />
              <path
                d="M-12 -32 C-14 -45 -6 -53 4 -52 C12 -52 17 -43 13 -32 Z"
                fill="#277d58"
                opacity="0.76"
              />
            </>
          )}
        </g>
      </motion.g>
    </motion.g>
  );
}

export default function JannahTreeSvg({
  stageIndex,
  currentDrops,
  dropsPerTree,
  treesPlanted,
  forestTreeCount = 0,
  forestLevel = 1,
  streakDays = 0,
  waterDropTick = 0,
  isDropGlowing = false,
  isCelebrating = false,
}: JannahTreeSvgProps) {
  const leafOpacity = 0.85 + Math.min(1, currentDrops / dropsPerTree) * 0.15;
  const canopyScale = 0.88 + stageIndex * 0.055 + (currentDrops / dropsPerTree) * 0.05;
  const activeForestSlots = FOREST_SLOTS.slice(
    0,
    Math.max(0, Math.min(FOREST_SLOTS.length, forestTreeCount)),
  );

  return (
    <svg
      viewBox="0 0 520 310"
      width="100%"
      height="284"
      aria-label={`Jannah Oasis Level ${forestLevel}, tree stage ${stageIndex + 1}, ${treesPlanted} trees planted, ${activeForestSlots.length} forest companions`}
      style={{ maxWidth: 520, display: "block", margin: "0 auto", overflow: "visible" }}
    >
      <defs>
        <clipPath id="sanctuaryCardClip">
          <rect x="8" y="8" width="504" height="290" rx="22" />
        </clipPath>
      </defs>

      {/* Clean Solid Sanctuary Card Frame */}
      <rect
        x="8"
        y="8"
        width="504"
        height="290"
        rx="22"
        fill="var(--surface-soft)"
        stroke="var(--border-subtle)"
        strokeWidth="1.2"
      />

      <g clipPath="url(#sanctuaryCardClip)">
        {/* Subtle inner pointed Islamic Mihrab arch outline */}
        <path
          d="M120 296 L120 132 Q120 56 260 22 Q400 56 400 132 L400 296"
          fill="none"
          stroke="var(--border-gold)"
          strokeWidth="1.2"
          strokeDasharray="5 5"
        />

        {/* Slowly rotating 8-point Rub el Hizb sacred star aura */}
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 72, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "260px 140px" }}
          opacity={streakDays >= 3 ? 0.22 : 0.12}
        >
          <rect
            x="182"
            y="62"
            width="156"
            height="156"
            rx="10"
            fill="none"
            stroke="#d89a32"
            strokeWidth="1.15"
          />
          <rect
            x="182"
            y="62"
            width="156"
            height="156"
            rx="10"
            fill="none"
            stroke="#277d58"
            strokeWidth="1.15"
            transform="rotate(45 260 140)"
          />
        </motion.g>

        {/* Solid Subtle Sanctuary Halo */}
        <motion.circle
          cx="260"
          cy="140"
          r="112"
          fill="#1d7450"
          animate={{
            opacity: isCelebrating ? 0.16 : isDropGlowing ? 0.14 : 0.06,
            scale: isCelebrating ? 1.06 : isDropGlowing ? 1.03 : 1,
          }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: "260px 140px" }}
        />

        {/* Layered Solid Oasis Hills */}
        <path
          d="M8 228 Q125 194 256 216 Q388 238 512 204 L512 302 L8 302 Z"
          fill="#1b6b4b"
          fillOpacity="0.12"
        />
        <path
          d="M8 248 Q145 224 260 238 Q390 250 512 232 L512 302 L8 302 Z"
          fill="#186043"
          fillOpacity="0.2"
        />

        {/* Living Forest Horizon */}
        {activeForestSlots.map((spec, idx) => (
          <CompanionForestTree
            key={`${spec.kind}-${spec.x}-${idx}`}
            spec={spec}
            index={idx}
          />
        ))}

        {/* Foreground Sanctuary Meadow */}
        <path
          d="M8 264 Q142 246 260 258 Q386 270 512 252 L512 302 L8 302 Z"
          fill="#15543a"
          fillOpacity="0.34"
        />

        {/* Realistic Spring Stream */}
        <path
          d="M54 282 Q168 262 260 276 Q356 290 468 268"
          fill="none"
          stroke="#2c8491"
          strokeWidth="5"
          strokeOpacity="0.45"
          strokeLinecap="round"
        />
        <motion.path
          d="M54 282 Q168 262 260 276 Q356 290 468 268"
          fill="none"
          stroke="#7bc7d2"
          strokeWidth="2"
          strokeDasharray="10 18"
          strokeLinecap="round"
          animate={{ strokeDashoffset: [0, -56] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: "linear" }}
        />

        {/* Ground shadow under main focal tree */}
        <ellipse cx="260" cy="264" rx="44" ry="8" fill="#0d3324" opacity="0.25" />

        {/* Root water ripple when Tap Dhikr waters the tree */}
        <AnimatePresence>
          {waterDropTick > 0 ? (
            <motion.ellipse
              key={`ripple-${waterDropTick}`}
              cx="260"
              cy="264"
              rx="22"
              ry="6"
              fill="none"
              stroke="#48aab8"
              strokeWidth="2"
              initial={{ scale: 0.45, opacity: 0.9 }}
              animate={{ scale: 2.3, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.72, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: "260px 264px" }}
            />
          ) : null}
        </AnimatePresence>

        {/* Level 3+ Soaring Birds & Sanctuary Sky Details */}
        {forestLevel >= 3 ? (
          <motion.g
            animate={{ x: [-4, 6, -4], y: [0, -3, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            opacity="0.72"
          >
            <path
              d="M150 92 Q156 87 161 92 Q166 87 172 92"
              fill="none"
              stroke="var(--accent-gold)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M342 84 Q347 80 351 84 Q355 80 360 84"
              fill="none"
              stroke="var(--accent-gold)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </motion.g>
        ) : null}

        {/* Level 4+ Twin Sanctuary Lanterns inside Mihrab Arch */}
        {forestLevel >= 4 ? (
          <g opacity="0.88">
            <line x1="146" y1="90" x2="146" y2="112" stroke="#d89a32" strokeWidth="1.2" />
            <rect x="141" y="112" width="10" height="14" rx="4" fill="#d89a32" fillOpacity="0.85" />
            <circle cx="146" cy="119" r="3" fill="#fff8e1" />
            <line x1="374" y1="90" x2="374" y2="112" stroke="#d89a32" strokeWidth="1.2" />
            <rect x="369" y="112" width="10" height="14" rx="4" fill="#d89a32" fillOpacity="0.85" />
            <circle cx="374" cy="119" r="3" fill="#fff8e1" />
          </g>
        ) : null}

        {/* Streak Crescent Crown when streak >= 3 */}
        {streakDays >= 3 ? (
          <motion.g
            animate={{ y: [-1.5, 1.5, -1.5], opacity: [0.85, 1, 0.85] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
          >
            <path d="M254 42 A8.5 8.5 0 1 0 266.5 51.5 A6.6 6.6 0 1 1 254 42 Z" fill="#d89a32" />
            <circle cx="270" cy="43" r="1.7" fill="#d89a32" />
          </motion.g>
        ) : null}

        {/* Botanical Stage-Consistent Focal Trunk & Roots */}
        {stageIndex === 0 ? (
          <>
            <ellipse cx="260" cy="262" rx="18" ry="6" fill="#5f3d21" opacity="0.85" />
            <path d="M257 262 Q258 238 260 214 Q262 238 263 262 Z" fill="#2c8f63" />
          </>
        ) : stageIndex === 1 ? (
          <>
            <path
              d="M254 265 Q257 242 257 190 L263 190 Q263 242 266 265 Z"
              fill="#7d512d"
            />
            <path d="M259 224 Q248 212 241 206" stroke="#7d512d" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M261 212 Q272 200 279 195" stroke="#7d512d" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <path
              d="M242 265 Q252 256 254 224 Q255 190 253 156 L267 156 Q265 190 266 224 Q268 256 278 265 Q260 268 242 265 Z"
              fill="#7d512d"
            />
            <path d="M257 264 Q258 225 258 160 L262 160 Q261 225 262 264 Z" fill="#93623a" />
          </>
        )}

        {/* Living Animated Continuous Botanical Canopy (0 -> 1 -> 2 -> 3) */}
        <motion.g
          key={`canopy-water-${waterDropTick}`}
          initial={waterDropTick > 0 ? { scale: 1 } : false}
          animate={
            waterDropTick > 0
              ? { scale: [1, 1.045, 1], rotate: [-1.0, 1.0, -1.0] }
              : { rotate: [-1.0, 1.0, -1.0] }
          }
          transition={{
            scale: { duration: 0.48, delay: 0.24, ease: [0.22, 1, 0.36, 1] },
            rotate: { duration: 5.5, repeat: Infinity, ease: "easeInOut" },
          }}
          style={{ transformOrigin: "260px 250px" }}
        >
          <g
            transform={`translate(260, 180) scale(${
              stageIndex === 0 ? 1 : stageIndex === 1 ? 0.96 : canopyScale
            }) translate(-260, -180)`}
            style={{ transition: "transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)" }}
          >
            {stageIndex === 0 ? (
              <>
                <path
                  d="M260 222 C239 212 234 192 246 180 C258 186 262 204 260 222 Z"
                  fill="#26855d"
                  opacity={leafOpacity}
                />
                <path
                  d="M260 222 C281 212 286 192 274 180 C262 186 258 204 260 222 Z"
                  fill="#1b6344"
                  opacity={leafOpacity}
                />
                <circle cx="260" cy="182" r="3.5" fill="#e5b55c" />
              </>
            ) : stageIndex === 1 ? (
              <>
                <ellipse cx="241" cy="198" rx="18" ry="15" fill="#1d6546" opacity={leafOpacity} />
                <ellipse cx="279" cy="190" rx="18" ry="15" fill="#237d57" opacity={leafOpacity} />
                <ellipse cx="260" cy="172" rx="25" ry="22" fill="#2c976a" opacity={0.94} />
              </>
            ) : (
              <>
                <path
                  d="M196 154 C190 124 214 106 238 114 C244 132 232 162 196 154 Z"
                  fill="#196142"
                  opacity={leafOpacity}
                />
                <path
                  d="M324 154 C330 124 306 106 282 114 C276 132 288 162 324 154 Z"
                  fill="#196142"
                  opacity={leafOpacity}
                />
                <path
                  d="M208 142 C206 96 236 72 260 72 C284 72 314 96 312 142 C310 168 210 168 208 142 Z"
                  fill="#237d57"
                  opacity={leafOpacity}
                />
                <path
                  d="M226 112 C228 80 246 68 260 68 C274 68 292 80 294 112 C282 126 238 126 226 112 Z"
                  fill="#2c976a"
                  opacity="0.94"
                />
                {stageIndex === 3 ? (
                  <>
                    <ellipse cx="260" cy="70" rx="22" ry="12" fill="#32a876" opacity="0.88" />
                    <path
                      d="M198 114 C190 96 208 82 224 94 Z M322 114 C330 96 312 82 296 94 Z"
                      fill="#2c976a"
                      opacity="0.88"
                    />
                  </>
                ) : null}
                <path
                  d="M259 164 Q244 146 232 136 M261 160 Q276 144 288 134"
                  fill="none"
                  stroke="#7a4f2c"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  opacity="0.72"
                />
              </>
            )}

            {/* Solid Realistic Amber/Gold Fruits only once sapling/tree grows (stage >= 2) */}
            {stageIndex >= 2
              ? Array.from({ length: Math.min(currentDrops, dropsPerTree) }).map((_, i) => {
                  const [cx, cy] = FRUIT_COORDS[i % FRUIT_COORDS.length];
                  return (
                    <motion.g
                      key={i}
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 360, damping: 20 }}
                      style={{ transformOrigin: `${cx}px ${cy}px` }}
                    >
                      <circle cx={cx} cy={cy} r="5.2" fill="#e5b55c" />
                      <motion.circle
                        cx={cx}
                        cy={cy}
                        r="9"
                        fill="#d89a32"
                        animate={{ opacity: [0.14, 0.3, 0.14] }}
                        transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.25 }}
                      />
                    </motion.g>
                  );
                })
              : null}
          </g>
        </motion.g>

        {/* Visual Animated Water Drop Falling Onto Active Plant Stage */}
        <AnimatePresence>
          {waterDropTick > 0 ? (
            <motion.g
              key={`water-drop-${waterDropTick}`}
              initial={{ y: 20, opacity: 0, scale: 0.7 }}
              animate={{
                y:
                  stageIndex === 0
                    ? [20, 118, 198]
                    : stageIndex === 1
                      ? [20, 102, 162]
                      : [20, 88, 134],
                opacity: [0, 1, 0],
                scale: [0.7, 1.12, 0.85],
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: "260px 0px" }}
            >
              <path
                d="M260 0 C260 0 269 12 269 18 A9 9 0 1 1 251 18 C251 12 260 0 260 0 Z"
                fill="#3b9fae"
              />
              <circle cx="257" cy="18" r="2.2" fill="#e0f7fa" opacity="0.85" />
            </motion.g>
          ) : null}
        </AnimatePresence>

        {/* Floating Noor Light Motes */}
        {NOOR_MOTES.map((mote, idx) => (
          <motion.circle
            key={idx}
            cx={mote.cx}
            cy={mote.cy}
            r={mote.r}
            fill={mote.color}
            animate={{
              y: [0, -10, 0],
              opacity: [0.35, 0.85, 0.35],
            }}
            transition={{
              duration: mote.dur,
              repeat: Infinity,
              ease: "easeInOut",
              delay: mote.delay,
            }}
          />
        ))}
      </g>
    </svg>
  );
}
