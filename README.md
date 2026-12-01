# ReportRani: understand your blood report, privately

Photograph or upload a lab report. ReportRani reads it **on your device**, compares every value with **cited, sex-aware
reference ranges**, explains it in plain **English and Hindi**, spots women-relevant patterns (iron-deficiency anaemia,
thyroid, vitamin D/B12, sugar, lipids) and writes a list of **questions to ask your doctor**. Nothing is uploaded.

- **Live demo:** https://hackathon-girls-who-code.vercel.app (no sign-up; click "Try a sample")
- **Track:** Women's Health & Wellness (InnovateHER, Girls Who Code)
- **Not medical advice and not a diagnosis.** Educational only.

![home](screenshots/01-home.png)
![results](screenshots/02-results-top.png)

## How it works
1. **OCR in the browser:** tesseract.js; the wasm engine, worker and English language data are self-hosted in `/tesseract`, so there is no CDN call and no upload. Two preprocessing passes (contrast-stretched grayscale and adaptive-threshold black/white) are run. Two passes can recover missing reads; **if they disagree on a number, the app does not pick one: it asks you to confirm** against your paper report.
2. **Parser:** rule-based alias matching. **Explicit units control conversion** (g/L, mmol/L, nmol/L, /cumm, lakh...); unknown units, bounded results (`<15`), negative or malformed numbers and implausible values are rejected and listed, never guessed or silently repaired. Indian digit grouping (1,50,000) is understood. If a lab's printed range is about 10x or 100x our typical range, the app suspects a lost decimal point and asks you to confirm.
3. **Interpretation:** deterministic, auditable rules (`src/analytes.js`, `src/analyze.js`): generic adult bands from WHO, ADA, NCEP/AHA, NIH ODS and MedlinePlus; WHO 2024 haemoglobin thresholds including pregnancy by trimester; WHO anaemia severity; a pattern engine; doctor questions. Every value shows its source and the exact line it was read from. Vitamin D categories are labelled as historical (Endocrine Society 2011).
4. **Extraction check:** every result page shows how many of the 24 supported tests were found, which were not, which lines were rejected and why, and other number-bearing lines that are not interpreted. It never claims the whole report was assessed.
5. **Optional AI boost (opt-in checkbox):** transformers.js with the MiniLM sentence-embedding model (~25 MB, downloaded once from Hugging Face) matches unusual test names to the catalogue (tested: "Serum 25 Hydroxycholecalciferol" and "Iron Stores Protein" matched; creatinine, sodium and ESR correctly not matched). Only the model is downloaded; your report text is never sent anywhere.
6. **Manual entry** (strictly validated, in the displayed units) and an **editable OCR text box** let users fix any misread number.

Why not a generative LLM for explanations? Hallucinated medical text is unacceptable; explanations are written and reviewable.

## Privacy
No backend, no analytics, no cookies, no localStorage; the report image and text are processed locally and live only in the page's memory. "Clear and start over" wipes the results, typed values and profile; on a shared device also close the tab after use.
CSP restricts network access to this origin plus Hugging Face / jsDelivr (only used if the optional AI boost is ticked).
Verified in headless Chromium: with the optional boost off, the only host contacted is the site itself.

## Supported tests
Hb, RBC, haematocrit, MCV, MCH, MCHC, RDW, WBC, platelets, ferritin, serum iron, TIBC, transferrin saturation, TSH, Free T4,
Free T3, vitamin D (25-OH), vitamin B12, HbA1c, fasting glucose, total cholesterol, LDL, HDL, triglycerides.

## Reference ranges and sources
Listed in the app ("Sources for reference ranges") and in `src/analytes.js`: WHO 2011 (Hb/anaemia), WHO 2020 (ferritin),
ADA Standards of Care, Endocrine Society 2011 (vitamin D), NIH ODS (B12), ATA/AACE 2012 (thyroid), NCEP ATP III and AHA/NHLBI 2005 (lipids),
MedlinePlus (typical CBC/iron intervals), IIPS & ICF NFHS-5 (57.0% of women 15-49 anaemic; PIB summary).
These are generic adult intervals and are **not clinically validated or reviewed by a clinician**. The badges and patterns use these generic ranges; your lab's printed range is shown next to each value and the app flags when the two disagree. Go by your lab's range and your doctor. One-sided printed ranges such as `<200` are not parsed.

## Honest limits
- **No clinical validation.** Ranges and wording have not been reviewed by a clinician; the Hindi has not been reviewed by a native speaker. Educational use only.
- **OCR accuracy is a preliminary developer measurement on synthetic reports only** (no real patient data). On the 3 clean synthetic images the displayed {analyte: value} map equals the report exactly (35/35, asserted in `scripts/e2e.mjs`), but only after we rendered the samples at higher resolution and set the OCR scale to 4000 px: an earlier render lost decimal points (a Free T3 of 2.9 was read as 29, so we also changed that sample value to 3.1). On a deliberately degraded copy of each (rotation, blur, noise, shadow, JPEG; 3 runs x 35 values) 91/105 values were read exactly, 5 were sent to confirmation, 7 were missing, and **2 were silently wrong** (MCH 21.8 read as 20; vitamin D 17.5 read as 25). Per-analyte evidence is in `evidence/photo-test.json`. This is a small, single-machine test, not a validated accuracy figure. **Always check every number against your report**; each row shows the line it was read from, and the uploaded image can be viewed beside the results.
- English-language reports and images only (no PDF, no handwriting). 24 common tests; others are listed as not interpreted.
- Pregnancy: only haemoglobin is trimester-adjusted (WHO 2024); thyroid, ferritin, glucose and other ranges are not adjusted. No paediatric ranges.
- Vitamin D bands are the historical 2011 Endocrine Society categories that many labs still print; current guidance has no single universal target.
- Hindi covers results, patterns, doctor questions, the manual form and sample titles; some static notes remain English-only technical text (rejected-line reasons).

## Run locally
```
npm install
npm run dev        # copies OCR assets, serves http://localhost:5173
npm test           # 25 unit tests (exact sample values, units, conflicts, bounds, pregnancy, Hb-missing...)
npm run build && npx vite preview --port 4173
node scripts/e2e.mjs http://localhost:4173/      # headless E2E with assertions (values, Hindi, clear, conflict flow, hosts, errors)
node scripts/semantic-test.mjs                   # optional AI boost check (needs network)
node scripts/photo-test.mjs                      # degraded-photo robustness probe
node scripts/make-samples.mjs                    # regenerate the synthetic sample images
```

## Stack
Vite, vanilla JS (no framework), tesseract.js 7, @huggingface/transformers (opt-in), Vercel static hosting. About 1.4k lines of source.

## What was built during the hackathon
Everything in this repository was written during the InnovateHER submission period (December 2026); no prior code reused.

## AI disclosure
Built with Claude Code and Codex; the team reviewed, directed and tested all code.

## Sample reports
`public/samples/*.png` are **SYNTHETIC**: fictional patients and invented numbers, watermarked, generated by `scripts/make-samples.mjs`.
