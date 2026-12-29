# Methodology: Multi-Tier Optimisation Opportunity Engine

This document provides a technical and methodological specification of how **quan-persona** generates **Evidence-Based Optimisation Opportunities** across the entire analytics platform. 

Rather than treating opportunity recommendations as an isolated feature of a single screen, the platform implements a **four-tier analytical hierarchy** that surfaces actionable recommendations at four distinct operational altitudes:
1. **Journey Map (`#view-journeys`)**: Micro, per-cluster stage-by-stage technical and workflow friction.
2. **Service Blueprint (`#view-blueprint`)**: Overall cross-cluster business decision view distinguishing **universal bottlenecks** from **segment-specific gaps**, separating frontstage systems from backstage human support.
3. **Analytics & DB (`#view-analytics`)**: Macro, cross-functional business, capability, and marketing tool opportunities.
4. **Persona Dashboard (`#view-personas`)**: Segment-level coaching, behavioural archetype enablement, and adoption scaffolding.

---

## 1. Executive Summary & Multi-Tier Architecture

The platform operates on a deterministic, client-side **Evidence-Based Data-to-Action Pipeline**. Instead of relying on unconstrained generative AI, every recommendation is grounded in survey responses, quantitative rating differentials, behavioural indices, or validated keyword taxonomies.

```mermaid
flowchart TD
    subgraph RawData ["Survey Response Inputs"]
        R["Stage Satisfaction Ratings (1–5)"]
        P["Stage Friction & Pain Points"]
        T["Utilised Touchpoints & Official Systems"]
        V["Verbatim Qualitative Quotes (Q12–Q25)"]
        B["Behavioural & Demographic Vectors\n(TU, AR, Tenure, Client Base)"]
    end

    subgraph Engines ["Analytical Opportunity Engines (portal-app.js)"]
        E1["Tier 1: Journey Friction Gap Engine\n(ΔRs ≤ -0.25 & 12-Theme PAIN_THEMES)"]
        E2["Tier 2: Macro Capability & Quote Engine\n(Schema-Driven capabilityPillars)"]
        E3["Tier 3: Persona Enablement Engine\n(K-Means Archetype Cross-Tabulation)"]
        E4["Tier 4: Service Blueprint Prioritisation\n(Cross-Cluster Reach × Spread & Front/Backstage)"]
    end

    subgraph Outputs ["UI Presentation Tiers"]
        O1["Journey Map Cards\nAction Triad + Stage KPIs"]
        O2["Analytics & DB View\nDynamic Category Tabs & Contextual Opportunities"]
        O3["Persona Dashboard Cards\nRole-Based Coaching & Adoption Pathways"]
        O4["Service Blueprint View\nOverlaid Curves + P1/P2/P3 Decision Matrix"]
    end

    R --> E1
    P --> E1
    T --> E1
    E1 --> O1

    V --> E2
    E2 --> O2

    B --> E3
    E3 --> O3

    R --> E4
    P --> E4
    T --> E4
    B --> E4
    E4 --> O4
```

---

## 2. Multi-Tier Opportunity Comparison

The table below delineates how opportunity generation differs across each portal module:

| View / Module | Level of Analysis | Key Analytical Trigger / Methodology | Typical Recommendation Output | Primary Stakeholder |
| :--- | :--- | :--- | :--- | :--- |
| **Journey Map** | **Micro / Stage-level (Per Cluster)** | Rating Gap ($\Delta R_s \le -0.25$) & Step Pain Point Frequency (`PAIN_THEMES`) | Workflow fixes, UI streamlining, system latency reduction, step-level KPIs | UX Designers, Product Owners, Frontline Developers |
| **Service Blueprint** | **Overall / Cross-Cluster Decision** | Cross-cluster reach (`lowClusters / totalClusters`), cluster spread ($\Delta$), `measureIsPeople`, and AR rework signals | **P1 Universal Fix**, **P2 Targeted Fix**, or **P3 Maintain** priority matrix across Frontstage & Backstage lanes, with editable owner/action notes | Product Leaders, Service Designers, Operations Heads |
| **Analytics & DB** | **Macro / Capability-level** | Verbatim qualitative coding & schema-driven 5-pillar keyword classification (`schema.capabilityPillars`) | Marketing enablement, CRM automation, product knowledge search engines, SSO | Marketing Heads, Enterprise Architects, IT Operations |
| **Persona Dashboard** | **Segment / Persona-level** | Multi-dimensional K-Means clustering, Touchpoint Use (TU) & Abandonment/Rework Rate (AR) | Targeted coaching, role-based adoption interventions, tailored feature prioritisation | Sales Directors, Training Teams, Change Management |

---

## 3. Tier 1: Journey Map Opportunity Engine (Micro / Stage-Level)

The Journey Map identifies exactly where a process breaks down and specifies an engineering fix with measurable indicators.

### 3.1 Comparative Rating Gap Analysis *(Priority Bottlenecks)*
For a given stage $s \in \{1, \dots, S\}$ and a cohort of $N$ respondents:
$$\bar{R}_s = \frac{1}{N} \sum_{i=1}^N R_{i, s}$$
$$\bar{R}_{\text{journey}} = \frac{1}{S} \sum_{s=1}^S \bar{R}_s$$
$$\Delta R_s = \bar{R}_s - \bar{R}_{\text{journey}}$$

* **Threshold Condition**: If $\Delta R_s \le -0.25$, stage $s$ is flagged with an amber alert:
  > **Priority:** Rated $\bar{R}_s$ (e.g. 2.8), below the $\bar{R}_{\text{journey}}$ average across stages (e.g. 3.5).

### 3.2 Curated 12-Theme Friction Taxonomy (`PAIN_THEMES`)
Reported stage pains are matched against a structured dictionary defined in [`portal-app.js`](file:///Users/nsli_mac/persona_analytics_portal_v2/portal-app.js#L7816-L7825):

| Theme Key | Category Label | Sample Keywords (EN / ZH) | Targeted Design Intervention | Measurable Success KPI |
| :--- | :--- | :--- | :--- | :--- |
| `reentry` | **Duplicate data entry** | `re-enter`, `twice`, `re-key`, `重複輸入`, `重新鍵入` | Capture data once in the stage and auto-populate all downstream forms via a single source of truth. | Fields re-keyed per case; time to complete stage |
| `resubmit` | **Rejected documents** | `rejected`, `re-submit`, `退件`, `補件`, `駁回` | Pre-submission validation (format, completeness, inline preview) with explicit rejection reason codes. | First-time acceptance rate; re-uploads per case |
| `convert` | **Manual file conversion** | `convert`, `pdf`, `conversion`, `轉檔`, `掃描` | Ingestion of native file formats with automated server-side/in-app format conversion. | Manual conversion steps per case |
| `sync` | **Data out of sync** | `sync`, `mismatch`, `re-check`, `未同步`, `核對` | Bidirectional API syncing across platforms with visible "Last Synced" timestamps. | Manual re-checks per case; discrepancy reports |
| `switching` | **System / tab jumping** | `switching`, `tabs`, `multiple systems`, `來回切換` | Embedded contextual views and deeplinks within a single unified workspace. | Systems / tabs opened per case |
| `find` | **Unsearchable records** | `hunting`, `locate`, `version`, `找不到`, `版本` | Global fuzzy search, contextual task shortcuts, and deprecation of superseded form versions. | Time to locate correct form or historical record |
| `error` | **System crashes & errors** | `crash`, `bug`, `fail`, `當機`, `異常` | Standardised error diagnostics with recovery instructions; prioritisation of high-frequency exceptions. | Error rate per 100 transactions |
| `chase` | **Chasing for approval** | `chasing`, `follow up`, `催`, `主管`, `核准` | Self-service status tracking dashboards with automated milestone triggers and escalation notifications. | Manual follow-ups per case; approval turnaround |
| `login` | **Repeated logins & 2FA** | `session`, `password`, `logged out`, `登入`, `密碼` | Single Sign-On (SSO), biometric verification, and persistent remembered sessions. | Re-logins and password-reset tickets per week |
| `slow` | **System latency & lag** | `slow`, `delay`, `lag`, `latency`, `卡頓`, `延遲` | Local client-side caching, background sync, and draft auto-saving to prevent data loss. | Median response latency; in-stage abandonment |
| `approval` | **Underwriting delays** | `underwriting`, `too long`, `審核太久`, `進案` | Live queue transparency with automated fast-tracking for low-risk, fully compliant applications. | Underwriting cycle days; status inquiry volume |
| `notify` | **Missed notifications** | `notification`, `alert`, `miss`, `漏通知`, `提醒` | Real-time push notifications routed to a central notification inbox with read/unread tracking. | Missed deadline incidents; mean time to respond |

### 3.3 Touchpoint System Injection & Action Triad
1. **System Detection**: Intersects reported touchpoints with `officialSystems` in the survey schema.
2. **Context Injection**: Identifies the primary tool (e.g. `(most-used system here: Service System)`).
3. **Action Triad Synthesis**:
   * **Evidence**: Empirical prevalence, e.g. `Duplicate data entry · 42% (118/281)`.
   * **Action**: Concrete architectural remediation with tool context.
   * **Metric**: Quantifiable validation KPI.

---

## 4. Tier 2: Analytics & DB Opportunity Engine (Macro / Capability-Level)

The Analytics & DB module (`#analytics-view`) synthesises unstructured qualitative statements into strategic, enterprise-wide capability investments under **"Tool Opportunities"** ([`portal-app.js#L8302-L8435`](file:///Users/nsli_mac/persona_analytics_portal_v2/portal-app.js#L8302-L8435)).

### 4.1 Schema-Driven Dynamic Decoupling (`schema.capabilityPillars`)
To support non-insurance use cases (e.g. retail policyholders, hospital patients, customer service, or bespoke corporate surveys), the platform decouples the five capability buckets from hardcoded insurance text. Every schema in [`journey_schemas_modular.js`](file:///Users/nsli_mac/persona_analytics_portal_v2/journey_schemas_modular.js) declares a `capabilityPillars` specification:

```javascript
capabilityPillars: {
    sales:     { labelEn, labelZh, keywords: [...], opportunitiesEn, opportunitiesZh },
    relations: { labelEn, labelZh, keywords: [...], opportunitiesEn, opportunitiesZh },
    tools:     { labelEn, labelZh, keywords: [...], opportunitiesEn, opportunitiesZh },
    knowledge: { labelEn, labelZh, keywords: [...], opportunitiesEn, opportunitiesZh },
    other:     { labelEn, labelZh, keywords: [...], opportunitiesEn, opportunitiesZh }
}
```

When a user switches or edits the active schema in Schema Builder, `portal-app.js` dynamically:
1. Re-labels the category tab buttons via `renderQuoteCategoryTabs()`.
2. Re-indexes verbatim quote keyword scanning using the schema’s domain keyword array.
3. Renders the corresponding domain-adapted strategic opportunity cards in `switchQuoteCategory(cat)`.

---

### 4.2 Domain-Specific Preset Implementations

| Capability Key | 👤 Insurance Sales Agent (`agent`) | 🛡️ Retail Policyholder (`policyholder`) | 🏥 Hospital Patient (`patient`) | ➕ Custom / Blank Schema |
| :--- | :--- | :--- | :--- | :--- |
| **`sales`** | **Sales Pitch Communication**<br>• Script library with 1-click LINE sharing<br>• Scenario objection simulations | **Coverage Inquiry & Consultation**<br>• Interactive coverage gap calculator<br>• Side-by-side plan comparison wizard | **Doctor-Patient Communication**<br>• Pre-visit symptom & question checklist<br>• Multilingual care plan summaries | **Stakeholder Communication**<br>• Centralised communication hub<br>• Structured interaction playbooks |
| **`relations`** | **Customer Relationship Management**<br>• Automated anniversary & care pushes<br>• Family wealth succession tree graph | **Dedicated Agent Interaction**<br>• In-app authenticated agent chat<br>• Proactive policy milestone alerts | **Care Coordination & Follow-Up**<br>• Automated medication & rehab pushes<br>• Shared caregiver health dashboard | **Relationship & Service Care**<br>• Automated milestone notifications<br>• Multi-party account history view |
| **`tools`** | **Digital Tool Familiarity**<br>• Biometric SSO & session persistence<br>• Two-way Google/Apple calendar sync | **Self-Service App Usability**<br>• Biometric fast-login & e-policy wallet<br>• Streamlined mobile profile updates | **Patient Portal & Mobile Booking**<br>• 1-Click mobile booking & calendar sync<br>• Live outpatient queue distance paging | **Platform Usability**<br>• Single Sign-On across devices<br>• Streamlined form input fields |
| **`knowledge`** | **Insurance Knowledge**<br>• Fuzzy-search clause database<br>• 1-minute visual policy audit charts | **Policy Clauses & Transparency**<br>• Plain-language clause AI assistant<br>• Dynamic dividend & value charts | **Diagnosis & Treatment Literacy**<br>• Visual lab report trend charts<br>• Photo pill identification guide | **Domain Knowledge Retrieval**<br>• Intelligent fuzzy knowledge search<br>• Visual decision guidance reports |
| **`other`** | **Device/System Familiarity**<br>• Progress transparency & e-signatures<br>• Real-time supervisor dashboard | **Claims & Payment Operations**<br>• OCR paperless claims with progress bar<br>• Consolidated family billing autopay | **Waiting Time & Checkout Efficiency**<br>• Mobile self-checkout via Apple Pay<br>• Multidisciplinary exam routing | **System Reliability**<br>• Real-time queue transparency<br>• Offline caching & background sync |

---

### 4.3 Verbatim Keyword Classification Pipeline
When survey data loads, [`portal-app.js#L9252-L9328`](file:///Users/nsli_mac/persona_analytics_portal_v2/portal-app.js#L9252-L9328) retrieves the active keywords directly from the schema:
```javascript
const activeSchemaObj = getActiveJourneySchema();
const activePillars = activeSchemaObj?.capabilityPillars;

const salesKeywords = activePillars?.sales?.keywords || [...defaultSales];
const relationsKeywords = activePillars?.relations?.keywords || [...defaultRelations];
const toolsKeywords = activePillars?.tools?.keywords || [...defaultTools];
const knowledgeKeywords = activePillars?.knowledge?.keywords || [...defaultKnowledge];
const otherKeywords = activePillars?.other?.keywords || [...defaultOther];
```
This guarantees that healthcare text (e.g., *clinic, doctor, prescription*) or customer service text (*self-service, coverage, claim*) routes accurately into its respective capability bucket rather than falling into an unclassified mismatch.

---

## 5. Tier 3: Persona Dashboard Opportunity Engine (Segment / Persona-Level)

The Persona Dashboard (`#dashboard-view`) grounds opportunities in individual behavioral clusters discovered via K-Means++ and DBSCAN. It answers: *"Who needs which enablement intervention?"*

### 5.1 Behavioural Triggers for Archetype Opportunities
Opportunities at the persona tier are triggered by the joint distribution of two core indices:
1. **Touchpoint Use (TU)**: Standardised score ($0–100$) reflecting digital tool adoption breadth and channel versatility.
2. **Abandonment and Rework Rate (AR)**: Frequency of re-doing steps, experiencing friction, or falling back to paper and manual support.

```mermaid
quadrantChart
    title Persona Behavioural Quadrant & Intervention Strategy
    x-axis Low Touchpoint Use (TU) --> High Touchpoint Use (TU)
    y-axis Low Rework Rate (AR) --> High Rework Rate (AR)
    quadrant-1 Frustrated Power Users (System Bottleneck Fixes)
    quadrant-2 At-Risk Strugglers (High-Touch Guided Scaffolding)
    quadrant-3 Traditional Reluctants (Gradual Digital Transition)
    quadrant-4 Efficient Champions (Advanced Tooling & Referral Engines)
```

### 5.2 Tailored Intervention Playbooks
* **High TU / Low AR (Efficient Champions / Growth Leaders)**:
  * *Opportunity Focus*: Advanced commercial enablement, high-value referral network mapping, automated wealth management toolkits.
  * *Intervention*: Remove quota caps on lead ingestion; provide early access to beta AI advisory features.
* **High TU / High AR (Frustrated Digital Users)**:
  * *Opportunity Focus*: System stability, cross-platform data synchronization, single-source-of-truth customer profiles.
  * *Intervention*: Eliminate double data entry; deploy pre-submission document validation to eliminate underwriting rejections.
* **Low TU / High AR (Struggling Traditionalists / Rookies)**:
  * *Opportunity Focus*: Foundational onboarding wizards, simplified high-contrast UI modes, in-app step-by-step guidance.
  * *Intervention*: Pair with senior digital mentors; provide modular scenario simulations rather than comprehensive technical manuals.
* **Low TU / Low AR (Steady Offline Relationship Builders)**:
  * *Opportunity Focus*: Hybrid physical-digital bridges, print-friendly visual summaries, mobile-friendly anniversary reminders.
  * *Intervention*: Minimalist tool interfaces requiring zero data maintenance; automated background syncing.

---

## 6. Tier 4: Service Blueprint Cross-Cluster Prioritisation Engine (`#view-blueprint`)

While **Journey Map** inspects each behavioural cluster individually, **Service Blueprint** synthesises all respondents into a single business-decision view (`renderBlueprintView()` and `renderServiceBlueprint()` in `portal-app.js`).

### 6.1 Cross-Cluster Stage Classification (`computeCrossClusterJourneySummary()`)
For every journey stage $s$, the engine evaluates the overall mean rating $\bar{R}_s$, the number of clusters scoring below $3.0$ (`lowClusters`), and the spread between the highest- and lowest-scoring clusters ($\Delta_s = \max_c R_{c,s} - \min_c R_{c,s}$):

| Priority Tier | Classification Rule | Business Interpretation |
| :--- | :--- | :--- |
| **🔴 P1 · Universal Fix** (*Universal Bottleneck*) | $\bar{R}_s < 3.0$ **or** $\ge 60\%$ of clusters score $< 3.0$ | Systemic friction affecting most segments — prioritise platform-wide fixes first. |
| **🟡 P2 · Targeted Fix** (*Segment Gap*) | $\Delta_s \ge 0.7$ **or** $\ge 1$ cluster scores $< 3.0$ **or** $\bar{R}_s < 3.5$ | Uneven experience across segments — design targeted enablement or role-specific UX improvements. |
| **🟢 P3 · Maintain / Optimise** (*Strong Stage*) | Otherwise | Performing well across clusters — maintain quality and optimise incrementally. |

### 6.2 Five-Lane Blueprint Alignment & Frontstage/Backstage Separation
Below an **Overlaid Cross-Cluster Emotional Curve** (plotting every cluster's curve behind the overall average), each stage is decomposed into five lanes separated by the **Line of Interaction** and **Line of Visibility**:
1. **User Actions**: Aggregated actions across all respondents at stage $s$.
2. **Frontstage Touchpoints**: Locations, digital systems, apps, and physical channels (all stage tools not classified as people).
3. **Backstage & Human Support**: Human-assist touchpoints (automatically separated via `measureIsPeople()`) combined with Abandonment & Rework (`AR`) manual-fallback signals (`measureTextHasPhrase()`), revealing where staff or colleagues absorb system friction.
4. **Pain Points & Impact**: Top stage pain points paired with cross-cluster reach (`lowClusters / totalClusters` and spread $\Delta_s$).
5. **Business Decision & Action**: Priority badge (**P1 / P2 / P3**), stage-level optimisation recommendation (`buildStageOpportunity()`), and an editable per-stage owner/action note persisted locally in `localStorage`.

---

## 7. Strategic Value & Implementation Governance

1. **Full-Spectrum Alignment**: Connects granular software bug fixes (Tier 1) to strategic IT capabilities (Tier 2), workforce training programmes (Tier 3), and executive cross-cluster roadmapping (Tier 4).
2. **Auditable & Defensible**: Eliminates speculative roadmap prioritisation by tying every suggestion directly to verified respondent counts ($n/N$), mean rating differentials ($\Delta R_s$), cross-cluster spread ($\Delta_s$), or behavioural metrics.
3. **Engineering-Ready Specifications**: Formulates recommendations with designated target systems, concrete architectural patterns (SSO, client cache, API sync), and measurable success criteria.
4. **Client-Side Data Privacy**: All four engines evaluate in real-time ($<20\text{ ms}$) within the client's browser using pure JavaScript, ensuring enterprise respondent data never leaves the client perimeter.
