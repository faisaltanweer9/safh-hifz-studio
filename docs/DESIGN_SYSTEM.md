# Master design system v1.0 — approved
## Semantic palette
| Token | Midnight | Parchment |
|---|---|---|
| navigation | #0D0F15 | #F1EDE5 |
| canvas | #10121C | #FAF7F2 |
| surface | #181B28 | #FFFCF7 |
| elevated | #222636 | #EAE6DE |
| selected | #343B50 | derive and contrast-test |
| accent | #A7B5F5 | #43519E |
| accent-hover | #BCC7FF | derive and contrast-test |
| accent-ink | #10121C | #FFFFFF |
| text | #E5E7F0 | #242633 |
| muted | #A3A9BC | #626574 |
| success | #7CD4B2 | contrast-test |
| review | #E9BA72 | contrast-test |
| mistake | #EE8B8B | contrast-test |
Dark decorative border rgba(229,231,240,.09); interactive boundaries independently meet contrast requirements. Celestial artwork only: #343D70 twilight, #839BA9 foliage, #D8DDF4 moonlight. Dark default for new users; preserve stored preferences. No hardcoded component colours except artwork. Test WCAG 2.2 AA (4.5:1 normal text, 3:1 large text and relevant control boundaries).
## Typography
Geist interface; Instrument Serif selective Today/Oasis display; existing Plus Jakarta Sans fallback if build blocked. Preserve authentic self-hosted Uthmani and Indo-Pak fonts and user sizing. Noto Naskh Arabic for non-Mushaf Arabic where appropriate. Display 40–48px/400; page 28–32px/500–600; section 20px/500; component 16px/500–600; body 14–16px/400; nav 14px/500; metadata 12–13px. Quran 32–48px initial range, adjustable, script-specific line height and diacritic clearance. Tabular numerals for metrics.
## Components
Spacing 4,8,12,16,24,32,48,64px. Standard buttons 36–40px, primary 44–48px, inputs 40–44px, segmented controls 36–44px, nav 36–40px desktop. Mobile targets >=44px. Button radius 8px, panel 12px, menu 10px, dialog 16px, tooltip 6px. Hairline borders; shadows only floating surfaces. Lucide 16/20/24px, stroke 1.5–1.75. Primary solid accent with contrasting ink; secondary outlined; tertiary quiet. Define hover, active, focus, disabled, loading, empty and error states. Disabled actions visibly distinct; loading preserves dimensions. No colour-only feedback. Prefer native controls.
