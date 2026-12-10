# Antigravity — Phase 2B.3 implementation contract
Wait for owner approval and Hifz/security verification. Read AGENTS.md, approved foundation and Volume 02, then docs/MEMORY_LAB_V1.md and docs/MEMORY_ENGINE_V1.md. Preserve existing feature branch and checkpoint; inspect current implementation before edits. Do not replace README or prior docs. Reference image is visual guidance only; textual specs prevail.

1. Inventory existing SafhExamView, exam generation, learning store, audio and Hifz exercise integration. Reuse existing contracts; report conflicts before changing persistence.
2. Implement /exam practice home and immersive session shell, responsive footer, feedback and completion. Fix zero-attempt accuracy.
3. Adapt existing drills to shared question/attempt interface. Prioritise Verse Builder, Next Ayah, Mutashabihat, Listen & Select, Missing Words, Mistake Recovery and mixed session. Preserve speech fallback and all working legacy features. P1 only if time remains.
4. Implement deterministic adaptive selection and idempotent mistake tracking; no recognition-to-mastery writeback. Preserve Quran Foundation auth, content and audio; no fabricated text.
5. Verify both themes, all six viewports, keyboard/RTL/reduced motion, loading/error/empty states, session exit/resume, actual audio playback, no overlap, no answer spoilers. Run lint, tsc, tests, build, smoke:config, smoke:routes, sdk:status using current scripts. Report unavailable checks honestly. Verify Redis/auth sync where configured; no secrets in logs.
6. Return screenshots of home, each P0 drill, incorrect/correct feedback, completion, mobile, both themes; test outputs, changed files, deviations, blockers and Git checkpoint. Stop for approval. Do not redesign Oasis/Circles or perform dependency migration in this phase.

Deadline constraint: prioritise existing working drills + coherent session + mistake recovery over incomplete feature breadth. No public deployment with unresolved production security blockers. No claims of verified functionality without tests.
