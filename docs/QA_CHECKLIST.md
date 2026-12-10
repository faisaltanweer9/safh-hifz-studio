# QA and release acceptance (Status: APPROVED — v1.0)
- [ ] Post-rollback baseline verified and checkpointed; no secrets or .safh-data staged.
- [ ] npm run lint; npx tsc --noEmit; npm test; npm run build; npm run smoke:config; npm run smoke:routes; npm run sdk:status. Do not run dev and build concurrently against same .next cache.
- [ ] Desktop 1440x900,1280x800; tablet 1024x768,768x1024; mobile 390x844,360x800. Both themes, every existing route; scrollWidth <= innerWidth, no hydration errors, report actual network failures.
- [ ] Contrast, keyboard focus, native controls, accessible names, aria-current, dialog focus trap/restore, Escape, 44px mobile targets, reduced motion, RTL, 200% zoom.
- [ ] Navigation links work; no fake Today/search/stats; focus mode preserves audio/ayah/recall state; mobile safe areas and audio dock do not overlap.
- [ ] Both Quran scripts and font sizes, diacritics, translations, audio/loop/WBW, Tafsir/Hadith/Q&A/Qiraat, SM-2 rating and analytics remain intact.
- [ ] All four exam modes; no pre-answer key spoiler; voice limitation clearly stated; Oasis symbolic wording and PNG 1080x1350; rooms/Khatam cross-device sync.
- [ ] SDK server imports only server-side; PKCE, callback, refresh, OIDC logout and httpOnly cookies intact; no token exposure. Production Redis and OAuth separately verified or explicitly blocked.
- [ ] No generic card grids, decorative green/gold, random UI gradients; Celestial artwork exception only. Screenshot desktop/tablet/mobile and both themes. Report deviations and blockers; stop for owner review.
