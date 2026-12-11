# SAFH — SIMPLIFIED QURAN LEARNING EXPERIENCE

## 1. Product philosophy

Safh must make Quran learning easy, approachable, peaceful and understandable.

Recent user feedback indicates that our existing experience remains confusing despite multiple UI improvements.

The problem is excessive decision-making, personalisation, terminology, configuration and fragmented learning tools.

Our guiding principle:

Make the experience simple for the learner, while keeping the complexity of scheduling and learning logic behind the scenes.

This specification supersedes conflicting UX organisation requirements in Volume 08. Preserve existing functional and security requirements.

## 2. Remove compulsory personalisation

Remove the first-visit learning profile questionnaire from the main entry experience.

Do not require:

- Selecting a learning profile.
- Choosing daily available time.
- Declaring memorised portions.
- Creating an account.
- Establishing a daily learning plan.

Allow users to begin immediately.

Default to the beginning of the Quran for a genuinely new learner, with a clear option to choose another portion.

Preserve existing users' preferences and learning records.

Existing personalisation settings may remain optional and secondary.

## 3. Simplified navigation

Create one unified Hifz workspace with distinct Memorise and Revise views.

New memorisation and revision must remain logically separate while sharing a consistent interface and learning engine.

Recommended primary navigation:

- Today.
- Hifz.
- Jannah Oasis.
- Circles.
- More.

Keep Memory Lab accessible as optional memory practice within Hifz and More.

Preserve existing routes, deep links, bookmarks and browser navigation.

Do not create competing learning engines or unnecessary pages.

## 4. Central Quran portion selector

Create or reuse one shared searchable Quran portion picker.

Support:

- All 114 Surahs.
- All 30 Juz.
- Valid ayah ranges.
- Page selection where authoritative metadata supports it.

Reuse this selector across memorisation, revision and optional goal creation.

The selected Quran portion should flow automatically into relevant audio, learning and memory practice experiences.

Do not require repeated Surah selection within the same learning session.

Keep separate saved goals independent.

## 5. Optional learning goals

Allow users to create meaningful goals, such as memorising Al-Mulk or revising Juz 30.

Goals may contain:

- Selected Quran portion.
- Memorisation or revision purpose.
- Actual progress.
- Optional target or routine.

Do not require a goal to use Safh.

Do not overwrite one goal when another is selected.

Preserve genuine historical progress.

## 6. Minimal memorisation workflow

Replace permanently visible Study, First Words, Masked and Full Recall tabs in the primary guided experience.

Use three understandable learning steps:

Listen → Repeat → Recall.

Listen:
Provide Quran audio and authentic Quran text.

Repeat:
Allow learners to repeat at their own pace. Offer audio loops and translation as optional assistance.

Recall:
Hide the answer and invite learners to recite from memory.

Provide an optional Give Me a Hint action.

Reveal the original Quran text for comparison after the attempt.

Preserve existing recall modes internally and through appropriate advanced controls where useful.

Do not require users to learn technical recall-mode terminology.

Do not force a fixed number of repetitions, listening events or stages.

Users must be able to pause, skip, exit and resume.

## 7. Cumulative passage memorisation

Extend the existing guided learning workflow to support consecutive ayah connections.

For short passages:

Learn ayah 1.

Learn ayah 2.

Connect ayahs 1–2.

Learn ayah 3.

Connect ayahs 1–3.

Continue appropriately.

Finish with an optional recall of the complete learned portion.

For larger passages, use manageable groups rather than repeating the entire portion after each new ayah.

Use authentic Quran metadata and canonical verse boundaries.

Do not alter Quran text.

Do not generate false individual recall assessments from passage-level assessment.

## 8. Natural recall assessment

After attempting recall, ask:

How did it go?

Present understandable choices:

- I need more practice.
- I remembered it with difficulty.
- I remembered it correctly.
- I remembered it confidently.

Map these to the existing Again, Hard, Good and highest assessment values after verifying scheduling semantics.

Preserve assistance tracking.

Do not treat hints, visible-text study or recognition as independent recall.

Do not describe self-assessment as certified memorisation or Tajweed verification.

Calculate future reviews through the existing SM-2 engine.

Keep scheduling terminology out of the primary UI.

## 9. Revision experience

Within Hifz, provide two clear revision approaches:

A. Recommended revision.

Use existing due-review scheduling, recall history and genuine mistakes.

B. My revision plan.

Allow users to optionally define their own revision routine using selected Surahs, Juz or portions.

Support consecutive portion revision for experienced Huffaz.

Keep personal plans alongside automatic review scheduling.

Avoid duplicate recommendations where the same genuine review satisfies multiple requirements.

Do not create thousands of immediately overdue reviews when users declare previously memorised Quran.

Store previously memorised portions separately from assessed recall.

Do not force users to complete recommended revision before allowing new memorisation.

## 10. Today

Make Today a concise continuation of the Quran journey.

Show one primary recommended action:

- Begin memorising.
- Continue an unfinished session.
- Begin revision.
- Continue reading.
- Today's learning complete.

Choose the appropriate action from genuine session state.

Do not display conflicting Surah recommendations.

Distinguish the last reading position from an active memorisation goal.

Remove compulsory daily plans.

Keep optional learning routines accessible without dominating the homepage.

Show compact tree growth and progress summaries.

Remove developer-facing explanations, reward formulas and redundant statistics.

## 11. Session continuity and completion

Preserve the selected portion and learning stage when a user exits.

Allow users to return later.

Show a concise summary after a completed session.

Explain:

- What was studied.
- What was recalled.
- What needs further practice.
- When revision is recommended.

Use actual recorded results.

Never pressure users to continue beyond their preferred learning capacity.

## 12. Memory practice

Preserve existing Memory Lab exercises.

Expose them contextually when relevant to the selected Quran portion or recorded mistakes.

Use simple descriptions rather than technical exercise terminology.

Keep recognition, reconstruction, assisted recall and independent recall separate in learning records.

Do not require users to complete Memory Lab as part of every memorisation session.

## 13. Jannah Oasis interaction refinement

Preserve One Day, One Tree and the canonical daily activity engine.

Keep the current botanical renderer.

Position the Dhikr watering counter inside or immediately adjacent to the tree landscape's control area.

The tree and counter must remain visible together at practical desktop and mobile viewport sizes.

Provide:

- Selected Dhikr phrase.
- Compact phrase selector.
- Authentic Arabic text.
- Accessible tap counter.
- Current cycle count.
- Undo.
- Optional translation and verified reference.

Provide subtle visual feedback for each tap.

Animate an earned water drop towards the roots only when the canonical activity engine confirms an eligible growth award.

Do not confuse tap feedback with earned growth drops.

Continue allowing Dhikr after reaching the daily tree cap.

Preserve reduced-motion behaviour.

Move detailed contributions, species information and freeze explanations into secondary disclosure.

Keep Quran coverage outside Oasis.

## 14. Circle member progress

Allow members of private circles to see each other's actual progress towards shared Quran goals.

Use clear, comparable progress units appropriate to each shared goal.

For Khatam Circles, show assigned and completed Juz.

For Learning Circles, show shared learning progress and meaningful participation.

Make progress-sharing expectations clear when joining.

Allow appropriate privacy controls.

Do not expose private notes, intentions, individual mistakes or unrelated learning records.

Do not introduce public spiritual rankings.

Keep existing Redis-backed membership and authorisation protections.

## 15. Human-readable language

Use clear, neutral English understandable by an international audience.

Examples:

Sabaq → New memorisation.

Sabqi → Recent revision.

Manzil → Older memorisation.

Mutashabihat → Similar verses.

SM-2 → Recommended revision.

Mistake Recovery → Practise difficult verses.

First Words → Give me a hint.

Traditional terminology may remain in optional explanatory information.

Remove developer-facing terms from ordinary UI.

Avoid exaggerated marketing language and unnecessary instructional paragraphs.

## 16. Typography

Evaluate Overused Grotesk as the primary English interface typeface.

Official source:
https://github.com/RandomMaerks/Overused-Grotesk

Use the official variable WOFF2 font and preserve its SIL Open Font License.

Prefer self-hosting through the existing Next.js font architecture.

Check glyph coverage, readability, loading performance and layout shifts.

Use restrained font weights and a clear hierarchy.

Preserve authentic Uthmani and IndoPak Quran fonts.

Do not substitute a Latin interface font for Quran Arabic.

Preserve the current approved colour palettes.

## 17. Engineering boundaries

Before implementing, audit the current source code and identify reusable functionality.

Preserve:

- Existing Quran Foundation integrations.
- Quran ID authentication.
- Learning records.
- SM-2 scheduling.
- Revision records.
- Personal goals.
- Memory Lab.
- Oasis activity and forest history.
- Circles.
- Feedback.
- Existing production deployment.

Do not introduce competing data stores or destructive migrations.

Work on a separate branch.

Reuse current components and learning engines wherever feasible.

## 18. Implementation sequence

First, perform a focused read-only audit.

Then propose small implementation checkpoints for:

A. Simplified first visit, Today and navigation.

B. Shared portion selector and unified Hifz workspace.

C. Listen, Repeat, Recall and cumulative memorisation.

D. Optional personal revision plans.

E. Integrated visual Dhikr watering.

F. Circle member progress, copy and typography.

Do not begin all checkpoints concurrently.

Identify which changes are straightforward UI consolidation and which require new learning logic.

Return the implementation plan, risks and reusable components before modifying code.

## 19. Acceptance criteria

A completely new user can begin memorising without completing a questionnaire.

Users can choose any Quran portion.

Users understand the next learning action without external explanation.

Memorisation and revision are clearly separated but easily accessible.

Learners can stop and return at their own pace.

Consecutive ayah connections are supported.

Personal revision routines and automatic review schedules coexist correctly.

Dhikr watering is visually connected to today's tree.

Circle members can see authorised shared progress.

No existing learning or forest history is lost.

Test complete journeys with real users, not only automated component checks.

The final objective is an experience that feels simple, human and peaceful.