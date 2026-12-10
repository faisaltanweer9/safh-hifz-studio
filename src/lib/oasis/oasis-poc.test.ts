import { describe, expect, it } from "vitest";
import {
  buildForestWorldSlots,
  formatRomanTier,
  getGrowthMetrics,
  getTierForSlot,
  getTreeSpeciesForSlot,
  GROWTH_CHAPTERS,
  GROWTH_STAGES,
  OASIS_SPECIES_CATALOG,
} from "@/lib/oasis/catalog";
import {
  computeCameraBounds,
  filterVisibleTreeSlots,
  ForestViewportController,
  hitTestTreeSlot,
} from "@/lib/oasis/forest-controller";

describe("Volume 04 Oasis botanical catalog and growth math", () => {
  it("contains all 15 named botanical species and 11 growth stages across 4 chapters", () => {
    expect(OASIS_SPECIES_CATALOG).toHaveLength(15);
    expect(GROWTH_STAGES).toHaveLength(11);
    expect(GROWTH_CHAPTERS).toHaveLength(4);
    expect(new Set(OASIS_SPECIES_CATALOG.map((s) => s.id)).size).toBe(15);
  });

  it("maps cycle 0 deterministically in curated order and avoids consecutive duplicates at cycle seams", () => {
    expect(getTreeSpeciesForSlot(0).id).toBe("ajwaPalm");
    expect(getTreeSpeciesForSlot(14).id).toBe("tubaCanopy");

    // Cycle boundary 14 -> 15 and 29 -> 30 must never repeat identical back-to-back species
    expect(getTreeSpeciesForSlot(15).id).not.toBe(getTreeSpeciesForSlot(14).id);
    expect(getTreeSpeciesForSlot(30).id).not.toBe(getTreeSpeciesForSlot(29).id);

    expect(getTierForSlot(0)).toBe(1);
    expect(getTierForSlot(14)).toBe(1);
    expect(getTierForSlot(15)).toBe(2);
    expect(formatRomanTier(2)).toBe("II");
  });

  it("calculates Flutter-aligned 10-drop tree stages cleanly without losing existing drop counts", () => {
    expect(getGrowthMetrics(0)).toMatchObject({
      plantedTreesCount: 0,
      activeDropsInCurrentTree: 0,
      currentStage: 0,
      dropsRemainingForTree: 10,
    });

    expect(getGrowthMetrics(54)).toMatchObject({
      plantedTreesCount: 5,
      activeDropsInCurrentTree: 4,
      currentStage: 4,
      dropsRemainingForTree: 6,
    });

    // Negative inputs safely clamp to zero
    expect(getGrowthMetrics(-5).plantedDrops).toBe(0);
  });

  it("builds stable world tree slots and culls offscreen trees accurately", () => {
    const slots = buildForestWorldSlots(5, 4, 4);
    expect(slots).toHaveLength(6);
    expect(slots.slice(0, 5).every((s) => s.status === "rooted" && s.stage === 10)).toBe(true);
    expect(slots[5]?.status).toBe("growing");
    expect(slots[5]?.stage).toBe(4);

    // Build a large grove (30 trees) and confirm viewport culling draws only the visible slice
    const manySlots = buildForestWorldSlots(30, 3, 3);
    const visible = filterVisibleTreeSlots(manySlots, 1200, 600, 100);
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.length).toBeLessThan(manySlots.length);

    const bounds = computeCameraBounds(manySlots, 600);
    expect(bounds.maxX).toBeGreaterThan(bounds.minX);
  });

  it("hit-tests trees cleanly and distinguishes clicks from drags in ForestViewportController", () => {
    const slots = buildForestWorldSlots(3, 6, 6);
    const height = 460;
    const hitSlot = hitTestTreeSlot(slots, slots[1]!.worldX, height * slots[1]!.groundYRatio - 30, 0, height);
    expect(hitSlot?.slotIndex).toBe(1);

    // Sky click far above canopy should return null
    expect(hitTestTreeSlot(slots, slots[1]!.worldX, 10, 0, height)).toBeNull();

    const ctrl = new ForestViewportController();
    const bounds = computeCameraBounds(slots, 390);
    ctrl.beginDrag(100);
    ctrl.moveDrag(103, bounds);
    expect(ctrl.endDrag(bounds)).toBe(true); // < 7px counts as click/tap

    ctrl.beginDrag(100);
    ctrl.moveDrag(160, bounds);
    expect(ctrl.endDrag(bounds)).toBe(false); // 60px swipe counts as drag
  });

  it("preserves Flutter's 10 named growth levels across 11 rendering stages and complete citations", () => {
    expect(GROWTH_STAGES.map((s) => s.nameEn)).toEqual([
      "Seed of Intention",
      "First Sprout",
      "Growing Seedling",
      "Nurtured Plant",
      "Strong Roots",
      "Young Tree",
      "Sturdy Pine",
      "Date Palm",
      "Blossoming Tree",
      "Fruiting Canopy",
      "Jannah Tree",
    ]);

    const zanjabil = OASIS_SPECIES_CATALOG.find((s) => s.id === "zanjabilBloom");
    expect(zanjabil?.ayahOrHadith).toContain("زَنجَبِيلًا");
    expect(zanjabil?.ayahOrHadith).toContain("سَلْسَبِيلًا");

    const tuba = OASIS_SPECIES_CATALOG.find((s) => s.id === "tubaCanopy");
    expect(tuba?.ayahOrHadith).toContain("الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ");
  });

  it("stress-tests 50, 100, and 500 tree forests with O(visible) viewport culling", () => {
    for (const rootedCount of [50, 100, 500]) {
      const start = performance.now();
      const slots = buildForestWorldSlots(rootedCount, 4, 4);
      const bounds = computeCameraBounds(slots, 960);
      const visible = filterVisibleTreeSlots(slots, bounds.maxX * 0.5, 960, 150);
      const hit = hitTestTreeSlot(
        visible,
        visible[0]!.worldX - bounds.maxX * 0.5,
        460 * visible[0]!.groundYRatio - 28,
        bounds.maxX * 0.5,
        460,
      );
      const elapsedMs = performance.now() - start;

      expect(slots).toHaveLength(rootedCount + 1);
      expect(visible.length).toBeGreaterThan(0);
      expect(visible.length).toBeLessThanOrEqual(9);
      expect(hit?.slotIndex).toBe(visible[0]?.slotIndex);
      expect(elapsedMs).toBeLessThan(25);
    }
  });
});
