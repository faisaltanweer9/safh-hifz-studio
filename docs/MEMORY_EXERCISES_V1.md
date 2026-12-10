# Shared memory exercise specification
Volume 02 addendum; full Memory Lab visual redesign belongs to Volume 03.

| Exercise | Interaction | Evidence | Priority |
|---|---|---|---|
| Verse Builder | Tap shuffled word tiles into RTL sequence; undo/reset | Assisted reconstruction | P0 |
| Listen & Select | Play authentic audio, select matching ayah | Auditory recognition | P0 |
| Continue the Ayah | Choose actual next verse | Transition recognition | P0 |
| Mutashabihat Challenge | Distinguish verified similar passages | Discrimination | P0 |
| Missing Words | Choose missing authentic words | Partial retrieval/recognition | P0 |
| Blind Recall | Recite privately, reveal and self-assess | Self-reported independent recall if no prior hints | P0 |
| Mistake Recovery | Revisit missed items in new exercises | Targeted practice | P0 |
| Identify Surah | Identify source from text or audio | Context recognition | P1 |
| Ayah Match | Match unambiguous consecutive verse pairs | Association | P1 |
| Arrange Ayahs | Order authentic verses | Assisted passage reconstruction | P1 |
| Mixed Challenge | Mix available types by weak skill | Skill-specific evidence | P1 |
| Recite from Memory | Optional existing speech feature or self-check | Experimental transcript match, not Tajweed | P1 |

Preserve all existing working exercises. P0/P1 are priorities, not permission to implement all in Phase 2B.2. Hifz embeds short exercises at Listen (audio recognition), Memorise (sequence), Recall (missing words/blind), Verify (next/similar). Memory Lab owns full assessments and mistake recovery. Use shared question generation and result logic; no duplicate engine.

## Question integrity
Use authentic Quran Foundation data and stable verse/word IDs. No fabricated verses, synthetic Arabic distractors or unsourced Mutashabihat. Verified pair examples 2:58 and 7:161; fetch exact source text. Use actual adjacent verse within surah unless explicit cross-surah task. Skip ambiguous identical answers, insufficient options, unavailable audio or invalid ranges. Distinct tile instance IDs for repeated words; logical Quran order independent of visual RTL layout. Randomise once per question, avoid answer metadata/labels before submission. Audio question hides source title and verse reference until feedback. No automatic answer on network failure. Show correct source and explanation after submission. Tap and keyboard support mandatory; drag optional. No timers by default, lives, public religious ranking or punitive streaks.

## Evidence and scheduling
Suggested additive typed attempt fields: attemptId, questionId, exerciseType, verseKeys, outcome (correct/incorrect/skipped/uncertain), evidenceType, hintsUsed, revealedBeforeAnswer, audioAssisted, timestamp, sessionId. Preserve first attempt separately from retries. Recognition and assisted reconstruction never auto-map to Good/Mastered. Incorrect recognition can create a targeted practice task, not blindly overwrite SM-2. Independent recall requires explicit self-report before answer exposure; subsequent comparison and grading do not retroactively erase hints. Existing Again/Hard/Good/Mastered scheduler mapping remains for eligible self-assessed reviews only; Mastered is confidence, not permanent proof. Record repeated spaced successes separately. Deduplicate events and review updates. Speech matching is experimental, not Tajweed or recitation certification; microphone optional, disclose browser processing and do not persist recordings by default.

## Feedback and QA
One primary action Check, disabled until valid input. Lock first submitted result, show source references and calm corrective feedback, offer retry/continue. Accessible status text, not colour alone. Test RTL wrapping, repeated words, final ayah, ambiguous distractors, hidden answer metadata, audio errors, retries, no blanket SM-2 promotion, event deduplication and both themes. Do not claim unimplemented exercises work.
