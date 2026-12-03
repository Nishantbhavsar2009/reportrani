# ReportRani — ROUND-5 bug-hunt review

Reviewed **3 December 2026**, local revision **`63dec018a8007afa11606b56493f182a0bcbc353`**. Followed `../../AGENTS.md` and its referenced `../../CLAUDE.md`; read `BRIEF.md`, `SPEC.md`, `REVIEW4.md`, `CODEX_CHANGES.md`, README, submission package, gallery captions, runtime code and relevant tests.

**Material issues remain: two newly reproduced wrong-test interpretations and the outstanding required-video gate.** The original round-4 F1–F4 examples now pass locally. No application changes were made.

## Verification and limits

- **Live demo could not be accessed from this environment.** Web retrieval of `https://hackathon-girls-who-code.vercel.app` failed; terminal `curl -I --max-time 15` failed with `Could not resolve host`. Chrome tooling required approval unavailable under the session policy. Computer-use browser discovery reported its access host unavailable, and native Chrome access was not approved. These are verification limits, **not evidence that the deployment is down**.
- **`npm test`: 102/102 passed**, no failures or skips. This includes round-4 scientific/multiword-unit refusals, oxygen-saturation identity checks, same-row ambiguity refusals and independent printed-interval conversion.
- **Production build passed** in `/private/tmp/reportrani-review5-rdkqp9f6`, using existing installed dependencies. Main bundle: `index-C9ALpVDO.js`. The existing optional Transformers chunk-size warning remains; it is not reported as a defect without a measured failure. No dependency installation or download was needed.
- Local preview failed to bind `127.0.0.1:4173` with `EPERM`. `node scripts/e2e.mjs https://hackathon-girls-who-code.vercel.app` failed **before navigation**, at Chromium bootstrap registration (`Permission denied (1100)`). Consequently no fresh browser, image OCR, phone, optional-model, print, accessibility or runtime-network pass is claimed.
- The new findings were executed through the actual parser/analysis modules and through `main.js` using the existing `tests/helpers/main-harness.js`. That harness runs the production HTML and application code with a small DOM and mocked OCR. This proves the handling of the exact supplied text, **not that a particular image will OCR to that text**. All three built-in sample texts also reached results through this harness, with exactly 15, 9 and 11 interpreted rows and their expected patterns.
- Official event rules and submission requirements were retrieved, and the linked [GitHub repository](https://github.com/Nishantbhavsar2009/reportrani) was publicly readable. Source/deployment parity remains unverified.

## Numbered findings

### 1. P1 — Non-fasting glucose is interpreted as fasting glucose and labeled diabetes-range

**Locations:** `src/parser.js:44–59`, `src/analytes.js:348`, `src/analyze.js:144–151`.

**Exact judge repro:** load any sample, expand “What the reader saw”, replace the text with the following, leave AI boost off, and press **Re-analyse**:

```text
Non-fasting glucose 130 mg/dL
```

**Verified actual result:** one accepted `fbs` item with value `130`; no rejected line or conflict. The application displays **“Fasting glucose — High — 130 mg/dL”**, describes a test taken after at least eight hours without food, and shows **“Blood sugar in the diabetes range”**. `Non fasting blood sugar 130 mg/dL` produces the same result. Both variants were reproduced through the application's editable-text/reanalysis handler.

**Why it is wrong:** matching starts at `fasting`, four characters into `Non-fasting`, and discards the preceding negation. Non-fasting and fasting measurements cannot share the fasting diagnostic threshold. [NIDDK's test table](https://www.niddk.nih.gov/health-information/diabetes/overview/tests-diagnosis) distinguishes fasting glucose from random glucose and does not support calling this non-fasting value diabetes-range. The app's diagnosis disclaimer does not correct the wrong test identity.

**Suggested fix:** validate the full test identity, including negating prefixes, before accepting `fbs`. Keep explicitly non-fasting/random/post-meal tests visibly unassessed; adding new interpretation rules is unnecessary. Apply the exclusion to semantic fallback too. Add negative identity and application-flow regressions for both demonstrated forms, alongside a positive `Fasting glucose 130 mg/dL` control. Until this is fixed, the submission video's blanket “Unsupported units and test identities are not guessed” claim is too strong.

### 2. P1 — Active vitamin B12 is assigned total-B12 ranges and falsely flagged low

**Locations:** `src/parser.js:44–59`, `src/analytes.js:322–329`, `src/analyze.js:136–141`.

**Exact judge repro:** use the same editable-text flow, with AI boost off:

```text
Active Vitamin B12 100 pmol/L
```

**Verified actual result:** one accepted `b12` item, converted to **135.5 pg/mL**, with no rejection or conflict. The application shows **“Vitamin B12 — Low”**, a generic **300–900 pg/mL** reference band, low-B12 explanatory text and **“Low or low-normal vitamin B12”**. This was reproduced through the real reanalysis handler, not just a matcher probe.

**Why it is wrong:** the alias matches `Vitamin B12` seven characters into the label and loses `Active`. Active B12 measures holotranscobalamin, a different fraction from total B12; converting the units does not make the assays interchangeable. [North West London Pathology's active-B12 specification](https://www.nwlpathology.nhs.uk/test/vitamin-b12/) identifies that assay separately, lists 25–165 pmol/L as its reference interval, and states that deficiency is unlikely above 70 pmol/L. The app must not confidently interpret it with total-B12 bands.

**Suggested fix:** refuse active-B12/holotranscobalamin identities as unsupported, preserving the original line. Validate modifiers before accepting a substring alias and ensure semantic fallback cannot restore the rejected identity. Add this exact case to negative identity and UI-flow regressions, retaining positive total-B12 conversion tests. No additional assay or clinical rule needs to be built.

**Executable repro for findings 1–2** — run from this project directory; it writes no files:

```sh
node --input-type=module <<'JS'
import { mainHarness } from './tests/helpers/main-harness.js';
for (const text of [
  'Non-fasting glucose 130 mg/dL',
  'Non fasting blood sugar 130 mg/dL',
  'Active Vitamin B12 100 pmol/L',
]) {
  const h = await mainHarness({ recognise: async () => 'Haemoglobin 12.4 g/dL' });
  await h.upload();
  h.$('ocrText').value = text;
  await h.$('reBtn').click();
  console.log(text);
  console.log(h.document.querySelectorAll('.rw').map(x => x.textContent));
  console.log(h.document.querySelectorAll('.pat h3').map(x => x.textContent));
}
JS
```

### 3. P1 submission gate — The mandatory demo video still has no final link

**Location:** `SUBMISSION_PACKAGE.md:9–11`.

**Exact repro:** open the package's top-level deliverables. **“Recorded video URL” remains “pending owner recording/upload”**. The existing `media/video/draft-demo.mp4` and `draft-demo-captioned.mp4` are explicitly local drafts, silent/unuploaded, not a delivered final video. This is a confirmed handoff gap, not an assertion that a submitted Devpost entry was inspected or rejected.

The [official rules](https://hackathon-girls-who-code.devpost.com/rules) require a short demonstration video; **2–3 minutes is recommended, not a mandatory duration limit**. A script or local draft does not supply the missing deliverable.

**Suggested fix:** after correcting and verifying the intended delivered build, the owner should record/upload the demonstration, place its final accessible URL in the package and attach it to the submission. Check that it opens without the owner's login. Do not substitute historical gallery/network captures for proof of the corrected build. No recording publication, deployment or submission was authorized or performed during this review.

## Claims, captions and rule-compliance check

README and package disclose synthetic-only evaluation, the two historical silently wrong degraded OCR reads, unreviewed medical/Hindi content, historical media, and the absence of fresh browser verification. Those limitations were not recast as new findings or erased by the passing text suite. Gallery captions date the captures, disclose the edited-text conflict and distinguish the composed Playwright network log from DevTools; the saved request list supports its limited same-host claim. The inspected source-line and network images match those descriptions. **No additional material false caption was established.** Refresh historical captures before using them to demonstrate the revised UI, as the package already instructs.

The package has the six description answers, source link, screenshot assets, Women's Health & Wellness track and AI/outside-library acknowledgments. The rules specify no mandatory sponsor integration. The conservative **14 December 2026, 03:30 IST** target correctly follows the earlier Devpost deadline despite the later time stated in the rules. No further verified compliance gap was found within this review's scope; the owner's actual registration and submission attachments were not inspected.

Per-criterion scores required by `../../AGENTS.md`, provisional because live interaction was blocked:

| Criterion | Score | Evidence within this review |
| --- | ---: | --- |
| Innovation & Creativity | 7/10 | Coherent private OCR, bilingual explanations and explicit verification workflow. |
| Social Impact | 7/10 | Relevant audience; human/content review remains openly pending. |
| Technical Implementation | 7/10 | Build and 102 tests pass, but both new unsupported-identity examples produce wrong interpretations. |
| Presentation | 8/10 | Clear sample/handoff flow; final required video remains outstanding. |

Only `REVIEW5.md` was added to the project. No other project file was modified; no commit, push, deployment, dataset download, retraining, registration or submission was performed.
