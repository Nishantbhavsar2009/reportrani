# SUBMISSION PACKAGE: ReportRani (InnovateHER Hackathon, Girls Who Code)

- **Repo (public):** https://github.com/Nishantbhavsar2009/reportrani
- **Live demo:** https://hackathon-girls-who-code.vercel.app (no login; tap "See it work on a sample report" at the top)
- **Track to select:** Women's Health & Wellness
- **Prize to consider:** Best AI Project (select if the form offers it)
- **Deadline:** Devpost shows 13 Dec 2026, 5:00 PM EST = **Mon 14 Dec 2026, 03:30 IST**. Aim to submit by Sun 13 Dec evening IST.
- **Gallery (upload these; Devpost requires at least one image):** `media/gallery/` has seven 1600×900 PNGs captured from the live site on 2 Dec plus `thumbnail-1x1.png` (1080×1080, use as the project thumbnail). Captions to paste are in `media/gallery/CAPTIONS.md`. Upload in file order (01 to 07); if you upload only two, use `02-sample-results-pattern.png` and `06-confirm-conflicting-readings.png`. Older captures remain in `screenshots/`.
- **Draft video (local only, not committed, never uploaded):** `media/video/draft-demo.mp4` (silent, follows the shot list below), `draft-demo.srt` (the exact lines below, timed to the recording) and `draft-demo-captioned.mp4`. It is a pacing/visual reference to narrate over or to re-record by hand; regenerate with `node scripts/draft-video.mjs && node scripts/video-post.mjs`. Its network shot is an overlay of Playwright's own request log, not DevTools, and it shows no URL bar.
- **Handoff status (4 December 2026):** the live site serves the round-5 build (`index-D2OTFLPb.js`, the same content-hashed bundle a fresh build of `8650232` produces). On 4 Dec `scripts/demo-smoke.mjs` against the live URL passed every layout check (values/source comparison before the pattern, first question, Hindi, keyboard tabs, no mobile overflow) except the two new sticky-header checks, which the local branch `ecc-pass-4dec` fixes. That branch (body-fluid refusal + header fix) is **not deployed**; deploy it before recording. Phone/human reviews and final video remain pending.
- **Recorded video URL:** pending owner recording/upload. The script below is not a completed video.

## Project name
ReportRani: understand your blood report, privately

## Tagline (short description)
A private, on-device blood-report literacy prototype: check the extracted numbers, read an English or Hindi explanation, and take better questions to a clinician. Report images and text are processed locally.

---
## Devpost description (answers to the 6 questions)

### 1. What problem does it solve?
A blood report can say "ferritin: 7" without helping you understand what to ask next. Reports arrive as dense tables of abbreviations, often on paper or WhatsApp, and many women wait days for an appointment or never get an explanation. For context, NFHS-5 (2019-21) found 57.0% of Indian women aged 15-49 anaemic, and thyroid, vitamin D and B12 problems are also common. The usual "paste it into an AI chatbot" route means uploading sensitive health data to someone else's server.

### 2. Why is it important?
Health literacy and privacy both matter most for women who may not have easy access to a doctor's time. Seeing that "ferritin 7 with haemoglobin 9.6" is a pattern worth raising can help someone walk into a consultation prepared. Because report images and text are processed locally, nothing is uploaded; users should still clear the page and close the tab on a shared device. ReportRani is a prototype for understanding and preparing, not for diagnosing, and it has not been clinically validated.

### 3. How does it work?
You photograph or upload a lab report (or pick a built-in synthetic sample, or type values). The page runs OCR locally and extracts each test value. Explicit units control conversion (including supported units written in brackets, like "(mmol/L)"); scientific/multiword units that are not supported and unexplained additional measurements on one row are visibly refused. Oxygen saturation is not treated as an iron test. Printed intervals use their own explicit unit when supplied; unknown units, bounds like "<15", negative or malformed numbers and implausible values are rejected and listed rather than guessed. If the two OCR passes disagree on a number, the app asks you to confirm instead of choosing. Values are compared with cited generic adult bands (WHO 2024 haemoglobin cut-offs incl. pregnancy by trimester, ADA, NCEP/AHA, NIH, MedlinePlus; vitamin D shown with historical 2011 Endocrine Society categories). The app explains each result in English and Hindi, shows the exact line it read each number from, detects patterns for discussion (for example low haemoglobin plus low MCV/ferritin; raised TSH with low Free T4), and generates "questions to ask your doctor". Every result page shows how many of the 24 supported tests were checked and which were not. Not a diagnosis.

### 4. What technologies does it use?
Vite and vanilla JavaScript; tesseract.js for OCR with the engine, worker and language data self-hosted (no CDN); a rule-based parser and a deterministic, reviewable interpretation layer; an optional transformers.js MiniLM sentence-embedding model to match unusual test names; Vercel static hosting with a strict Content-Security-Policy; Node tests for parsing, analysis, UI orchestration, OCR scheduling and model loading, plus Playwright scripts for real browser verification (end-to-end values and network hosts, the one-tap judge path, and an axe-core accessibility audit), which passed against the live site on 2 December in headless desktop Chromium.

### 5. What challenges did you face?
OCR on tables misreads digits and drops decimal points (a Free T3 of 2.9 came back as 29), and an independent review showed our first version could silently pick the wrong reading or "repair" units by magnitude. We rebuilt the parser so units are explicit, conflicts and suspicious decimal loss go to the user for confirmation, and rejected lines stay visible. Medical content is risky for generative models, so explanations are deterministic and sourced and the language model is only used (opt-in) to match test names. Reference ranges and guidelines change (WHO 2024 pregnancy cut-offs, Endocrine Society 2024 vitamin D), so we label historical thresholds. Recognized two-sided and one-sided printed lab intervals are compared separately; generic ranges still drive badges and patterns.

### 6. What's next?
Review of the Hindi text by native speakers and clinicians; more languages (Marathi, Tamil, Bengali); PDF reports; more tests (CRP, kidney, liver, hormones relevant to PCOS); pregnancy-specific ranges; validation with real (consented) reports; an offline-installable PWA; trend tracking that stays on the device.

### Honest limits (include in the write-up)
Not clinically validated; ranges and Hindi text have not been reviewed by a clinician or native speaker. Synthetic-only testing. Historical preliminary developer measurements from 1 December reported 35/35 exact values on the three clean synthetic images after resolution/sample changes; the saved degraded run recorded 91/105 exact, 5 sent to confirmation, 7 missing and 2 silently wrong. A 4 December current-build run on harsher seeded degradations (`evidence/photo-test-current.json`, headless Chromium, synthetic only) gave 82/108 exact, 19 refused, 4 missing, 2 sent to confirmation and 1 silently wrong (MCV 71.4 read as 74). None of these figures is validated accuracy. Users must check every number. Source-image comparison remains available even if no values can be interpreted. Clear removes visible report data and discards late results; in-flight engine work may finish internally. Sample reports are labelled synthetic and are not real patients. Not medical advice.

### AI disclosure
Built with Claude Code and Codex; the team reviewed, directed and tested all code.

---
## Built with (tags)
javascript, vite, tesseract-js, transformers-js, onnx, webassembly, ocr, vercel, playwright, html, css, github, claude-code, codex, client-side-ml, privacy

## Testing instructions for judges
1. Open https://hackathon-girls-who-code.vercel.app (no login).
2. Tap **"See it work on a sample report"** at the top (or click any of the 3 SYNTHETIC reports under "Try a sample"). First use loads the OCR assets; the status shows loading/reading progress. Accepted Hb/ferritin values and units appear beside an open source-image preview before the leading pattern, followed immediately by one clinician question (checked on the live URL on 4 Dec with `scripts/demo-smoke.mjs`).
3. Toggle EN / हिन्दी at top right. Expand "What the reader saw" to see raw OCR text (editable) and "Sources".
4. Try "Upload or photo" with your own image of any lab report with text values, or "Type values".
5. Optional: tick the AI boost box (downloads a ~25 MB model once) and edit the OCR text to use unusual test names, e.g. "Iron Stores Protein 9 ng/mL".
6. Privacy check: open DevTools > Network. You will see the site's own asset requests (page, OCR engine, language data, sample image). With the AI boost unticked, no request goes to any other origin and no report image or text is sent anywhere.
7. Try "Type values" with Hb 10.4 and ferritin 9; then "Clear and start over" (wipes typed values and profile).

---
## Demo video script (internal target 2:30; Devpost recommends 2-3 minutes, not a hard limit)
Record at 1280x800, voice-over in a calm tone, browser zoom 100%. Do not state a processing speed unless you time it on camera. Say whether the OCR engine was already cached. Do not show an empty Network panel as proof; show the real asset requests.

| Time | Shot | Say (exact words) |
|---|---|---|
| 0:00-0:15 | Home page | "A blood report can say 'ferritin: seven' without helping you understand what to ask next. ReportRani is a private blood-report literacy prototype for women in India: check the numbers, read an English or Hindi explanation, and take better questions to a clinician." |
| 0:15-0:45 | Point at the 3-step "How the AI works" box, then tap "See it work on a sample report" (Sample 1 (tag says SYNTHETIC). Show actual progress and timing. State cold/cached only after checking the recording conditions | "This is a synthetic sample: a fictional patient with invented numbers. It goes through the same on-device OCR as a photo. The first use loads the reader; this recording shows the elapsed time on this device." |
| 0:45-1:10 | On the corrected build, show the verification card before the leading pattern. Compare Hb/ferritin values and units with the open source-image preview, then show the first clinician question | "First, verify: haemoglobin nine point six grams per decilitre and ferritin seven nanograms per millilitre match the image. The original source lines are shown too. The app flags anaemia with signs of low iron as a pattern to discuss with a doctor. It is an educational pattern, not a diagnosis, and the survey figure is context from NFHS-5, 2019 to 21." |
| 1:10-1:30 | Click हिन्दी; scroll the pattern card and the doctor questions | "Result explanations and doctor questions are available in Hindi. The translation has not yet been reviewed by a native speaker, and I say so in the write-up." |
| 1:30-1:50 | Open the 'What the reader saw' box, show two disagreeing readings and the confirm card; then enter `Haemoglobin 14.6 g/dL 4.6 g/dL` and show refusal plus editable text. Then open Sources | "Disagreeing readings need confirmation. Two results on the same row are declined until I correct the text. Unsupported units are not guessed, and different tests that look alike, such as non-fasting glucose or active B12, are listed as not interpreted rather than judged against the wrong ranges. Explanations use cited ranges, with vitamin D categories labelled as historical." |
| 1:50-2:10 | Open DevTools Network (AI boost unticked) and show the list; then tick the AI boost box and show the Hugging Face model request | "Here are the real requests: the page, the OCR engine and its language data, and the sample image, all from this site. My report text is not sent anywhere. The optional AI boost downloads a small sentence-embedding model to match unusual test names; I will show one working match." |
| 2:10-2:30 | Home page; GitHub repo page; end on results | "Tested on synthetic reports only and not clinically validated. Built with Claude Code and Codex; the team reviewed, directed and tested all code. ReportRani: understand your report, privately." |

Shot list reminders: show the URL bar; show the SYNTHETIC tag; show one confirmation step; end on the working results. If you demonstrate the optional AI boost, edit the OCR text to include "Serum 25 Hydroxycholecalciferol 18 ng/mL" and "Iron Stores Protein 9 ng/mL" and show both matched, with "Creatinine 0.8 mg/dL" correctly not matched.

---
## Owner checklist (deadline: Mon 14 Dec 2026, 03:30 IST; aim for Sun 13 Dec evening)
- [ ] Register for the hackathon on Devpost (accept the rules) if not done.
- [ ] Re-open the live URL on your phone and click a sample to confirm it works on your network.
- [ ] Verify the corrected delivered build after owner-authorized deployment: exact sample maps, F1–F4, source comparison, Hindi, manual entry, conflicts, reset, pregnancy, optional model, print and real Network panel. Earlier 2 Dec developer browser checks are historical.
- [ ] (Strongly recommended) Have a clinician and a Hindi speaker review the wording (ranges in `src/analytes.js`, patterns in `src/analyze.js`); try the app with 2-3 intended users on the synthetic samples and note what confused them (do not claim results you did not measure).
- [ ] Have a Hindi speaker skim the Hindi strings (in the app and `src/analytes.js`); tell Claude any corrections.
- [ ] Record the 2-3 minute demo video following the script above (watch `media/video/draft-demo-captioned.mp4` first for pacing; either narrate over `draft-demo.mp4` or record your own screen with the URL bar and real DevTools visible); upload to YouTube (public or unlisted) or Vimeo.
- [ ] Create the Devpost project: paste the name, tagline and the 6 answers above; add the "Built with" tags.
- [ ] Select track: Women's Health & Wellness. Tick Best AI Project if offered.
- [ ] Add the repo link, the live URL and the video link; upload the gallery images from `media/gallery/` with the captions in `media/gallery/CAPTIONS.md`, and `thumbnail-1x1.png` as the thumbnail.
- [ ] Confirm the AI-disclosure line is in the description.
- [ ] Press Submit before the deadline (Devpost shows 13 Dec 5:00 PM EST = 14 Dec 03:30 IST).


## Human review protocol (prepared; no sessions conducted)
Use only the existing fictional synthetic reports; do not ask participants to share personal health reports. Aim for 3–5 intended users, one fluent Hindi reviewer and a qualified clinician. These are usability/content sessions, not clinical validation or endorsements. Owner handles recruitment and contact; no outreach has been sent.

For each consenting participant, record only an anonymous session ID, date, device/browser, source/build fingerprint and language. Ask the participant to:
1. Find Hb and ferritin, read their numbers and units aloud, and compare with the image. Note any conversion confusion.
2. Explain the leading pattern in their own words, including that it is not a diagnosis.
3. Find one useful question to ask a clinician without prompting. Record elapsed time from results ready; 30 seconds is a target, not an observed result.
4. Explain what to do with a refused row and an unresolved confirmation, then use Clear.

Record completion unaided/with help/failed, mistaken statements verbatim with consent, misunderstandings, and concrete corrections. Report actual counts with denominators; do not invent a success rate. Keep participant identifiers/contact details out of this repository.

Hindi reviewer: check numbers/units, distinctions among refusal/confirmation/diagnosis, pattern text and clinician questions in context. Clinician: inspect the supported range sources, pregnancy/unknown-trimester rules, SI cut-off-gap wording, printed-range comparison, and whether HbA1c wording needs a contextual caution when iron/anaemia flags coexist. Do not add a corrected glucose estimate or suppress results automatically. No clinician approval is claimed.

Session record template: `anonymous ID | date | device/build | language | number+unit check | pattern comprehension | clinician question/time | refusal/confirmation | observed issue | correction/retest`. Current participant count: **0**; Hindi review: **pending**; clinician review: **pending**.

## Current-build evidence and recording checklist
In a browser-capable environment, build and serve locally, then run `scripts/e2e.mjs`, `scripts/demo-smoke.mjs`, `scripts/a11y-audit.mjs`, the opt-in `scripts/semantic-test.mjs`, and the seeded `scripts/photo-test.mjs`. New photo evidence goes to `evidence/photo-test-current.json`; historical evidence stays unchanged. Inspect every failure, including the separate Free T3 2.9 fixture. Record source/deployment parity explicitly; source hashes alone do not establish parity.

For an actual phone, record model/OS/browser, cold versus cached conditions, network, OCR tap-to-results time, opt-in download size/time, and whether the source-to-question task is usable. Try controlled photos of the existing printed synthetic samples and log exact, wrong, missing, refused and unconfirmed results separately. No real-phone or controlled-photo measurements exist for this pass.

Record/upload the final accessible video only after these checks. Show the SYNTHETIC label, source number and unit comparison, Hindi, one useful clinician question, actual refusal/confirmation, and real request behavior. Keep the final URL pending until an actual recording is available. Current gallery and silent draft remain historical; refresh captures on the corrected build before attaching them. Human findings may be narrated only if sessions have actually occurred.
