# SUBMISSION PACKAGE: ReportRani (InnovateHER Hackathon, Girls Who Code)

- **Repo (public):** https://github.com/Nishantbhavsar2009/reportrani
- **Live demo:** https://hackathon-girls-who-code.vercel.app (no login; click "Try a sample")
- **Track to select:** Women's Health & Wellness
- **Prize to consider:** Best AI Project (select if the form offers it)
- **Deadline:** Devpost shows 13 Dec 2026, 5:00 PM EST = **Mon 14 Dec 2026, 03:30 IST**. Aim to submit by Sun 13 Dec evening IST.
- **Screenshots (in repo, `screenshots/`):** 01-home, 02-results-top, 03-results-full, 04-hindi, 05-samples, 06-mobile-results. Upload at least 02 and 04.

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
You photograph or upload a lab report (or pick a built-in synthetic sample, or type values). The page runs OCR locally and extracts each test value. Explicit units control conversion; unknown units, bounds like "<15", negative or malformed numbers and implausible values are rejected and listed rather than guessed. If the two OCR passes disagree on a number, the app asks you to confirm instead of choosing. Values are compared with cited generic adult bands (WHO 2024 haemoglobin cut-offs incl. pregnancy by trimester, ADA, NCEP/AHA, NIH, MedlinePlus; vitamin D shown with historical 2011 Endocrine Society categories). The app explains each result in English and Hindi, shows the exact line it read each number from, detects patterns for discussion (for example low haemoglobin plus low MCV/ferritin; raised TSH with low Free T4), and generates "questions to ask your doctor". Every result page shows how many of the 24 supported tests were checked and which were not. Not a diagnosis.

### 4. What technologies does it use?
Vite and vanilla JavaScript; tesseract.js for OCR with the engine, worker and language data self-hosted (no CDN); a rule-based parser and a deterministic, reviewable interpretation layer; an optional transformers.js MiniLM sentence-embedding model to match unusual test names; Vercel static hosting with a strict Content-Security-Policy; Node test runner (25 tests) and headless Playwright E2E with assertions.

### 5. What challenges did you face?
OCR on tables misreads digits and drops decimal points (a Free T3 of 2.9 came back as 29), and an independent review showed our first version could silently pick the wrong reading or "repair" units by magnitude. We rebuilt the parser so units are explicit, conflicts and suspicious decimal loss go to the user for confirmation, and rejected lines stay visible. Medical content is risky for generative models, so explanations are deterministic and sourced and the language model is only used (opt-in) to match test names. Reference ranges and guidelines change (WHO 2024 pregnancy cut-offs, Endocrine Society 2024 vitamin D), so we label historical thresholds and show the lab's own printed range beside ours.

### 6. What's next?
Review of the Hindi text by native speakers and clinicians; more languages (Marathi, Tamil, Bengali); PDF reports; more tests (CRP, kidney, liver, hormones relevant to PCOS); pregnancy-specific ranges; validation with real (consented) reports; an offline-installable PWA; trend tracking that stays on the device.

### Honest limits (include in the write-up)
Not clinically validated; ranges and Hindi text have not been reviewed by a clinician or native speaker. Tested on synthetic reports only. Preliminary developer measurement: the displayed analyte/value map matched exactly on the 3 clean synthetic images (rendered at higher resolution after an earlier version lost decimals); on degraded copies 91 of 105 values were read exactly, 5 went to confirmation, 7 were missing and 2 were silently wrong, so users must check every number. Sample reports are labelled synthetic and are not real patients. Not medical advice.

### AI disclosure
Built with Claude Code and Codex; the team reviewed, directed and tested all code.

---
## Built with (tags)
javascript, vite, tesseract-js, transformers-js, onnx, webassembly, ocr, vercel, playwright, html, css, github, claude-code, codex, client-side-ml, privacy

## Testing instructions for judges
1. Open https://hackathon-girls-who-code.vercel.app (no login).
2. On "Try a sample" click any of the 3 SYNTHETIC reports. The first use downloads the OCR engine (about 12 MB); processing takes a few seconds (measure it on your device; do not quote a speed unless you time it on camera).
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
| 0:15-0:45 | Click "Try a sample", Sample 1 (tag says SYNTHETIC). Show progress bar | "This is a synthetic sample: a fictional patient with invented numbers. It goes through the same on-device OCR as a photo. The first time, the reader has to load, so this takes a few seconds; I am recording it on a cold start." |
| 0:45-1:10 | Open "Your report image" (collapsible, under the results header) to show the sample image beside the results; point at 'Read from your report as' line for haemoglobin and ferritin; then the pattern card | "First, verify: haemoglobin nine point six and ferritin seven match the image, and each row shows the line it was read from. The app flags anaemia with signs of low iron as a pattern to discuss with a doctor. It is an educational pattern, not a diagnosis, and the survey figure is context from NFHS-5, 2019 to 21." |
| 1:10-1:30 | Click हिन्दी; scroll the pattern card and the doctor questions | "Result explanations and doctor questions are available in Hindi. The translation has not yet been reviewed by a native speaker, and I say so in the write-up." |
| 1:30-1:50 | Open the 'What the reader saw' box, edit a number to make two readings disagree, show the confirm card, pick one. Then open Sources | "If the two reading passes disagree on a number, the app will not guess: it asks me to confirm. Every range is cited, and the vitamin D categories are labelled as historical." |
| 1:50-2:10 | Open DevTools Network (AI boost unticked) and show the list; then tick the AI boost box and show the Hugging Face model request | "Here are the real requests: the page, the OCR engine and its language data, and the sample image, all from this site. My report text is not sent anywhere. The optional AI boost downloads a small sentence-embedding model to match unusual test names; I will show one working match." |
| 2:10-2:30 | Home page; GitHub repo page; end on results | "Tested on synthetic reports only and not clinically validated. Built with Claude Code and Codex; the team reviewed, directed and tested all code. ReportRani: understand your report, privately." |

Shot list reminders: show the URL bar; show the SYNTHETIC tag; show one confirmation step; end on the working results. If you demonstrate the optional AI boost, edit the OCR text to include "Serum 25 Hydroxycholecalciferol 18 ng/mL" and "Iron Stores Protein 9 ng/mL" and show both matched, with "Creatinine 0.8 mg/dL" correctly not matched.

---
## Owner checklist (deadline: Mon 14 Dec 2026, 03:30 IST; aim for Sun 13 Dec evening)
- [ ] Register for the hackathon on Devpost (accept the rules) if not done.
- [ ] Re-open the live URL on your phone and click a sample to confirm it works on your network.
- [ ] (Strongly recommended) Have a clinician and a Hindi speaker review the wording (ranges in `src/analytes.js`, patterns in `src/analyze.js`); try the app with 2-3 intended users on the synthetic samples and note what confused them (do not claim results you did not measure).
- [ ] Have a Hindi speaker skim the Hindi strings (in the app and `src/analytes.js`); tell Claude any corrections.
- [ ] Record the 2-3 minute demo video following the script above; upload to YouTube (public or unlisted) or Vimeo.
- [ ] Create the Devpost project: paste the name, tagline and the 6 answers above; add the "Built with" tags.
- [ ] Select track: Women's Health & Wellness. Tick Best AI Project if offered.
- [ ] Add the repo link, the live URL and the video link; upload at least 2 screenshots from `screenshots/`.
- [ ] Confirm the AI-disclosure line is in the description.
- [ ] Press Submit before the deadline (Devpost shows 13 Dec 5:00 PM EST = 14 Dec 03:30 IST).
