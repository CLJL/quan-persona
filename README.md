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

## 3. The Three Analytical Lenses

The platform provides three synchronised viewpoints to inspect findings:

| Lens | Strategic Focus | Key Capabilities |
| :--- | :--- | :--- |
| **Persona Dashboard** | *Who your respondents are* | Deep-dive profile per empirical cluster: demographics, daily working hour allocations, preferred tools, core conflict quotes, and exportable, high-resolution persona cards (PNG). |
| **Journey Map** | *What they experience step-by-step* | Stage-by-stage satisfaction trajectory, emotional sentiment curves, actions, environments, and friction points—paired with an actionable **Optimisation Opportunity** and target KPI per stage. |
| **Analytics & Database** | *Macro data distribution & clustering rigor* | Real-time K slider (K = 2 to 10, suggested 3 to 8), automated **K-Check** stability and silhouette score evaluation, radar attribute comparisons, dimension cross-tabulations, and an interactive respondent directory. |

---

## 4. Multi-Domain Flexibility & Schema Customisation

**quan-persona** is not restricted to insurance agents. It operates on a modular schema-driven architecture:

- **Built-in Reference Domains**:
  - `👤 Insurance Sales Agent`: Field sales dynamics, shadow tool usage, and mobile workflow pain points.
  - `🛡️ Retail Policyholder`: Customer self-service portals, onboarding friction, claim clarity, and digital trust.
  - `🏥 Hospital Patient Journey`: Clinical service pathways, consultation touchpoints, and discharge coordination.
  - `➕ Custom Schemas`: User-defined research architectures tailored to any B2B or B2C service context.
- **Modular Schema Designer & In-Portal Customiser**:
  - Open the in-portal **Schema Builder** modal directly from the top toolbar (`Customise Schema`) or use the standalone designer ([`modular_questionnaire.html`](modular_questionnaire.html)).
  - Add, edit, or re-order stages, rating dimensions, skills, and qualitative prompts in English and Traditional Chinese.
  - Automatic calculation of measure coverage (ensuring questions properly map to WP, AR, PR, and SUP).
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
2. DBSCAN Density Clustering ──► Isolates Outliers & Noise
   │
   ▼
3. Inlier Normalisation (Z-score standardisation)
   │
   ▼
4. K-Means Clustering (K = 2 to 10, suggested 3 to 8, interactive)
   │
   ▼
5. Silhouette & Stability Evaluation (Automated K-Choice Validation)
   │
   ▼
6. Multi-Lens Visualisation (Personas, Journey Maps, Radar Analytics)
```

1. **DBSCAN Filtering**: DBSCAN identifies potential outliers and noise points based on the density and distribution of the uploaded survey data. The proportion of responses classified as noise varies depending on the dataset characteristics and clustering parameters.
2. **K-Means Clustering ($K = 2$ to $10$)**: Partitions inliers into $K$ empirical clusters based on Euclidean distance across normalised behavioural vectors. While theoretical K-means and silhouette scoring allow $K \ge 2$, the user-facing interactive slider offers $K = 2$ through $K = 10$ (defaulting to 5). We suggest $K = 3$ to $8$: in our experience a two-group split rarely gives enough to design for, and more than 8 clusters would quickly become unwieldy. This range is based on our experience, not a published rule, and we welcome further examination to determine the best range.
3. **Automated K-Check ($K = 2$ to $10$)**: Evaluates silhouette coefficients and centroid stability (subsample Adjusted Rand Index) across $K = 2$ through $K = 10$ (limited on small datasets to at most one group per three respondents) to guide researchers toward optimal mathematical and practical cluster boundaries.
4. **Deterministic Reproducibility**: Seeded clustering guarantees that uploading the same dataset always reproduces identical cluster assignments.
5. **Evidence-Based Gate**: Before generating behavioural segments and statistical personas, the platform applies a minimum sample-size gate (mirroring the in-app FAQ):
   - **Minimum sample size**: Drawing on Nielsen Norman Group's statistical persona guidelines, at least $N \ge 100$ valid respondents, with $500+$ recommended.

   This threshold is a preliminary data adequacy safeguard, not a guarantee of statistical validity: reliability also depends on data quality, cluster separation, cluster size, stability and behavioural interpretability. Datasets below 100 valid respondents default to single-cohort analysis (`All Respondents`), preventing unsupported behavioural segmentation while preserving descriptive insights. For pilot studies, methodological experimentation and UI prototyping, researchers can explicitly enable **Exploratory Mode**, which permits clustering below 100 (subject to technical execution requirements). Every view then shows an advisory that the segmentation has not been validated.

   The gate is the first of **three layers of research assurance**, shown together in the *Analytics & DB* cluster panel. Passing Layer 1 does not imply passing Layers 2 and 3:

   | Layer | Research question | What the platform checks |
   | :--- | :--- | :--- |
   | **1 · Data adequacy** (before clustering) | Do we have enough data to attempt segmentation? | $N \ge \max(100, 10d)$ over **valid** respondents (answered ≥ 80% of usable features) and $d$ = features **actually used** (a feature answered by < 50% of respondents, or with no variation, is excluded and reported; missing answers filled with defaults do not count as data). |
   | **2 · Cluster quality** (during clustering) | Does the data contain meaningful and stable groupings? | K diagnostics (silhouette ≥ 0.25 for separation; resampling stability ARI ≥ 0.6), minimum cluster population (larger of 10 respondents or 5% of clustered respondents, flagged ⚠️ on the tab), and outlier share (warning above 25% set aside by DBSCAN). |
   | **3 · Persona validation** (after clustering) | Do these groupings represent meaningful user behaviours? | A per-persona researcher checklist on the Persona Dashboard: behaviourally interpretable, triangulated with qualitative research, relevant and actionable. Personas stay *unvalidated* until all three are confirmed (✓ on the tab). Stored in the browser only. |

   The silhouette, ARI, cluster-size and completeness cut-offs are the platform's own working rules (`QUALITY` in `portal-clustering.js`), not published standards.

---

## 6. Quick Start

### Running Locally
No Node.js, Python, or local web server is required.
1. Download or clone this repository.
2. Double-click [`index.html`](index.html) to open the analytics platform directly in any modern browser (Chrome, Edge, Safari, Firefox).
3. Open [`about.html`](about.html) for product philosophy, audience profiles, and methodology, or [`faq.html`](faq.html) for common questions and data governance details.
4. Click the **Tutorial** button in the navigation rail for an interactive guided tour.

### Exploring Data & Fieldwork Templates
- **Explore Pre-loaded Datasets**: Use the top-bar domain dropdown to instantly explore 2,500 synthetic agent responses or policyholder profiles.
- **Download Questionnaire Templates**: Click the **Download Questionnaire Template** icon in the top toolbar to generate a ready-to-field, printable survey form matching your active schema in English or Traditional Chinese.
- **Upload Custom Survey CSV**:
  1. Open the **CSV Column Guide** to review required headers or download the pre-formatted CSV template.
  2. Click **Upload CSV Document** (`.csv`) to trigger automated column fuzzy-matching.
  3. Confirm column alignments in the mapping preview modal and explore your custom personas.

---

## 7. Repository Structure

```text
├── index.html                                 # Core analytics platform (UI, clustering engine, visualisations)
├── about.html                                 # Standalone About Us, methodology, and audience profile page
├── faq.html                                   # Standalone Frequently Asked Questions & Data Privacy page
├── modular_questionnaire.html                 # Standalone modular schema & questionnaire designer
├── Modular_Questionnaire_Template_EN.html     # Ready-to-print survey template (English)
├── Modular_Questionnaire_Template_ZH.html     # Ready-to-print survey template (Traditional Chinese)
├── journey_schemas_modular.js                 # Schemas, question definitions, measure calculations
├── portal-questionnaire-generator.js          # Dynamic survey template generator (EN/ZH)
├── portal-static.js                           # Controller for standalone pages (nav, modals, i18n)
├── portal-start.js, portal-start.css          # Onboarding tutorial overlay & step-by-step tour
├── survey_data_2500.js                        # Built-in synthetic dataset (Agent domain, English)
├── survey_data_zh_2500.js                     # Built-in synthetic dataset (Agent domain, Traditional Chinese)
├── policyholder_data_2500.js                  # Built-in synthetic dataset (Retail Policyholder domain)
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
- **No Remote Telemetry**: Uploaded CSV files are never transmitted to any external server or cloud endpoint.
- **Offline Self-Contained**: All fonts, styling, icons, and libraries are locally bundled—operating seamlessly inside air-gapped or restricted enterprise networks.
- **Client-Side Persistence (This Device Only)**: Uploaded survey datasets are saved locally in the browser’s `IndexedDB` (`quan_persona_store`) so that your working data automatically reloads on page refresh or subsequent visits on that specific device and browser. Custom schemas, active domain selections, and language preferences are stored in browser `localStorage`.
- **Data Deletion & Shared Device Advisory**: Saved datasets remain in your browser until replaced by another CSV upload or explicitly purged by choosing **Restore Default Data** in the Data menu (which permanently deletes the saved dataset from IndexedDB). For shared or public workstations, users should always perform **Restore Default Data** before leaving. Edits to persona card text/photos are ephemeral in-memory and are not persisted.

---

## 9. License

This project is licensed under the [MIT License](LICENSE).  
Third-party vendor libraries (`Chart.js`, `PapaParse`, `html2canvas`) are released under their respective MIT licenses. Outfit typeface is licensed under the SIL Open Font License (OFL).
