# Devpost gallery: ReportRani

Captured 2 December 2026 from the live site (https://hackathon-girls-who-code.vercel.app) by `scripts/gallery.mjs` (headless Chromium, 1600×900, desktop). Every report shown is a SYNTHETIC sample: a fictional patient with invented numbers. Upload them in this order. Paste each caption into the Devpost image caption field.

| File | Caption |
|---|---|
| `01-first-screen.png` | One tap runs a synthetic sample through the on-device reader; the 3-step box explains how the AI reads, checks and asks. |
| `02-sample-results-pattern.png` | Results for a synthetic report: a summary, a "check every number" reminder, then patterns to discuss with a doctor. Not a diagnosis. |
| `03-doctor-questions.png` | Each result ends with plain-language questions to take to a doctor, plus print/save and clear buttons. |
| `04-check-against-image.png` | Every value shows the exact line it was read from, so you can check it against your paper report. |
| `05-hindi-results.png` | Patterns and doctor questions in Hindi (translation not yet reviewed by a native speaker). |
| `06-confirm-conflicting-readings.png` | When two OCR readings disagree (here created by editing the read text), the app asks you to confirm instead of guessing. |
| `07-privacy-network.png` | Requests recorded by Playwright in one run, with the AI boost off: only the site's own host was contacted. |
| `thumbnail-1x1.png` | (Thumbnail, 1080×1080) ReportRani's pattern card on a phone-width screen. |

Notes
- `07-privacy-network.png` is the only composed image: the real page on the left, and on the right the request list that Playwright recorded during the same run (raw list in `network-log.json`). It stands in for a DevTools screenshot; it is not the app's own UI.
- `06` was produced by editing the "What the reader saw" text so the two readings disagree, the same way the demo video does it. The samples themselves read without conflicts.
- Devpost needs at least one image. If you upload only two, use `02` and `06`.
