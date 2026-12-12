import { NextRequest } from "next/server";

import { loadSearchData } from "@/lib/data";
import { loadChaptersDirectory, loadHifzChapterData } from "@/lib/hifz-data";
import { getSession } from "@/lib/session";
import { withSessionJson } from "@/lib/route-helpers";
import type { SearchItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sessionContext = await getSession(request);
  const query = request.nextUrl.searchParams.get("query");
  const payload = await loadSearchData(sessionContext.session, query);

  if (!payload.error || !query?.trim()) {
    return withSessionJson(sessionContext, payload);
  }

  // Graceful fallback using live 114-Surah Content directory + verse-key / chapter matching
  const normalized = query.trim().toLowerCase();
  const { chapters } = await loadChaptersDirectory(sessionContext.session);

  const navigationItems: SearchItem[] = chapters
    .filter(
      (c) =>
        String(c.id) === normalized ||
        c.nameSimple.toLowerCase().includes(normalized) ||
        c.translatedName.toLowerCase().includes(normalized) ||
        c.nameArabic.includes(query.trim()),
    )
    .slice(0, 12)
    .map((c) => ({
      label: `${c.id}. ${c.nameSimple} (${c.nameArabic})`,
      readerUrl: `/read/${c.id}`,
      subtitle: `${c.translatedName} · ${c.versesCount} ayahs`,
    }));

  const verseItems: SearchItem[] = [];
  const keyMatch = /^(\d{1,3}):(\d{1,3})$/.exec(normalized);
  if (keyMatch) {
    const chId = Number(keyMatch[1]);
    const vNum = Number(keyMatch[2]);
    const chapterData = await loadHifzChapterData(sessionContext.session, chId);
    const hit = chapterData.verses.find((v) => v.verseNumber === vNum);
    if (hit) {
      verseItems.push({
        arabicText: hit.textUthmani,
        arabicIndopak: hit.textIndopak,
        readerUrl: `/read/${chId}`,
        text: hit.translationText,
        verseKey: hit.verseKey,
      });
    }
  } else {
    // Search flagship Surahs' live translations cleanly
    const searchPool = await Promise.all(
      [1, 67, 112].map((id) => loadHifzChapterData(sessionContext.session, id)),
    );
    for (const pack of searchPool) {
      for (const verse of pack.verses) {
        if (
          verse.translationText.toLowerCase().includes(normalized) ||
          verse.textUthmani.includes(query.trim()) ||
          verse.textIndopak.includes(query.trim())
        ) {
          verseItems.push({
            arabicText: verse.textUthmani,
            arabicIndopak: verse.textIndopak,
            readerUrl: `/read/${pack.chapter.id}`,
            text: verse.translationText,
            verseKey: verse.verseKey,
          });
        }
      }
    }
  }

  return withSessionJson(sessionContext, {
    error: null,
    navigationItems,
    query: query.trim(),
    verseItems: verseItems.slice(0, 15),
  });
}
