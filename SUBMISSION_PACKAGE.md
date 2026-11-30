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
Photograph a blood report and get a private, on-device explanation in English and Hindi, with women-relevant patterns like iron-deficiency anaemia and questions to ask your doctor. Nothing leaves your phone.

---
## Devpost description (answers to the 6 questions)

### 1. What problem does it solve?
Blood reports are dense tables of abbreviations. Many women receive them on paper or WhatsApp and wait days for an appointment, or never get an explanation. The stakes are real: in India, NFHS-5 (2019-21) found 57.0% of women aged 15-49 anaemic, and thyroid, vitamin D and B12 problems are also common and easy to miss. The usual "paste it into an AI chatbot" route means uploading sensitive health data to someone else's server.

### 2. Why is it important?
Health literacy and privacy both matter most for women who are least likely to have easy access to a doctor's time. Understanding that "ferritin 7 with haemoglobin 9.6" points to iron deficiency can mean seeking care earlier and walking into the consultation with the right questions. Because nothing is uploaded, it is safe to use on a shared or family phone and for sensitive results.

### 3. How does it work?
You photograph or upload a lab report (or pick a built-in synthetic sample, or type values). The page runs OCR locally, extracts each test value with unit conversion and plausibility checks, and compares it with cited, sex-aware reference bands (WHO, ADA, NCEP/AHA, Endocrine Society, NIH). It explains each result in plain English and Hindi, detects patterns (for example low haemoglobin plus low MCV/ferritin: anaemia with signs of low iron; raised TSH with low Free T4: possibly underactive thyroid), shows WHO anaemia severity, and generates "questions to ask your doctor". If your lab prints its own range and it disagrees with ours, the app tells you to go by your lab. It is educational, not a diagnosis.

### 4. What technologies does it use?
Vite and vanilla JavaScript; tesseract.js for OCR with the engine, worker and language data self-hosted (no CDN); a rule-based parser and a deterministic, reviewable interpretation layer; an optional transformers.js MiniLM sentence-embedding model to match unusual test names; Vercel static hosting with a strict Content-Security-Policy; Node test runner and headless Playwright for tests.

### 5. What challenges did you face?
OCR on tables misreads digits (we saw "11.4" read as "1.4"), so we added two-pass preprocessing (contrast stretch plus adaptive thresholding), merged both passes, and made the parser refuse implausible values and show them instead of guessing. Matching names like "Hemoglobin", "Glycosylated Hemoglobin" and "Mean Corpuscular Hemoglobin" without confusing them needed an earliest-then-longest match rule. Medical content is risky for generative models, so we kept explanations deterministic and sourced and used the language model only for name matching. Reference ranges differ between labs, so we surface disagreements instead of hiding them.

### 6. What's next?
Review of the Hindi text by native speakers and clinicians; more languages (Marathi, Tamil, Bengali); PDF reports; more tests (CRP, kidney, liver, hormones relevant to PCOS); pregnancy-specific ranges; validation with real (consented) reports; an offline-installable PWA; trend tracking that stays on the device.

### Honest limits (include in the write-up)
Tested on synthetic reports only; real photos will vary. Sample reports are clearly labelled synthetic and not real patients. Hindi text should be reviewed by a native speaker. Not medical advice.

### AI disclosure
Built with Claude Code and Codex; the team reviewed, directed and tested all code.

---
## Built with (tags)
javascript, vite, tesseract-js, transformers-js, onnx, webassembly, ocr, vercel, playwright, html, css, github, claude-code, codex, client-side-ml, privacy

## Testing instructions for judges
1. Open https://hackathon-girls-who-code.vercel.app (no login).
2. On "Try a sample" click any of the 3 SYNTHETIC reports. Results appear in 1-3 seconds (first load downloads the OCR engine about 12 MB).
3. Toggle EN / हिन्दी at top right. Expand "What the reader saw" to see raw OCR text (editable) and "Sources".
4. Try "Upload or photo" with your own image of any lab report with text values, or "Type values".
5. Optional: tick the AI boost box (downloads a ~25 MB model once) and edit the OCR text to use unusual test names, e.g. "Iron Stores Protein 9 ng/mL".
6. Privacy check: open browser DevTools Network tab; with the AI boost unticked, no request leaves the site's own origin.

---
## Demo video script (target 2:30; limit 3:00)
Record at 1280x800 or phone screen, voice-over in a calm tone. Use the live URL. Keep the browser zoom at 100%.

| Time | Shot | Say (exact words) |
|---|---|---|
| 0:00-0:15 | Home page, privacy badge highlighted | "Fifty-seven percent of Indian women aged fifteen to forty-nine are anaemic, according to the national family health survey. But when a blood report arrives, most of us just see numbers. This is ReportRani." |
| 0:15-0:35 | Cursor on green badge, then DevTools Network tab briefly empty | "ReportRani explains your blood report privately. The reading, the analysis, everything runs on your own device. Nothing is uploaded, there is no sign-up, and no server ever sees your report." |
| 0:35-1:10 | Click "Try a sample" > Sample 1. Scroll through the pattern card and the haemoglobin and ferritin rows | "I will use a synthetic sample, a fictional patient with invented numbers. One click, and the app reads the image with on-device OCR in about a second. It found fifteen values. Haemoglobin 9.6, ferritin 7, MCV low. It flags this as anaemia with signs of low iron, moderate by the W-H-O cut-offs, and shows the national survey context. Every value has a colour-coded gauge against a sourced range." |
| 1:10-1:35 | Click हिन्दी; scroll the cards | "Everything switches to Hindi, because the people who need this most may not read medical English. Plain-language explanations, not jargon." |
| 1:35-1:55 | Scroll to "Questions to ask your doctor", then Sources | "It writes questions to take to the doctor, like what is causing my low iron, and which treatment and for how long. And every range is cited: W-H-O, the American Diabetes Association, the Endocrine Society. It is clear that this is not a diagnosis." |
| 1:55-2:15 | Back, Sample 2 (thyroid) quick scroll; then Type values tab, enter Hb 10.4, ferritin 9, click Explain | "Sample two catches a raised T-S-H with low free T4, a possible underactive thyroid, which is more common in women. You can also type your values by hand, or fix any number the OCR got wrong." |
| 2:15-2:35 | Home page; optional AI boost checkbox; GitHub repo page | "Under the hood: tesseract OCR running as WebAssembly in the browser, a rule-based interpretation layer we can audit, and an optional in-browser MiniLM model for unusual test names. We deliberately did not use a generative model to write medical text. Built with Claude Code and Codex, and reviewed and tested by our team. ReportRani: understand your report, privately." |

Shot list reminders: show the URL bar; show the privacy badge; show the "SYNTHETIC" tag on samples; end on the home page with the repo link in the description.

---
## Owner checklist (deadline: Mon 14 Dec 2026, 03:30 IST; aim for Sun 13 Dec evening)
- [ ] Register for the hackathon on Devpost (accept the rules) if not done.
- [ ] Re-open the live URL on your phone and click a sample to confirm it works on your network.
- [ ] Have a Hindi speaker skim the Hindi strings (in the app and `src/analytes.js`); tell Claude any corrections.
- [ ] Record the 2-3 minute demo video following the script above; upload to YouTube (public or unlisted) or Vimeo.
- [ ] Create the Devpost project: paste the name, tagline and the 6 answers above; add the "Built with" tags.
- [ ] Select track: Women's Health & Wellness. Tick Best AI Project if offered.
- [ ] Add the repo link, the live URL and the video link; upload at least 2 screenshots from `screenshots/`.
- [ ] Confirm the AI-disclosure line is in the description.
- [ ] Press Submit before the deadline (Devpost shows 13 Dec 5:00 PM EST = 14 Dec 03:30 IST).
