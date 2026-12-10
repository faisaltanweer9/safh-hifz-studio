# Antigravity — Phase 2B.2 implementation contract
Read approved Volume 01 docs and these two addenda. Merge references into existing AGENTS/design roadmap without replacing existing documentation. Preserve current work and checkpoint. Do not begin until security migration is reviewed, merged safely and Phase 2B.1 shell is verified. Report blockers rather than bypassing them.

1. Inspect existing Hifz and exam engines and map reusable functionality. Report gaps and proposed minimal changes.
2. Implement approved Hifz workspace, dock, inspector, focus and feature parity first.
3. Implement guided session and honest assessment metadata. Reuse existing sequence/next-ayah/Mutashabihat exercises where suitable. Add shared exercise contract; do not redesign full Memory Lab yet. Prioritise a small working end-to-end learning loop over many unfinished exercises.
4. Verify existing data compatibility, no duplicate review/Oasis events, authentic Quran text and audio, both scripts, long ayahs, RTL, hidden answers, accessibility, reduced motion and playback continuity.
5. Test 1440x900, 1280x800, 1024x768, 768x1024, 390x844, 360x800 in both themes. No overflow or global clipping workaround. Run lint, tsc, tests, build, smoke config/routes and SDK status. Report authenticated/Redis checks as unverified if unavailable.
6. Return changed files, actual tests and screenshots of independent/guided/focus/inspector/audio/recall/summary, remaining gaps, deviations, Git checkpoint. Stop for review before Volume 03. No unrelated framework or visual changes.
