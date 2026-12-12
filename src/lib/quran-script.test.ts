import { describe, expect, it } from "vitest";

import {
  findScriptGlyphHazards,
  normalizeIndopakNastaleeqVerse,
  normalizeIndopakNastaleeqWord,
  normalizeQpcHafsVerse,
  normalizeQpcHafsWord,
} from "@/lib/quran-script";

describe("quran-script normalization and glyph integrity", () => {
  it("normalizes Uthmani textQpcHafs (including 62:2) with zero U+06DF dotted-circle hazards", () => {
    const qpc62v2 =
      "هُوَ ٱلَّذِي بَعَثَ فِي ٱلۡأُمِّيِّـۧنَ رَسُولٗا مِّنۡهُمۡ يَتۡلُواْ عَلَيۡهِمۡ ءَايَٰتِهِۦ وَيُزَكِّيهِمۡ وَيُعَلِّمُهُمُ ٱلۡكِتَٰبَ وَٱلۡحِكۡمَةَ وَإِن كَانُواْ مِن قَبۡلُ لَفِي ضَلَٰلٖ مُّبِينٖ\u00A0٢";

    const normalized = normalizeQpcHafsVerse(qpc62v2);
    expect(normalized.endsWith("مُّبِينٖ")).toBe(true);
    expect(normalized).toContain("يَتۡلُواْ");
    expect(normalized).toContain("كَانُواْ");
    expect(normalized).not.toContain("\u06DF");
    expect(findScriptGlyphHazards(normalized, "uthmani")).toEqual([]);
    expect(findScriptGlyphHazards(normalizeQpcHafsWord("يَتۡلُواْ"), "uthmani")).toEqual([]);
    expect(findScriptGlyphHazards(normalizeQpcHafsWord("كَانُواْ"), "uthmani")).toEqual([]);
  });

  it("normalizes IndoPak Nastaleeq waqf/pause spacing without removing authentic marks", () => {
    const nast62v2 =
      "هُوَ الَّذِیْ بَعَثَ فِی الْاُمِّیّٖنَ رَسُوْلًا مِّنْهُمْ یَتْلُوْا عَلَیْهِمْ اٰیٰتِهٖ وَیُزَكِّیْهِمْ وَیُعَلِّمُهُمُ الْكِتٰبَ وَالْحِكْمَةَ \u06D7 وَاِنْ كَانُوْا مِنْ قَبْلُ لَفِیْ ضَلٰلٍ مُّبِیْنٍ \u06DF\u06D9\uF501";
    const nast2v2 = "ذٰلِكَ الْكِتٰبُ لَا رَیْبَ \u06DB\u06D6\u06DA فِیْهِ \u06DB\u06DA هُدًی لِّلْمُتَّقِیْنَ \u06DF\u06D9\uF501";
    const nast20v21 = "قَالَ خُذْهَا وَلَا تَخَفْ \u06E5 سَنُعِیْدُهَا سِیْرَتَهَا الْاُوْلٰی \u06DF\uF514";
    const nast7v23 = "اَنْفُسَنَا \u065A وَاِنْ";

    const out62 = normalizeIndopakNastaleeqVerse(nast62v2);
    expect(out62).toContain("وَالْحِكْمَةَ\u06D7 وَاِنْ");
    expect(out62.endsWith("مُّبِیْنٍ\u06D9")).toBe(true);
    expect(findScriptGlyphHazards(out62, "indopak")).toEqual([]);

    const outW14 = normalizeIndopakNastaleeqWord("وَالْحِكْمَةَ \u06D7");
    expect(outW14).toBe("وَالْحِكْمَةَ\u06D7");
    expect(findScriptGlyphHazards(outW14, "indopak")).toEqual([]);

    expect(findScriptGlyphHazards(normalizeIndopakNastaleeqVerse(nast2v2), "indopak")).toEqual([]);
    expect(findScriptGlyphHazards(normalizeIndopakNastaleeqVerse(nast20v21), "indopak")).toEqual([]);
    expect(findScriptGlyphHazards(normalizeIndopakNastaleeqVerse(nast7v23), "indopak")).toEqual([]);
  });
});
