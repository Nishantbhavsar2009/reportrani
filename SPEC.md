# SPEC: ReportRani (InnovateHER, track: Women's Health & Wellness)

## Problem
Blood reports arrive as dense tables of abbreviations. Many women get them on WhatsApp or paper and wait days for a
consultation, or never get an explanation. Anaemia is the starkest example: NFHS-5 (2019-21) found 57.0% of Indian women
aged 15-49 anaemic. Thyroid, vitamin D and B12 problems are similarly common and easy to miss. Uploading a report to a
generic web "AI" means handing sensitive health data to a server.

## Target user
A woman (or her family) in India holding a lab report (photo, scan screenshot or numbers), wanting to know "is anything
wrong, what does it mean, what should I ask the doctor", in English or Hindi, without sharing the data.

## The one "wow" moment (under 30 seconds)
Click a sample (or photograph a report): within a few seconds (cold start downloads the OCR engine; measure, do not promise) a colour-coded explanation appears, including "Anaemia with
signs of low iron", with a Hindi toggle, and the privacy badge shows nothing left the device. No installable offline shell is implemented.

## Features mapped to judging criteria (25% each)
| Criterion | Features |
|---|---|
| Innovation & Creativity | Fully on-device pipeline (OCR in the browser, rules + optional in-browser embedding model); women-specific logic (sex- and pregnancy-aware ranges, HDL<50 for women, iron-deficiency pattern engine combining Hb/MCV/MCH/ferritin/TSAT, thyroid pattern, WHO severity); bilingual EN/HI; "questions to ask your doctor" generator |
| Social Impact | Targets the biggest women's-health gap in India (anaemia), health literacy, privacy for sensitive data, free, no sign-up, works on phone, Hindi; encourages seeing a doctor rather than replacing one |
| Technical Implementation | tesseract.js (self-hosted wasm + language data), two-pass image preprocessing (contrast stretch + adaptive threshold), rule-based parser with unit conversion and plausibility checks, sourced reference-band engine, transformers.js MiniLM semantic test-name matcher (opt-in), unit tests (25) + headless E2E with assertions, CSP, no storage |
| Presentation | One-click synthetic samples, clean mobile-first UI, printable summary, clear disclaimers, README + 2-3 min demo script |

## "Best AI Project" angle (honest)
Real ML runs in the browser: (1) the Tesseract LSTM OCR model; (2) optional MiniLM sentence-embedding model to map unusual
test names (e.g. "25 Hydroxycholecalciferol", "Iron Stores Protein") to the catalogue. The interpretation layer (ranges,
patterns, explanations) is deliberately deterministic and clinician-reviewable rather than a generative LLM, because
hallucinated medical text is unacceptable. No API keys, no server.

## Sponsor tech
None required by the hackathon.

## Non-goals
Diagnosis, treatment or dosing advice; PDF parsing; non-English reports; accounts, history, cloud sync; pregnancy-specific
ranges beyond haemoglobin; paediatric ranges; replacing the range printed on the user's lab report.

## Time budget
Build 1 Dec (single autonomous overnight session); finished well before the 10 Dec build deadline and the Devpost
deadline (Mon 14 Dec 03:30 IST).
