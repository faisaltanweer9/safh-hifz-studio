# SAFH — VOLUME 08 MASTER PRODUCT EXPERIENCE SPECIFICATION

## Final UX Consolidation, Mobile Experience & Quran Learning Workflow

### Implementation authority

This document consolidates and supersedes conflicting previous Volume 08 UX amendments.

Read AGENTS.md, approved creative direction, design system, Volumes 01–07, current Volume 08 implementation and existing audit reports.

Do not restart work already completed successfully.

Inspect the current feature branch and identify which requirements are implemented, partially implemented or missing.

Preserve existing production deployment until release approval.

The objective is not to provide users with more tools. The objective is to guide them through a coherent Quran learning journey.

## 1. Product philosophy

Safh should help users:

- Understand what to learn.
- Memorise new Quran.
- Revise previously memorised Quran.
- Test their recall.
- Maintain meaningful consistency.
- Understand their learning progress.
- Learn cooperatively.

Every screen should communicate:

1. What am I doing?
2. How do I do it?
3. What should I do next?

Design for beginners, experienced Hifz students, Huffaz and ordinary Quran readers.

Do not assume all users understand Hifz terminology, scheduling algorithms or internal application architecture.

## 2. Implementation boundaries

Preserve:

- Quran Foundation APIs.
- Quran ID OAuth and PKCE.
- Redis-backed production functionality.
- Authentic Quran scripts.
- Existing audio and knowledge integrations.
- Canonical Hifz records.
- Existing SM-2 scheduling engine.
- Memory Lab attempts and mistake records.
- Unified Oasis daily activity engine.
- Botanical canvas renderer.
- Existing forests and Dhikr records.
- Circles.
- Public beta feedback and administration.

Do not introduce competing stores, scheduling engines or reward systems.

Do not introduce a new UI framework, state-management library, database or animation library.

Do not perform destructive migrations.

## 3. Information architecture

Canonical feature ownership:

Today:
- Daily learning plan.
- Resume learning.
- Contextual revision and practice entry.
- Compact botanical preview.
- Compact progress summary.

Hifz Studio:
- New memorisation.
- Free Quran study.
- Guided memorisation.
- Audio, meaning and Quran insights.

Revision Studio:
- Due reviews.
- Sabqi and Manzil.
- Weak portions.
- Custom revision.
- Previously memorised inventory.

Memory Lab:
- Recall and recognition exercises.
- Mistake recovery.
- Assessment and feedback.

Jannah Oasis:
- Today's Tree and integrated Dhikr.
- My Forest.
- Journey.

Personal Progress:
- Full Quran and 30-Juz coverage.
- Retention.
- Learning activity.
- Consistency.
- Memory performance.

Circles:
- Private learning and Khatam circles.

Library:
- Bookmarks, collections and notes.

Settings:
- Account, appearance, learning, Quran preferences, storage and privacy.

Relocate features to their canonical homes rather than duplicating functionality.

## 4. Routing

Use:

- `/` — Today.
- `/hifz` — Hifz Studio.
- `/revision` — Revision Studio.
- Existing Memory Lab route.
- `/oasis` — Jannah Oasis.
- `/circles` — Circles.
- `/progress` — Personal Progress.
- `/settings` — Settings.

Preserve `/today` and all existing valid Quran deep links.

Preserve chapter and verse query parameters, bookmarks, reading position and browser navigation.

Preserve legacy Oasis analytics links by routing to Personal Progress.

Legacy Dhikr links should open Today's Tree and focus the integrated Dhikr section.

Do not expose incomplete routes in production navigation.

## 5. First-time experience

Provide optional, skippable onboarding.

Ask the user:

- Primary learning objective.
- Preferred daily duration.
- Optional previously memorised portions.

Use existing canonical preference storage.

Do not require an account.

Do not repeatedly display onboarding.

Do not fabricate resume information for new users.

A default Surah is a suggested starting point, not evidence of a previous session.

Show Start Learning for new users and Continue Learning for genuine returning users.

## 6. Today redesign

Desktop may retain a balanced two-column layout.

Mobile must use a compact, vertically prioritised daily agenda.

Recommended hierarchy:

1. Short greeting.
2. Primary learning or revision action.
3. Today's plan.
4. Compact tree preview.
5. Compact progress summary.

Remove long introductory technical explanations.

Move learner profile, custom duration and planning settings into an Adjust Plan interface.

Provide accessible custom duration controls with units.

Replace task cards with compact, readable task rows.

Remove permanently visible reorder, skip and completion controls from every task.

Keep secondary controls inside edit mode or contextual menus.

Use task-specific labels such as Start, Continue and Revise.

Automatically recognise completed tasks from matching canonical activity where reliable.

Manual completion must not create fabricated learning records, retention or rewards.

Avoid multiple competing primary actions.

Do not stack three separate oversized statistic cards on mobile.

## 7. Hifz Studio

Support two distinct experiences:

A. Guided memorisation.
B. Free study.

Free study should preserve the existing Quran canvas, authentic fonts, verse navigation, audio, Tafsir, translations, bookmarks and advanced learning tools.

Guided memorisation should lead users through:

Listen → Understand → Memorise → Recall → Check → Retain.

Provide clear stage instructions.

Provide meaningful stage progress.

Use one dominant action per stage.

Allow optional stages to be skipped appropriately.

Allow a user to choose Surah, starting ayah, ending ayah and applicable repetition preferences.

Reuse existing Guided Practice functionality.

Do not build a second Hifz learning engine.

Make recall modes understandable:

- Study: complete verse visible.
- First Words: opening-word assistance.
- Masked: selected words hidden.
- Full Recall: no visible answer.

Preserve authentic Quran text and verse references.

Do not animate Quran text.

## 8. Recall assessment and grading

Replace permanently visible unexplained grading buttons with contextual assessment.

Before grading:

1. Ask the learner to attempt recall.
2. Track whether hints or answer exposure occurred.
3. Reveal the original text for comparison.
4. Ask the learner to assess their actual recall.
5. Calculate the next review using the existing scheduling engine.

Use four clearly understandable choices:

Again:
I couldn't recall the ayah.

Hard:
I recalled it with difficulty.

Good:
I recalled it correctly.

Easy:
I recalled it confidently.

Verify the correct mapping between Easy and the existing highest self-assessment rating.

Preserve historical scheduling records and enum compatibility.

Do not automatically increase the underlying scheduling grade simply because the UI label changes.

Use a responsive 2×2 layout on narrow screens, or four clear choices in a row where space permits.

Include semantic icons, descriptions and restrained status accents.

Do not rely on colour alone.

Provide confirmation feedback and the next scheduled review date.

Do not treat:

- Visible-text study as independent recall.
- Recognition as memorisation.
- Assisted recall as unaided recall.
- Self-assessment as external verification.
- A single successful recall as permanent mastery.

Distinguish answer reveal after recall from hints used during recall.

Preserve canonical attempt identity and idempotency.

## 9. Revision Studio

Reuse existing Hifz scheduling, Quran canvas, audio, masking and assessment logic.

Provide:

- Start today's revision.
- Due-review queue.
- Recent memorisation (Sabqi).
- Long-term revision (Manzil).
- Weak portions.
- Custom Quran portion.
- Mistake recovery entry.
- Previously memorised Quran inventory.

Document configurable recent and long-term revision definitions.

Support individual ayah sessions and consecutive Quran portion sessions.

Allow Juz, Surah and ayah-range selection where supported by authoritative metadata.

Do not require individual grading of every ayah in long-form revision sessions; where portion-level assessment is supported, store it honestly as portion-level self-assessment.

Do not fabricate per-ayah success.

Allow existing Huffaz to declare memorised portions.

Store self-reported memorisation separately from independently assessed retention.

Generate manageable sessions based on daily capacity.

Do not generate thousands of immediately overdue reviews when a user declares all 30 Juz.

Preserve existing legitimate review history.

Integrate genuine revision completion with the existing Oasis engine.

## 10. Quran coverage and heatmaps

Remove Quran heatmap functionality from Jannah Oasis.

Personal Progress is the canonical home of:

- Quran coverage.
- 30-Juz heatmap.
- 114-Surah progress.
- Retention and revision coverage.

Hifz Studio should provide current Surah progress and a contextual Quran coverage link.

Revision Studio should provide a memorised inventory and contextual revision coverage link.

Reuse existing canonical selectors.

Do not duplicate the heatmap engine.

Distinguish self-reported memorisation, studied verses, assisted recall, independent recall and retained verses.

Preserve legacy analytics links.

## 11. Memory Lab

Preserve the eight existing exercise types.

Organise them into clear learning objectives:

Recall and reconstruction:
- Verse Builder.
- Missing Words.
- Recite from Memory.

Recognition and listening:
- Listen and Select.
- Identify Surah.

Connections and precision:
- Next Ayah.
- Mutashabihat.

Personal improvement:
- Mistake Recovery.

Prioritise a clear Daily Practice action.

Select exercise scope from actual learning history or user-selected Quran portions.

Do not classify unassessed verses as weak.

Remove technical labels such as P0 drills.

Provide actionable feedback and session summaries.

Recommend appropriate follow-up revision.

Do not present speech matching as certified Quran recitation or Tajweed assessment.

Distinguish genuine Mutashabihat from adjacent-ayah transition exercises.

## 12. Jannah Oasis consolidation

Use exactly three main views:

- Today's Tree.
- My Forest.
- Journey.

Remove Dhikr as a separate primary tab.

Integrate Dhikr into Today's Tree.

The tree is the visual centre of the experience.

Show compact growth progress and relevant activity actions.

Move detailed contribution counts, private intention editing and streak freeze explanations into contextual disclosure.

Remove redundant counters and reward formulas from the primary screen.

Preserve all existing daily growth rules.

One day.
One seed.
One completed tree.

## 13. Integrated Dhikr

Place the Dhikr selector and counter near the daily tree.

Desktop:
Use an adjacent or closely integrated counter panel.

Mobile:
Keep the tree visible or readily accessible while counting, without requiring excessive scrolling.

Provide:

- Compact phrase selector.
- Authentic Arabic.
- Transliteration.
- Optional translation and reference.
- Accessible tap counter.
- Undo.
- Current cycle progress.
- Continued counting after daily tree completion.

Provide immediate visual feedback for every tap.

On completing an eligible cycle, use the canonical activity engine to award growth.

Animate an appropriate watering ripple or droplet when the engine confirms growth.

Do not animate a rewarded drop on every individual tap.

Do not introduce independent reward calculations.

Preserve per-phrase counts and existing history according to the established data model.

Do not lose counting progress when switching phrases or navigating.

Respect reduced motion.

## 14. Religious content integrity

Review all Quran and Hadith references used by Dhikr, tree descriptions, species names and learning exercises.

Verify specific phrase, count, context and source.

Distinguish app-defined counting cycles from authenticated religious recommendations.

Remove unsupported religious count claims.

Do not present symbolic artwork as an authentic representation of Jannah.

Use neutral botanical species names where needed.

Use species-independent growth stage names from Seed through Fully Grown.

Preserve the assigned species throughout growth.

Keep religious references accurate and accessible without overwhelming the primary interface.

Report unresolved content questions and remove unsupported claims until verified.

## 15. Forest and Journey

My Forest should contain historical completed trees, not today's duplicate tree.

Preserve the existing forest renderer.

Provide optional tree inspection, fullscreen and botanical collection.

Avoid permanently displaying fifteen text-heavy species cards.

Use conditional empty-state wording.

Journey should contain:

- Completed tree history.
- Growth calendar.
- Activity streak.
- Freeze history.
- Milestones.
- Optional poster.

Do not display Quran coverage inside Journey.

Keep calendar month and weekday context understandable.

Do not describe device-local forests as permanently cloud-preserved.

## 16. Mobile-first application shell

Design narrow-screen experiences independently.

Do not merely stack all desktop panels vertically.

Use approximately:

- 52–56px application header.
- 16px horizontal content padding.
- 60–64px bottom navigation plus safe area.
- Compact audio dock of approximately 56–64px when collapsed.
- Accessible touch targets of at least 44px where practical.

Use responsive typography.

Prevent horizontal overflow.

Do not hide overflow globally as a substitute for fixing layout problems.

Use dynamic viewport sizing and safe-area insets.

Prevent fixed controls from covering Quran text, grading controls, translations or buttons.

## 17. Navigation

Desktop groups:

Today.

Learning:
- Hifz Studio.
- Revision Studio.
- Memory Lab.

Growth:
- Jannah Oasis.
- Circles.

Personal:
- Progress.
- Library.
- Goals.
- Reflections.
- Settings.

Provide a discoverable Share Feedback action.

Mobile primary navigation:

Today / Learn / Revise / Oasis / More.

Memory Lab must remain easily discoverable from Today, Learn and Revise, and accessible through More.

Avoid a redundant hamburger menu and More menu.

Use clear active-route indicators.

Preserve visible keyboard focus.

Reduce excessive sidebar spacing.

Keep essential account actions accessible without unnecessary scrolling.

## 18. Focus and audio

Display Focus only in meaningful learning or sanctuary contexts.

During an active guided memorisation or revision session, allow a focused layout that temporarily hides ordinary navigation.

Provide an obvious exit.

Preserve current Quran portion, recall state, audio and session progress.

Use one persistent audio controller.

On mobile, use a compact collapsed audio dock with expandable controls.

Reserve sufficient layout space for the dock and bottom navigation.

Handle loading, unavailable duration, playback errors and retries honestly.

Do not show misleading 0:00 duration when the audio is still loading.

Do not autoplay audio on resume.

## 19. Footer

Implement a sticky-footer layout, not a permanently fixed footer.

On short pages, the footer should sit at the bottom of the available viewport.

On long pages, it should follow content naturally.

Adapt the existing shell using flexible content sizing and appropriate viewport-height handling.

Avoid nested full-height containers that introduce double scrolling.

Do not cover content or place the footer over the audio dock or bottom navigation.

On mobile, keep the footer in the scrollable content with appropriate bottom clearance.

Preserve required Quran Foundation attribution.

## 20. Circles

Preserve private and cooperative Circles.

Remove redundant Create and Join actions.

Provide clear explanations of Learning and Khatam Circles.

Prioritise actual assignments and shared goals.

Verify cross-device persistence and access permissions.

Do not introduce public rankings or new social networking functionality.

## 21. Personal Progress

Use natural learning terminology.

Present:

- Ayahs studied.
- Previously memorised portions.
- Independently recalled verses where evidence exists.
- Retention based on review history.
- Due reviews.
- Quran listening.
- Activity streak.

Use compact charts with clear units.

Avoid large empty charts and unnecessary statistic cards.

Do not expose internal algorithms as user-facing labels.

Use honest empty states.

No fabricated learning or mastery percentages.

## 22. Settings and sync

Replace ordinary OAuth diagnostics with user-facing settings.

Allow guest access to local preferences.

Provide functional account, appearance, Quran, learning, revision, storage, privacy, feedback and support settings.

Remove unnecessary raw token claims and private identifiers from ordinary UI and client responses.

Restrict diagnostics appropriately.

Clearly distinguish Quran ID connection from successful sync.

Explain which resources are synced and which remain local to the device.

Preserve account isolation.

Do not undertake an unplanned cloud migration.

## 23. Global visual design

Preserve Midnight Sanctuary and Parchment Daylight.

Preserve Geist, Instrument Serif and authentic Quran fonts.

Apply:

- One dominant primary action per context.
- Consistent spacing and page widths.
- Editorial typography.
- Fewer nested cards.
- Fewer decorative badges.
- Meaningful icons and labels.
- Contextual menus.
- Calm and informative transitions.
- Responsive content hierarchy.

Do not remove accessibility focus states for cosmetic reasons.

Do not add excessive gradients, glass effects or decorative animations.

Do not generate replacement botanical imagery or introduce another renderer.

## 24. Implementation priority

P0 — Release-critical:

- Quran learning and grading integrity.
- Working Revision Studio entry and review sessions.
- Mobile content clipping and obstruction fixes.
- Reliable navigation and deep links.
- Accurate storage and sync claims.
- Religious content integrity.
- Production authentication, persistence and security.

P1 — Essential experience improvements:

- Compact Today layout.
- Guided memorisation instructions.
- Clear grading interaction.
- Integrated Dhikr.
- Quran heatmap relocation.
- Settings refinement.
- Footer layout.
- Simplified navigation.
- Optional onboarding.
- Memory Lab and Circles copy improvements.

P2 — Defer if necessary:

- Further botanical realism.
- Advanced revision calendars.
- Additional animation refinements.
- New analytics.
- Nonessential decorative polish.

Do not delay a safe public beta for P2.

## 25. Acceptance testing

Test complete user journeys, not only individual component rendering.

Required scenarios:

- First-time Quran reader.
- Beginner completing guided memorisation.
- Active Hifz student following a daily plan.
- Hafiz declaring previously memorised portions.
- User completing due revision.
- User recalling independently and with hints.
- User completing Memory Lab practice.
- User recovering from mistakes.
- User growing today's tree through Dhikr.
- User viewing historical forest.
- User joining a private circle.
- User signing in, signing out and switching accounts.
- Guest submitting beta feedback.

Test empty, loading, error and populated states.

Viewport matrix:

- 320×568 stress test.
- 360×800.
- 390×844.
- 430×932.
- 768×1024.
- 1024×768.
- 1280×800.
- 1440×900.

Test both themes, keyboard navigation, reduced motion, browser zoom, real mobile browser scrolling and expanded audio controls.

Verify:

- No unintended horizontal overflow.
- No clipped Arabic text.
- No unreachable controls.
- No bottom navigation overlap.
- Footer positioning.
- Clear grading semantics.
- Correct review scheduling.
- No duplicate learning or growth records.
- No broken deep links.
- No false sync claims.

## 26. Engineering verification

Run existing:

- TypeScript checks.
- ESLint.
- Unit tests.
- Production build.
- Configuration smoke tests.
- Route smoke tests.
- Quran SDK checks.
- Production dependency security audit.

Perform live Redis and Quran ID verification before promoting a release.

Test cross-device community operations.

Do not treat local automated tests as proof of production functionality.

## 27. Reporting and release

First return an implementation status matrix showing which requirements are already completed, which remain, and which should be deferred.

Continue from the current approved checkpoint.

Implement changes in small logical commits.

Return:

- Changes completed.
- Before and after mobile screenshots.
- Before and after desktop screenshots.
- Guided learning and grading demonstration.
- Test results.
- Known limitations.
- Commit hashes.
- Production readiness.

Do not automatically promote the feature branch to production.

Do not repeatedly redesign screens that already satisfy the specification.

Once the essential acceptance criteria pass, stop expanding the application and prepare for public beta testing.

Our final objective:

Safh should guide a person from their first Quran learning session to long-term memorisation and revision, through a calm, understandable and connected experience.