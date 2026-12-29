# quan-persona: Behavioural Segmentation & Persona Analytics

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **Empirical behavioural clustering and persona analytics for UX research, service design, and customer experience (CX).**  
> Transform quantitative survey and field data into actionable personas, end-to-end journey maps, and prioritised service optimisation initiatives—all computed 100% client-side in the browser.

---

## 1. Positioning & Philosophy

Traditional UX personas often rely on static qualitative archetypes, demographic proxies (age, gender, tenure), or intuitive assumptions that fail to reflect actual user behaviours, process friction, and workaround habits.

**quan-persona** bridges the gap between quantitative rigor and qualitative design synthesis:
- **Behaviour Over Demographics**: Clusters respondents based on what they actually *do*, *feel*, and *struggle with* across service touchpoints—capturing shadow systems, workarounds, digital dropouts, and peer reliance.
- **Unsupervised Empirical Clustering**: DBSCAN isolates outliers and noise, while dynamic K-means identifies balanced, natural behavioural cohorts without forcing pre-baked assumptions.
- **Human-in-the-Loop Synthesis**: Algorithms find empirical patterns; researchers and service designers supply the strategic interpretation—naming personas, synthesising narratives, identifying emotional turning points, and framing design opportunities.
- **Zero-Backend Privacy (Local-First)**: Built on a client-side architecture where all data processing, clustering math, and visualisation occur locally in your browser. No survey responses or corporate data are ever uploaded to an external server.

---

## 2. Practical Application: Insurance Sales Agent Analytics

To demonstrate how the methodology operates in practice, **quan-persona** includes a complete reference application analysing insurance sales agent workplace behaviours and sales journeys.

### Context & Research Problem
In complex service organisations, frontline staff adopt vastly different working styles. Traditional demographic metrics (such as age, gender, or tenure) often fail to explain why some employees embrace digital tools while others rely on paper workarounds, personal messaging apps, or administrative assistance. 

### How the Framework is Applied
1. **Multi-Stage Service Journey**: Models the frontline sales journey across key touchpoints: *Scheduling & Prospecting*, *Needs Analysis & Proposal*, *Underwriting & E-Signing*, *Policy Servicing*, *Claims Coordination*, and *Agency Training*.
2. **Behavioural Metrics**: Evaluates core adoption and experience indicators across the journey:
   - **Workaround Propensity (WP)**: How frequently staff step outside official systems using shadow tools or paper shortcuts.
   - **Abandonment & Rework Rate (AR)**: Where process dropouts, rejection loops, and digital aborts occur.
   - **Human-Assist / Peer Reliance (PR)**: The extent to which staff lean on peers, mentors, or assistants rather than self-service systems.
   - **System Utility Perception (SUP)**: Diagnostic feedback on how effectively enterprise software supports day-to-day work.
3. **Actionable Outcomes**: Discovers empirical workplace personas, spotlights emotional friction dips along the service curve, and pairs each stage's pain points directly with concrete optimisation opportunities and measurable KPIs.

---

## 3. The Four Analytical Lenses

The platform provides four synchronised viewpoints in the left navigation rail:

| Lens | Strategic Focus | Key Capabilities |
| :--- | :--- | :--- |
| **Persona Dashboard** | *Who your respondents are* | Deep-dive profile per empirical cluster: demographics, daily working hour allocations, preferred tools, core conflict quotes, and exportable, high-resolution persona cards (PNG). |
| **Journey Map** | *What each cluster experiences step-by-step* | Per-cluster satisfaction trajectory, emotional sentiment curve, actions, environments, and friction points—paired with an actionable **Optimisation Opportunity** and target KPI per stage. |
| **Service Blueprint** | *Overall cross-cluster view for business decisions* | Aggregates all respondents across clusters: executive bottleneck & segment-gap header, **overlaid cross-cluster emotional curve** (Overall Avg vs. every cluster), and a 5-lane blueprint (**User Actions** → *Line of Interaction* → **Frontstage Touchpoints** → *Line of Visibility* → **Backstage & Human Support** → **Pain Points & Impact** → **Business Decision & Action** with P1/P2/P3 tags and editable per-stage decision notes saved locally). |
| **Analytics & Database** | *Macro data distribution & clustering rigor* | Overall demographic profile, interactive K slider (K = 2 to 10, suggested 3 to 8), **Mode** toggle (**Statistical / unconstrained** vs. **Balanced sizes / design-oriented**), automated **K-Check** stability and silhouette evaluation on the actual displayed clusters, radar comparisons, and respondent directory. |

---

## 4. Multi-Domain Flexibility & Schema Customisation

**quan-persona** is not restricted to insurance agents. It operates on a modular schema-driven architecture:

- **Built-in Reference Domains**:
  - `👤 Insurance Sales Agent`: Field sales dynamics, shadow tool usage, and mobile workflow pain points.
  - `🛡️ Retail Policyholder`: Customer self-service portals, onboarding friction, claim clarity, and digital trust.
  - `🏥 Hospital Patient Journey`: Clinical service pathways, consultation touchpoints, and discharge coordination.
  - `⚡ Quick Start (Minimal)`: Streamlined starter schema (3 demographics, 4 rating metrics, 3 journey stages) for rapid setup.
  - `➕ Custom Schemas`: User-defined research architectures tailored to any B2B or B2C service context, with inline **Make a Copy** renaming and delete controls.
- **Modular Schema Designer & In-Portal Customiser**:
  - Open the in-portal **Schema Builder** modal directly from the top toolbar (`Customise Schema`) or use the standalone designer ([`modular_questionnaire.html`](modular_questionnaire.html)).
  - Opens in **Simple Mode** with a sticky 3-step wizard (*1. About Your Users*, *2. Rating Scales & Needs*, *3. Journey Stages*); toggle **Advanced Settings** to inspect scoring notes, measure coverage (SUP / TU / AR / PR), sample-size planner, and completion checklist.
  - One-click generation of ready-to-field questionnaire documents and CSV column mapping guides.

---

## 5. Algorithmic Pipeline

```
Raw Survey Responses (CSV) 
   │
   ▼
1. Dynamic Column Normalisation & Role Mapping
   │
   ▼
2. Single Preprocessing Pipeline (`preprocessForClustering()`)
   ├─ Drops features with < 50% coverage or zero variance
   ├─ Sets aside incomplete respondents (< 80% of usable features answered)
   ├─ Mean-imputes remaining gaps on kept respondents & Z-score standardises
   └─ Computes deterministic dataset + schema fingerprint
   │
   ▼
3. DBSCAN Density Screening ──► Isolates Outliers & Noise (on cleaned matrix)
   │
   ▼
4. K-Means++ Clustering (K = 2 to 10; Statistical unconstrained vs. Balanced sizes)
   │
   ▼
5. Silhouette & Stability Evaluation (Evaluates the exact displayed solution)
   │
   ▼
6. Four-Lens Visualisation (Personas, Journey Maps, Service Blueprint, Analytics)
```

1. **Unified Preprocessing (`preprocessForClustering()`)**: The readiness gate, DBSCAN outlier screening, K-means clustering, and K-check all operate on the exact same cleaned, standardised matrix. Features with < 50% coverage or zero variance are dropped; respondents answering < 80% of usable features are set aside in a transparent *Not grouped* bucket rather than distorting clusters; remaining gaps are filled with that feature's mean over valid respondents.
2. **DBSCAN Filtering**: DBSCAN identifies potential outliers and noise points on the cleaned, standardised coordinates based on density and distribution.
3. **K-Means++ Clustering ($K = 2$ to $10$) & Objective Choice**: Partitions inliers into $K$ empirical clusters (default $K = 5$, suggested $3$–$8$). Researchers can choose between **Statistical (unconstrained)** mode (default — minimises pure within-cluster variance so small, meaningful behavioural groups are preserved) and **Balanced sizes (design-oriented)** mode (penalises very small clusters for balanced workshop personas).
4. **Traceable K-Check ($K = 2$ to $10$)**: Evaluates the **exact displayed assignments** for the selected $K$ (using conventional singleton silhouette = `0`) and computes resampling stability (subsample Adjusted Rand Index) across $K = 2..10$. On datasets > 3,000 rows, K-check is manual on demand with an explicit *Not run yet* status.
5. **Deterministic Reproducibility & Dataset Fingerprinting**: Seeded clustering reproduces identical results for identical inputs, and a deterministic dataset + schema + configuration fingerprint prevents validation state or diagnostics from colliding across different datasets.
6. **Evidence-Based Gate**: Before generating behavioural segments and statistical personas, the platform applies a minimum sample-size gate (mirroring the in-app FAQ):
   - **Minimum sample size**: Drawing on Nielsen Norman Group's statistical persona guidelines, at least $N \ge 100$ valid respondents, with $500+$ recommended.

   This threshold is a preliminary data adequacy safeguard, not a guarantee of statistical validity: reliability also depends on data quality, cluster separation, cluster size, stability and behavioural interpretability. Datasets below 100 valid respondents default to single-cohort analysis (`All Respondents`), preventing unsupported behavioural segmentation while preserving descriptive insights. For pilot studies, methodological experimentation and UI prototyping, researchers can explicitly enable **Exploratory Mode**, which permits clustering below 100 (subject to technical execution requirements). Every view then shows an advisory that the segmentation has not been validated.

   The gate is paired with a **two-question research quality check** right above the radar chart in *Analytics & DB*:

   | Check | Research question | What the platform verifies |
   | :--- | :--- | :--- |
   | **1 · Data readiness** (before clustering) | Enough survey responses? | $N \ge 100$ **valid** respondents (answered ≥ 80% of usable features; 500+ recommended). Features answered by < 50% of respondents, or with no variation, are excluded automatically. |
   | **2 · Group quality** (during clustering) | Clear & repeatable groups? | K diagnostics (silhouette ≥ 0.25 for separation; resampling stability ARI ≥ 0.6), minimum cluster population (larger of 10 respondents or 5% of clustered respondents, flagged ⚠️ on the tab), and outlier share (warning above 25% set aside by DBSCAN). |

   The silhouette, ARI, cluster-size and completeness cut-offs are the platform's own working rules (`QUALITY` in `portal-clustering.js`), not published standards.

---

## 6. Quick Start

### Running Locally
No Node.js, Python, or local web server is required.
1. Download or clone this repository.
2. Double-click [`index.html`](index.html) to open the analytics platform directly in any modern browser (Chrome, Edge, Safari, Firefox).
3. Open [`about.html`](about.html) for product philosophy, audience profiles, and methodology, or [`faq.html`](faq.html) for common questions and data governance details.
4. Click the **Tutorial** (doctoral cap) icon in the top-right toolbar anytime for an interactive guided tour, or the **Feedback** (star) icon in the left navigation rail to submit anonymous in-app ratings via Netlify Forms.

### Dedicated Language URLs (Netlify)
- **English (default root):** `/`, `/faq.html`, `/about.html`, `/modular_questionnaire.html`
- **Traditional Chinese:** `/zh/`, `/zh/faq`, `/zh/about`, `/zh/schema` (powered by `_redirects` with `hreflang` SEO tags and automatic browser URL sync when switching languages).

### Exploring Data & Fieldwork Templates
- **Explore Pre-loaded Datasets**: Use the top-bar domain dropdown to instantly explore 600 synthetic agent responses or policyholder profiles.
- **Download Questionnaire Templates**: Click the **Download Questionnaire Template** icon in the top toolbar to generate a ready-to-field, printable survey form matching your active schema in English or Traditional Chinese.
- **Upload Custom Survey CSV**:
  1. Open the **CSV Column Guide** to review required headers or download the pre-formatted CSV template.
  2. Click **Upload CSV Document** (`.csv`) to trigger automated column fuzzy-matching.
  3. Confirm column alignments in the mapping preview modal and explore your custom personas.

---

## 7. Repository Structure

```text
├── index.html                                 # Core analytics platform (UI, 4 analytical lenses, Netlify rating form)
├── about.html                                 # Standalone About Us, methodology, and audience profile page
├── faq.html                                   # Standalone Frequently Asked Questions & Data Privacy page
├── modular_questionnaire.html                 # Standalone modular schema & questionnaire designer
├── _redirects                                 # Netlify rewrites for dedicated /zh/ Traditional Chinese URLs
├── portal-app.js                              # Core portal controller, Persona Dashboard, Journey Map & Service Blueprint
├── portal-clustering.js                       # Unified preprocessing, DBSCAN, K-means++, K-check & evidence gate
├── portal-csv.js                              # Fuzzy CSV column mapper & IndexedDB persistence
├── portal-feedback.js                         # Zero-PII in-app rating & feedback widget (Netlify Forms)
├── portal-questionnaire-generator.js          # Dynamic survey template generator (EN/ZH)
├── portal-static.js                           # Controller for standalone pages (nav, modals, i18n, URL sync)
├── portal-start.js, portal-start.css          # Interactive guided tour overlay
├── portal.css                                 # Responsive styles across desktop, tablet, and mobile
├── journey_schemas_modular.js                 # Schemas, question definitions, measure calculations
├── survey_data_2500.js                        # Built-in 600-row synthetic dataset (Agent domain, English)
├── survey_data_zh_2500.js                     # Built-in 600-row synthetic dataset (Agent domain, Traditional Chinese)
├── policyholder_data_2500.js                  # Built-in 600-row synthetic dataset (Retail Policyholder domain)
├── chart.min.js                               # Chart.js 4.5.1 (bundled locally)
├── papaparse.min.js                           # PapaParse 5.4.1 (bundled locally)
├── html2canvas.min.js                         # html2canvas 1.4.1 (bundled locally)
├── outfit.woff2, outfit-ext.woff2             # Outfit typography (bundled locally)
├── Questionnaire_Synthetic_Responses_v3.csv   # 10,000-row synthetic test CSV for upload verification
├── assets/                                    # Persona portraits & product overview video
├── LICENSE                                    # MIT License
└── README.md                                  # Platform overview and technical documentation
```

---

## 8. Data Privacy & Governance

- **100% Client-Side Processing**: All parsing, feature extraction, and matrix computations run locally on your device in the browser.
- **No Remote Survey Telemetry**: Uploaded CSV files and survey responses are never transmitted to any external server or cloud endpoint. The optional in-app rating widget (`portal-feedback.js`) submits only anonymous star ratings and comments to Netlify Forms — never any survey data or PII.
- **Offline Self-Contained**: All fonts, styling, icons, and libraries are locally bundled—operating seamlessly inside air-gapped or restricted enterprise networks.
- **Client-Side Persistence (This Device Only)**: Uploaded survey datasets are saved locally in the browser’s `IndexedDB` (`quan_persona_store`) so that your working data automatically reloads on page refresh or subsequent visits on that specific device and browser. Custom schemas, active domain selections, and language preferences are stored in browser `localStorage`.
- **Data Deletion & Shared Device Advisory**: Saved datasets remain in your browser until replaced by another CSV upload or explicitly purged by choosing **Restore Default Data** in the Data menu (which permanently deletes the saved dataset from IndexedDB). For shared or public workstations, users should always perform **Restore Default Data** before leaving. Edits to persona card text/photos are ephemeral in-memory and are not persisted.

---

## 9. License

This project is licensed under the [MIT License](LICENSE).  
Third-party vendor libraries (`Chart.js`, `PapaParse`, `html2canvas`) are released under their respective MIT licenses. Outfit typeface is licensed under the SIL Open Font License (OFL).
