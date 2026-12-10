# Shared Memory Engine v1
Reuse existing Hifz/exam logic and Quran Foundation SDK; avoid duplicate persistence or scheduler. Preserve working legacy drills. All text and distractors from verified canonical references, no fabricated verses. Validate token spans, unique choices and correct answer before rendering. If insufficient valid options, skip exercise. Never expose answer keys, verse numbers or metadata that reveal the answer before submission.

## Exercise contracts
| Type | Interaction | Validation | Priority |
|---|---|---|---|
| Verse Builder | Tap shuffled word/phrase tiles, tap selected tile to remove, reset | Stable token IDs, compare canonical order, handle repeated words | P0 |
| Listen & Select | Play authentic audio, choose matching ayah | Reference equality; audio failure retry or skip | P0 |
| Continue Ayah | Show source ayah, select next | Canonical successor within scope; no accidental cross-surah question | P0 |
| Mutashabihat | Choose correct verified similar phrase for reference | Curated pair IDs and exact source spans | P0 |
| Missing Words | Hide canonical span, choose verified span | Match span; never render fabricated complete ayah | P0 |
| Mistake Recovery | Revisit missed skill/reference with varied valid prompts | Original exercise validator | P0 |
| Mixed Practice | Sequence available exercise types | Individual validators | P0 |
| Identify Surah | Choose source surah for unique passage | Exclude ambiguous repeated passages | P1 |
| Ayah Match | Match source and continuation pairs | Unique unambiguous mapping | P1 |
| Arrange Ayahs | Reorder canonical contiguous verses | Compare verse keys | P1 |
| Blind Recall | Recall then reveal and self-rate | Self-report, not automated verification | P1 |
| Recite from Memory | Optional browser speech matching, fallback self-check | Experimental text similarity only, uncertain result allowed, never Tajweed verification | Preserve |

## State and evidence
Session states setup, loading, answering, checking, feedback, complete, paused/error. Freeze submitted answer; retry creates separate attempt. Record unique attempt ID, session ID, question ID, verse keys, skill, timestamp, first-attempt outcome, hint/reveal flags, evidence kind, source and optional confidence. Outcomes correct/incorrect/skipped/uncertain; evidence recognition/assisted reconstruction/self-reported recall. Audio prompt is intrinsic for listening, not a hint; optional answer-revealing audio is assistance. No automatic Mastered or blanket SM2 Good/Again from recognition. Existing explicit recall ratings remain separate. Idempotent writes, preserve guest state and authenticated sync, no duplicate garden rewards. No microphone recording persistence by default; disclose browser speech processing and permission before activation.

## Adaptive policy (proposed deterministic MVP)
Select only available verified questions within selected scope. Prefer due mistakes and weak skills, then recent learning, then new eligible practice; target 50/30/20 mix where data exists, redistribute shortages. Start with phrase tiles or 2–3 valid choices; after two consecutive unassisted first-attempt successes in same skill increase challenge by smaller spans or more valid choices; after two misses reduce complexity and offer optional hint. Never equate difficulty with spiritual merit. Requeue incorrect item after at least two intervening questions if available, otherwise next session. Deduplicate by verse+skill, retain mistake history; two later unassisted successes on distinct sessions can resolve practice item, not certify memorisation. No endless retries. New users select scope, no fabricated weakness profile.

## Metrics
First-attempt accuracy = correct first attempts / graded first attempts; exclude skipped and uncertain, disclose denominator; zero graded attempts => Not assessed yet. Assisted success reported separately. Track completed vs answered, mistakes by skill, explicit recall ratings and spaced retention separately. No fake progress. Test repeated tokens, ambiguous options, last verse, missing audio, API failure, refresh, double-submit, hint after selection, guest/auth sync and zero denominator.
