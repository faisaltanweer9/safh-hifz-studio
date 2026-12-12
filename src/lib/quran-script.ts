import type { ScriptVariant } from "@/lib/hifz-engine";

export const STUDIO_PREFS_STORAGE_KEY = "safh_studio_prefs_v1";
export const SCRIPT_PREFS_EVENT = "safh:prefs-changed";

const INDOPAK_WAQF_MARKS =
  "\\u0614\\u0615\\u0617\\u065A\\u06D6-\\u06DC\\u06E5\\u06EA-\\u06EC";

const INDOPAK_ORPHAN_WAQF_RE = new RegExp(
  `[\\u0020\\u00A0]+([${INDOPAK_WAQF_MARKS}][${INDOPAK_WAQF_MARKS}\\u06E6\\u06ED]*)`,
  "gu",
);

const INDOPAK_END_MARKER_RE = new RegExp(
  `[\\u0020\\u00A0]*\\u06DF?([${INDOPAK_WAQF_MARKS}]*)[\\u06E0\\uF500-\\uF8FF]+\\u200F?$`,
  "u",
);

const QPC_HAFS_END_NUMERAL_RE = /[\u00A0\s]*[\u0660-\u0669]+$/u;

/**
 * Normalizes Quran Foundation `text_qpc_hafs` verse strings by removing only the
 * trailing Arabic-Indic ayah numeral appended by the QPC Hafs payload while
 * preserving every authentic Quranic letter, vowel, madd, hamza, and pause mark.
 */
export function normalizeQpcHafsVerse(rawText: string): string {
  return String(rawText ?? "")
    .replace(QPC_HAFS_END_NUMERAL_RE, "")
    .trim();
}

export function normalizeQpcHafsWord(rawText: string): string {
  return String(rawText ?? "").trim();
}

/**
 * Normalizes Quran Foundation `text_indopak_nastaleeq` verse text for the
 * `indopak-nastaleeq-waqf-lazim` font so pause/waqf combining marks do not
 * follow ASCII/NBSP spaces (which causes HarfBuzz to render dotted-circle glyphs)
 * and strips the trailing PUA ayah-number ornament cleanly because Safh renders
 * its own ayah marker badge.
 */
export function normalizeIndopakNastaleeqVerse(rawText: string): string {
  return String(rawText ?? "")
    .trim()
    .replace(INDOPAK_END_MARKER_RE, "$1")
    .replace(INDOPAK_ORPHAN_WAQF_RE, "$1")
    .trim();
}

export function normalizeIndopakNastaleeqWord(rawText: string): string {
  return String(rawText ?? "")
    .trim()
    .replace(INDOPAK_ORPHAN_WAQF_RE, "$1")
    .trim();
}

export function readStoredScriptVariant(): ScriptVariant {
  if (typeof window === "undefined") return "uthmani";
  try {
    const raw = window.localStorage.getItem(STUDIO_PREFS_STORAGE_KEY);
    if (!raw) return "uthmani";
    const parsed = JSON.parse(raw) as { scriptVariant?: unknown };
    return parsed.scriptVariant === "indopak" ? "indopak" : "uthmani";
  } catch {
    return "uthmani";
  }
}

export function notifyScriptPrefsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SCRIPT_PREFS_EVENT));
}

export function getBismillahText(scriptVariant: ScriptVariant): string {
  return scriptVariant === "indopak"
    ? "بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ"
    : "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ";
}

/**
 * Programmatic integrity check matching OpenType/HarfBuzz glyph rules for both
 * `UthmanicHafs1Ver18.woff2` and `indopak-nastaleeq-waqf-lazim-v4.2.1.woff2`.
 */
export function findScriptGlyphHazards(
  text: string,
  variant: ScriptVariant,
): Array<{ codePoint: string; reason: string }> {
  const hazards: Array<{ codePoint: string; reason: string }> = [];
  const cps = [...String(text ?? "")].map((ch) => ch.codePointAt(0) ?? 0);

  for (let i = 0; i < cps.length; i += 1) {
    const cp = cps[i];
    if (variant === "uthmani" && cp === 0x06df) {
      hazards.push({
        codePoint: "U+06DF",
        reason: "UthmanicHafs1Ver18 classifies U+06DF as base glyph, causing dotted circle; use U+0652 (textQpcHafs).",
      });
    }
    const prev = i === 0 ? 0 : cps[i - 1];
    const isSpace = prev === 0 || prev === 0x0020 || prev === 0x00a0;
    const isCombiningWaqf =
      cp === 0x0614 ||
      cp === 0x0615 ||
      cp === 0x0617 ||
      cp === 0x065a ||
      (cp >= 0x06d6 && cp <= 0x06dc) ||
      cp === 0x06e5 ||
      cp === 0x06ea ||
      cp === 0x06eb ||
      cp === 0x06ec;
    if (isSpace && isCombiningWaqf) {
      hazards.push({
        codePoint: `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`,
        reason: "Combining waqf/pause mark preceded by whitespace triggers HarfBuzz dotted circle.",
      });
    }
  }

  return hazards;
}
