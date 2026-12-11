# SAFH — Volume 07: Public Beta & User Experience Research

**Status:** Approved for implementation  
**Access:** Public, guest-friendly  
**Feedback:** Hybrid  
**Research methodology:** SUS, SEQ, observed task testing and qualitative feedback  
**Administration:** Integrated protected research dashboard  
**Priority:** Production readiness and Buildathon validation

## 1. Implementation authority

Read AGENTS.md, the approved design documentation and Volumes 01–06.

Inspect the latest verified repository checkpoint.

This phase is not a major product redesign.

Preserve all working Hifz Studio, Memory Lab, Jannah Oasis, Today, Personal Progress and Circles functionality.

Prioritise production reliability and genuine user testing.

## 2. Initial audit

Before implementation, inspect:

- Current Git branch and remote state.
- Production deployment configuration.
- Existing Redis adapter.
- Authentication and session handling.
- API authorisation.
- Environment variable requirements.
- Existing privacy and feedback functionality.
- Dependency security audit.
- Production readiness of Volumes 01–06.

Report blockers, reusable infrastructure and estimated implementation effort.

Do not expose environment variable values or credentials.

## 3. Beta deployment

Prepare a stable Vercel Early Access deployment from a verified commit.

Keep active development changes separate from the stable beta release.

Provide a rollback checkpoint.

Use the existing Redis persistence infrastructure.

Verify Quran Foundation production Content APIs and Quran ID authentication where enabled.

Ensure callback URLs exactly match the registered deployment URL.

Do not silently fall back to ephemeral filesystem or process-memory persistence for production community or feedback data.

Disable unavailable optional features honestly.

## 4. Early Access introduction

Implement `/beta`.

Heading:

“A little closer to the Quran, every day.”

Explain the four core experiences:

- Quran learning and memorisation.
- Memory practice and revision.
- Daily botanical growth.
- Cooperative Quran journeys.

Primary CTA: Explore Safh.

Open `/today`.

Guest exploration must not require account creation.

Use the approved editorial design system.

Provide a subtle Early Access indicator.

Include a privacy notice and feedback entry.

Do not introduce intrusive onboarding, automatic feedback popups or interruptions during Quran reading.

## 5. Feedback routes

Implement:

- `/feedback`
- `/feedback/research`
- `/feedback/thanks`
- `/admin/feedback`
- Appropriate server-side feedback APIs.

Reuse existing application infrastructure and components.

The quick feedback experience should take approximately one to two minutes.

The detailed research questionnaire must remain optional.

## 6. Quick feedback questionnaire

Collect:

1. Learner type.
2. Device category.
3. Overall satisfaction, 1–5.
4. Features actually explored.
5. Most valuable feature.
6. Difficulties encountered.
7. Likelihood of using Safh again, five-point scale.
8. Most important improvement suggestion.

Allow optional bug reports.

Optional contact information may be collected only with explicit permission for follow-up.

Do not require contact details to submit feedback.

Use clear field validation and accessible controls.

## 7. Research consent

Explain:

- Participation is voluntary.
- Feedback is used to improve Safh.
- Anonymised aggregate results may be included in the Buildathon presentation.
- Contact details are optional.
- Participants may skip optional questions.
- Private Quran learning records are not collected as research responses.

Recruit adults aged 18 and above for this initial research round.

Record consent version and submission timestamp.

Do not preselect consent checkboxes.

Provide an appropriate contact or withdrawal mechanism.

Do not introduce hidden analytics, device fingerprinting or session recording.

## 8. System Usability Scale

Implement the following ten standard SUS statements in their original order:

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

Use a five-point agreement scale:

1 — Strongly disagree  
2 — Disagree  
3 — Neither agree nor disagree  
4 — Agree  
5 — Strongly agree

Require all ten responses before calculating an individual SUS score.

Scoring:

- Odd-numbered items: response minus one.
- Even-numbered items: five minus response.
- Sum adjusted responses and multiply by 2.5.

The result is a score from 0 to 100, not a percentage.

Do not display participant SUS scores during testing.

Do not combine custom feature questions with SUS.

## 9. Feature-specific research

Provide optional five-point agreement statements covering:

- Today guidance.
- Hifz control clarity.
- Memory Lab usefulness.
- Daily tree comprehension.
- Daily tree motivation.
- Dhikr interaction clarity.
- Circles comprehension.
- Personal Progress comprehension.
- Visual calmness.
- Application responsiveness.

Include Not applicable / Not used.

Exclude those responses from feature-specific numerical averages.

## 10. Observed usability research

Support manual researcher entry for observed tasks.

Task IDs:

- T01: Find and open Surah Al-Mulk, Ayah 1.
- T02: Use ayah recall mode.
- T03: Complete a Memory Lab exercise.
- T04: Find today's tree and explain its growth.
- T05: Complete a Dhikr counter cycle.
- T06: Find Personal Progress.
- T07: Join a test circle and claim a Juz.

Record:

- Pseudonymous participant ID.
- Task ID.
- Build version.
- Research round.
- Independent, assisted, failed or not attempted.
- Completion duration.
- Single Ease Question score.
- Observed difficulties.
- Researcher notes.

SEQ wording:

“Overall, how difficult or easy was the task to complete?”

Use a seven-point scale from Very difficult to Very easy.

Do not fabricate task outcomes from general browsing activity.

## 11. Feedback data model

Inspect existing storage conventions before defining schemas.

Suggested response fields:

- responseId
- participantId
- schemaVersion
- buildVersion
- researchRound
- createdAt
- consentVersion
- consentAccepted
- adultConfirmed
- learnerType
- deviceCategory
- overallSatisfaction
- exploredFeatures
- mostValuableFeature
- difficultyDescription
- returnIntention
- improvementSuggestion
- optionalBugReport
- optionalContactPermission
- optionalContactDetails
- susResponses
- featureRatings

Keep observed task records separate.

Keep issue-tracking records separate.

Do not store Quran notes, private intentions, voice recordings, authentication tokens or personal memorisation histories in feedback records.

Use a documented retention policy.

## 12. Submission API

Implement validated server-side submission.

Requirements:

- Validate all input types, lengths and allowed values.
- Require explicit consent for research submissions.
- Reject malformed payloads.
- Limit request size.
- Rate-limit abusive submissions.
- Use stable submission identifiers or idempotency keys.
- Prevent accidental duplicate submissions.
- Store responses durably in Redis.
- Return clear success and failure states.
- Never show successful submission when persistence failed.

Use a privacy-conscious rate-limiting mechanism.

Do not permanently retain raw IP addresses solely for research.

## 13. Protected administration

Implement `/admin/feedback`.

Use server-side administrator authentication and authorisation.

Do not rely on a hidden URL, client-side password or frontend-only checks.

Use existing authenticated infrastructure if it supports secure administrator access.

Otherwise propose a minimal secure approach before implementation.

Protect all administrator API endpoints.

Never expose contact information through public APIs.

Dashboard sections:

- Response overview.
- Feature exploration.
- Satisfaction distribution.
- SUS results.
- SEQ results.
- Observed task completion.
- Reported issues.
- Qualitative responses.
- Research round comparison.

Show valid sample sizes alongside calculated metrics.

Display unavailable metrics honestly.

No fabricated data.

## 14. Research calculations

Calculate:

- Unique participant count where pseudonymous IDs support it.
- Total feedback submissions.
- Complete SUS response count.
- Mean and median SUS.
- Mean SEQ per task.
- Independent task completion rate.
- Assisted completion rate.
- Failed task rate.
- Median task completion time.
- Return intention distribution.
- Feature exploration counts.
- Feature-specific ratings.

Exclude unattempted tasks from completion denominators.

Keep independent and assisted completion distinct.

Do not describe return intention as actual retention.

Do not claim memorisation effectiveness from a short usability study.

## 15. Issue tracking

Support:

- P0 Critical.
- P1 Major.
- P2 Minor.
- P3 Enhancement.

Issue statuses:

- Open.
- Investigating.
- Resolved.
- Deferred.

Associate issues with relevant features and build versions.

Allow grouping of duplicate reports.

Prioritise Quran accuracy, privacy, security, data integrity and task-blocking issues.

## 16. CSV export

Provide administrator-only CSV exports for:

- Feedback responses.
- SUS responses and calculated scores.
- Observed usability tasks.
- Issue tracker.

Exclude contact details from anonymised exports by default.

Protect CSV exports against spreadsheet formula injection.

Preserve build versions and research rounds.

## 17. Visual design

Use the approved Midnight Sanctuary and Parchment Daylight tokens.

Use Geist for interface text and Instrument Serif for selected editorial headings.

Maintain a calm, minimal feedback experience.

Use flat sections, restrained borders and clear labels.

The research dashboard should be functional rather than decorative.

Reuse existing chart utilities or lightweight SVG.

Do not install unnecessary charting or dashboard frameworks.

## 18. Accessibility

Meet WCAG 2.2 AA requirements.

Ensure:

- Keyboard-accessible questionnaires.
- Semantic field labels.
- Accessible radio groups.
- Clear validation messages.
- Visible focus states.
- Adequate touch targets.
- Both supported themes.
- Reduced-motion support.
- Responsive administration tables.

## 19. Privacy and security

Do not expose private circle information.

Do not collect religious activity beyond voluntarily submitted research responses.

Keep feedback data separate from personal Quran learning data.

Avoid logging response bodies containing contact details.

Provide a concise privacy notice.

Define a reasonable retention period and deletion mechanism.

Protect research exports and administrator access.

Prevent public indexing of administrative routes.

## 20. Acceptance testing

Verify:

- Guest opens beta landing page.
- Guest enters Today.
- Quick feedback submits successfully.
- Optional fields can be skipped.
- Missing consent prevents research submission.
- Invalid payloads are rejected.
- Duplicate requests do not create unintended records.
- Redis failure produces an honest error.
- SUS scoring passes known test cases.
- Incomplete SUS responses are excluded.
- SEQ calculations are correct.
- Task completion denominators are correct.
- Unauthorised administrator access is rejected.
- CSV export works securely.
- Feedback persists across application restarts.
- Both themes work.
- Mobile and desktop layouts work.
- Existing Quran functionality remains unaffected.

Run existing TypeScript, lint, unit test, build, configuration smoke test, route smoke test and Quran SDK checks.

Perform production smoke testing before recruitment.

## 21. Implementation priorities

P0:

- Stable deployment.
- Redis persistence.
- Production security.
- Quick feedback.
- Consent.
- Protected feedback access.

P1:

- SUS questionnaire.
- Research dashboard.
- CSV export.
- Manual observed-task entry.

P2:

- Advanced filters.
- Issue grouping.
- Research round comparisons.
- Additional visual refinements.

If the integrated dashboard threatens the beta launch, implement a minimal protected response list and CSV export first.

Do not delay real-user testing for decorative administration features.

## 22. Final deliverables

Return:

1. Implementation summary.
2. Changed files.
3. Data schemas.
4. Privacy and security decisions.
5. Test results.
6. Deployment URL, if successfully deployed.
7. Administrator access instructions without exposing secrets.
8. Required manual configuration steps.
9. Remaining blockers.
10. Commit hashes.
11. Production readiness assessment.

Stop for approval before expanding the scope.

After the beta launches, enter feature freeze. Only critical fixes, usability improvements and submission-related work are permitted.