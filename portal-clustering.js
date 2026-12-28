/* quan-persona - Dynamic Clustering & Unsupervised Discovery Module */
// K-Means++, DBSCAN outlier isolation, silhouette analysis, and K choice validation

        // ==================== AI DATA-DRIVEN CLUSTER DISCOVERY (K-MEANS) ====================
        // Unlike classifyRespondent() above, which sorts agents into archetypes that were
        // DEFINED IN ADVANCE by qualitative research (tenure bands / role labels), the
        // functions below run genuine unsupervised clustering: the algorithm is given no
        // labels and no predefined groups, and discovers whatever structure exists in the
        // multi-dimensional skill/satisfaction data on its own.

        let CLUSTER_FEATURES = [
            { key: 'Skill_Device',              label: 'Device/System Familiarity' },
            { key: 'Skill_Knowledge',            label: 'Insurance Knowledge' },
            { key: 'Skill_Sales_Pitch',          label: 'Sales Pitch Skills' },
            { key: 'Skill_Customer_Relations',   label: 'Customer Relationship Management' },
            { key: 'Skill_Digital_Tools',        label: 'Digital Tool Familiarity' },
            { key: 'Journey_1_Rating',           label: 'Stage 1 Satisfaction' },
            { key: 'Journey_2_Rating',           label: 'Stage 2 Satisfaction' },
            { key: 'Journey_3_Rating',           label: 'Stage 3 Satisfaction' },
            { key: 'Journey_4_Rating',           label: 'Stage 4 Satisfaction' },
            { key: 'Journey_5_Rating',           label: 'Stage 5 Satisfaction' },
            { key: 'Journey_6_Rating',           label: 'Stage 6 Satisfaction' },
            { key: '_wp100',                     label: 'Touchpoint Use (TU)' },
            { key: '_ar100',                     label: 'Abandonment and Rework Rate (AR)' },
            { key: '_pr100',                     label: 'Human-Assist Reliance (PR)' }
        ];

        // Which of WP / AR / PR have source questions in the uploaded data. Built-in demo data is fully measured.
        function getMeasureStatus() {
            if (window.userUploadedCustomFile === true && window.__measureStatus) return window.__measureStatus;
            return { WP: true, AR: true, PR: true };
        }

        function updateClusterFeatures() {
            if (typeof getActiveJourneySchema !== 'function') return;
            const schema = getActiveJourneySchema();
            const m = (schema && schema.metrics) ? schema.metrics : [];
            const s = (schema && schema.stages) ? schema.stages : [];
            const isZh = (currentLang === 'zh');
            
            CLUSTER_FEATURES = [];
            
            // 1. Dynamic dimensions
            m.forEach((metric, idx) => {
                let lbl;
                if (isZh) {
                    lbl = metric.labelZh || metric.label;
                } else {
                    lbl = (metric.label && !/[\u4e00-\u9fff]/.test(metric.label))
                        ? metric.label
                        : ((typeof DEFAULT_JOURNEY_SCHEMAS !== 'undefined' && DEFAULT_JOURNEY_SCHEMAS[schema.id]?.metrics?.[idx]?.label) || `Dimension ${idx + 1}`);
                }
                CLUSTER_FEATURES.push({
                    key: metric.key || `Skill_Dim_${idx + 1}`,
                    label: lbl || `Dimension ${idx + 1}`
                });
            });

            // 2. Dynamic stages
            s.forEach((stage, idx) => {
                let stageTitle;
                if (isZh) {
                    stageTitle = stage.titleZh || stage.title;
                } else {
                    stageTitle = (stage.title && !/[\u4e00-\u9fff]/.test(stage.title))
                        ? stage.title
                        : ((typeof DEFAULT_JOURNEY_SCHEMAS !== 'undefined' && DEFAULT_JOURNEY_SCHEMAS[schema.id]?.stages?.[idx]?.title) || `Stage ${idx + 1}`);
                }
                const lbl = isZh ? `${stageTitle} 滿意度` : `${stageTitle} Satisfaction`;
                CLUSTER_FEATURES.push({
                    key: `Journey_${idx + 1}_Rating`,
                    label: lbl || `Stage ${idx + 1} Satisfaction`
                });
            });

            // 3. Behavioural Indices (WP, AR, PR)
            // A measure with no source questions in the schema/CSV is left out ("not measured")
            const ms = getMeasureStatus();
            if (ms.WP) CLUSTER_FEATURES.push({ key: '_wp100', label: isZh ? '接觸點使用度 (TU)' : 'Touchpoint Use (TU)' });
            if (ms.AR) CLUSTER_FEATURES.push({ key: '_ar100', label: isZh ? '放棄與重工率 (AR)' : 'Abandonment and Rework Rate (AR)' });
            if (ms.PR) CLUSTER_FEATURES.push({ key: '_pr100', label: isZh ? '人力協助依賴度 (PR)' : 'Human-Assist Reliance (PR)' });
        }

        const ARCHETYPE_LABELS = { explorer: 'Explorer', expert: 'Expert', optimizer: 'Optimiser', skeptic: 'Skeptic', parttimer: 'Part-timer' };
        const CLUSTER_COLORS = ['#8b5cf6', '#54a0ff', '#1dd1a1', '#ff9f43', '#ff6b6b', '#f5c518', '#a29bfe', '#fd79a8', '#00cec9', '#d4a373'];



        function normalizeScore(val, scaleType) {
            let n = typeof val === 'string' ? parseFloat(val) : val;
            if (n === undefined || n === null || isNaN(n)) return 50;
            if (scaleType === '1-5') {
                // Uploaded matrix answers are already converted to 0-100 by the CSV parser; a raw 1-5 rating is never above 5 or below 1.
                if (n > 5 || n < 1) return Math.max(0, Math.min(100, n));
                return Math.max(0, Math.min(100, ((n - 1) / 4) * 100));
            } else if (scaleType === '1-7') {
                return Math.max(0, Math.min(100, ((n - 1) / 6) * 100));
            } else if (scaleType === '1-10') {
                return Math.max(0, Math.min(100, ((n - 1) / 9) * 100));
            } else if (scaleType === '0-100') {
                return Math.max(0, Math.min(100, n));
            }
            // Smart auto-detection fallback
            if (n <= 5.0) return Math.max(0, Math.min(100, ((n - 1) / 4) * 100));
            if (n <= 10.0) return Math.max(0, Math.min(100, ((n - 1) / 9) * 100));
            return Math.max(0, Math.min(100, n));
        }

        // Build a 14-dimension feature vector per agent, falling back to the agent's
        // research-defined archetype's static skill profile only when raw survey fields
        // are genuinely missing (e.g. mock/demo data with no per-respondent skill columns).
        function extractClusterVector(agent) {
            const num = (v, def) => {
                const n = typeof v === 'string' ? parseFloat(v) : v;
                return (typeof n === 'number' && !isNaN(n)) ? n : def;
            };

            const schema = typeof getActiveJourneySchema === 'function' ? getActiveJourneySchema() : null;
            const metrics = (schema && schema.metrics) ? schema.metrics : [];
            const stages = (schema && schema.stages) ? schema.stages : [];

            const vector = [];

            // 1. Dynamic Dimensions normalised 0-100
            metrics.forEach((m, idx) => {
                let val = agent[m.key];
                if (val === undefined || val === null || isNaN(parseFloat(val))) {
                    if (m.key === 'Skill_Device' && agent.Skill_Device_Familiarity !== undefined) val = agent.Skill_Device_Familiarity;
                    else if (agent[`Skill_Dim_${idx + 1}`] !== undefined) val = agent[`Skill_Dim_${idx + 1}`];
                    else if (agent[`Dim_${idx + 1}`] !== undefined) val = agent[`Dim_${idx + 1}`];
                    else val = 50;
                }
                vector.push(normalizeScore(val, m.scaleType || '0-100'));
            });

            // 2. Journey Stage Ratings normalised 0-100
            stages.forEach((st, idx) => {
                const stepNum = idx + 1;
                let rVal = agent[`Journey_${stepNum}_Rating`];
                if (rVal === undefined || rVal === null || isNaN(parseFloat(rVal))) {
                    if (agent[`Task${stepNum}_rating`] !== undefined) rVal = agent[`Task${stepNum}_rating`];
                    else rVal = 3.0;
                }
                vector.push(normalizeScore(rVal, '1-5'));
            });

            // 3. Behavioural Indices (WP, AR, PR) - always keep vector aligned with CLUSTER_FEATURES
            const ms = getMeasureStatus();
            if (ms.WP) vector.push(num(agent.wp, 2.5) * 20);
            if (ms.AR) vector.push(num(agent.ar, 2.0) * 20);
            if (ms.PR) vector.push(num(agent.pr, 2.5) * 20);

            return vector;
        }

        function standardizeMatrix(matrix) {
            const n = matrix.length, dims = matrix[0].length;
            const means = new Array(dims).fill(0), stds = new Array(dims).fill(0);
            for (let j = 0; j < dims; j++) {
                let sum = 0;
                for (let i = 0; i < n; i++) sum += matrix[i][j];
                means[j] = sum / n;
            }
            for (let j = 0; j < dims; j++) {
                let sq = 0;
                for (let i = 0; i < n; i++) sq += Math.pow(matrix[i][j] - means[j], 2);
                stds[j] = Math.sqrt(sq / n) || 1;
            }
            const standardized = matrix.map(row => row.map((v, j) => (v - means[j]) / stds[j]));
            return { standardized, means, stds };
        }

        // Generates `count` progressively lighter shades of a hex colour, used to build
        // chart palettes from a cluster's single assigned colour instead of a hardcoded
        // palette per fixed archetype.
        function shadeColorPalette(hex, count) {
            const h = hex.replace('#', '');
            const r = parseInt(h.substring(0, 2), 16), g = parseInt(h.substring(2, 4), 16), b = parseInt(h.substring(4, 6), 16);
            const shades = [];
            for (let i = 0; i < count; i++) {
                const t = i / Math.max(1, count - 1); // 0 (base color) -> 1 (near white)
                const rr = Math.round(r + (255 - r) * t * 0.7);
                const gg = Math.round(g + (255 - g) * t * 0.7);
                const bb = Math.round(b + (255 - b) * t * 0.7);
                shades.push(`rgb(${rr}, ${gg}, ${bb})`);
            }
            return shades;
        }

        function parseTenureValue(expStr) {
            if (!expStr) return 5.0;
            const s = String(expStr).toLowerCase();
            if (s.includes('under 1') || s.includes('less than 1') || s.includes('未滿') || s.includes('1年以下')) return 0.5;
            if (s.includes('1-3') || s.includes('1~3') || s.includes('1–3') || s.includes('1到3')) return 2.0;
            if (s.includes('3-5') || s.includes('3~5') || s.includes('3–5') || s.includes('3到5')) return 4.0;
            if (s.includes('5-10') || s.includes('5~10') || s.includes('6-10') || s.includes('6~10') || s.includes('6–10') || s.includes('5–10')) return 7.5;
            if (s.includes('10-15') || s.includes('10~15') || s.includes('11-15') || s.includes('11~15') || s.includes('11–15') || s.includes('10–15')) return 12.5;
            if (s.includes('15-20') || s.includes('15~20') || s.includes('16-20') || s.includes('16~20') || s.includes('16–20') || s.includes('15–20')) return 17.5;
            if (s.includes('20-25') || s.includes('20~25') || s.includes('21-25') || s.includes('21~25') || s.includes('21–25') || s.includes('20–25')) return 22.5;
            if (s.includes('25-30') || s.includes('25~30') || s.includes('26-30') || s.includes('26~30') || s.includes('26–30') || s.includes('25–30')) return 27.5;
            if (s.includes('30+') || s.includes('30年') || s.includes('over 30') || s.includes('more than 30')) return 35.0;
            const m = s.match(/(\d+)/);
            if (m) return parseFloat(m[1]);
            return 5.0;
        }

        let _clusterSeed = 42;
        function seededRandom() {
            const x = Math.sin(_clusterSeed++) * 10000;
            return x - Math.floor(x);
        }
        function resetClusterSeed() {
            _clusterSeed = 42;
        }

        function euclideanDist(a, b) {
            let s = 0;
            for (let i = 0; i < a.length; i++) s += Math.pow(a[i] - b[i], 2);
            return Math.sqrt(s);
        }

        // K-means++ initialization: spreads initial centroids apart (weighted by distance)
        // rather than picking them fully at random, which gives more stable convergence.
        function kmeansPlusPlusInit(data, k) {
            const centroids = [data[Math.floor(seededRandom() * data.length)].slice()];
            while (centroids.length < k) {
                const distances = data.map(point => {
                    let minD = Infinity;
                    for (const c of centroids) minD = Math.min(minD, euclideanDist(point, c));
                    return minD * minD;
                });
                const sum = distances.reduce((a, b) => a + b, 0);
                let r = seededRandom() * sum, idx = 0;
                for (; idx < distances.length; idx++) {
                    r -= distances[idx];
                    if (r <= 0) break;
                }
                centroids.push(data[Math.min(idx, data.length - 1)].slice());
            }
            return centroids;
        }

        // Flat copy of a point set (cached), so the hot loops run on one typed array instead of arrays of arrays
        const __flatCache = new WeakMap();
        function flattenPoints(data) {
            let f = __flatCache.get(data);
            if (f) return f;
            const dims = data[0].length;
            f = new Float64Array(data.length * dims);
            for (let i = 0; i < data.length; i++) { const row = data[i], o = i * dims; for (let d = 0; d < dims; d++) f[o + d] = row[d]; }
            __flatCache.set(data, f);
            return f;
        }

        function kmeansRun(data, k, maxIter = 100) {
            const init = kmeansPlusPlusInit(data, k);
            const n = data.length, dims = data[0].length;
            const flat = flattenPoints(data);
            let cent = new Float64Array(k * dims);
            for (let c = 0; c < k; c++) for (let d = 0; d < dims; d++) cent[c * dims + d] = init[c][d];
            const assignments = new Array(n).fill(0);
            for (let iter = 0; iter < maxIter; iter++) {
                let changed = false;
                for (let i = 0; i < n; i++) {
                    const o = i * dims;
                    let minD = Infinity, best = 0;
                    for (let c = 0; c < k; c++) {
                        const co = c * dims;
                        let sum = 0;
                        for (let d = 0; d < dims; d++) { const diff = flat[o + d] - cent[co + d]; sum += diff * diff; if (sum >= minD) break; }
                        if (sum < minD) { minD = sum; best = c; }
                    }
                    if (assignments[i] !== best) changed = true;
                    assignments[i] = best;
                }
                const nc = new Float64Array(k * dims);
                const counts = new Array(k).fill(0);
                for (let i = 0; i < n; i++) {
                    const a = assignments[i], o = i * dims, co = a * dims;
                    counts[a]++;
                    for (let d = 0; d < dims; d++) nc[co + d] += flat[o + d];
                }
                for (let c = 0; c < k; c++) {
                    const co = c * dims;
                    if (counts[c] === 0) { const r = data[Math.floor(seededRandom() * n)]; for (let d = 0; d < dims; d++) nc[co + d] = r[d]; }
                    else for (let d = 0; d < dims; d++) nc[co + d] /= counts[c];
                }
                cent = nc;
                if (!changed) break;
            }
            const centroids = [];
            for (let c = 0; c < k; c++) centroids.push(Array.from(cent.subarray(c * dims, (c + 1) * dims)));
            let inertia = 0;
            for (let i = 0; i < n; i++) inertia += Math.pow(euclideanDist(data[i], centroids[assignments[i]]), 2);
            return { assignments, centroids, inertia };
        }

        // Clustering objective:
        //   'unconstrained' = pure statistical K-means (minimum within-cluster variance; preserves small natural groups)
        //   'balanced'      = size-constrained / design-oriented K-means (penalises very small clusters)
        window.__clusteringObjective = window.__clusteringObjective || 'unconstrained';
        function getClusteringObjective() {
            return window.__clusteringObjective === 'balanced' ? 'balanced' : 'unconstrained';
        }
        function setClusteringObjective(mode) {
            window.__clusteringObjective = (mode === 'balanced') ? 'balanced' : 'unconstrained';
            const sel = document.getElementById('cluster-objective-select');
            if (sel) sel.value = window.__clusteringObjective;
            if (typeof runClusterDiscovery === 'function') runClusterDiscovery({ recluster: true, runKCheck: true });
            if (typeof renderAll === 'function') renderAll();
        }
        window.setClusteringObjective = setClusteringObjective;

        // Run K-means multiple times from different random starts and keep the lowest-error
        // result, since K-means can converge to a poor local minimum on a single run.
        function kmeansBestOf(data, k, restarts = 25, objective) {
            const mode = objective || getClusteringObjective();
            let best = null;
            let bestScore = Infinity;
            for (let r = 0; r < restarts; r++) {
                const result = kmeansRun(data, k);
                let score = result.inertia;
                if (mode === 'balanced') {
                    const counts = new Array(k).fill(0);
                    result.assignments.forEach(c => counts[c]++);
                    const minCount = Math.min(...counts);
                    const minThreshold = Math.min(45, Math.floor(data.length * 0.08));
                    if (minCount < minThreshold) {
                        score = result.inertia * (1000.0 * (minThreshold - minCount));
                    }
                }
                if (score < bestScore) {
                    bestScore = score;
                    best = result;
                }
            }
            return best;
        }

        // ==================== DYNAMIC (DATA-DRIVEN) CLUSTERING SYSTEM ====================
        // Clusters agents dynamically via unsupervised K-means over standardised 14-dimensional
        // feature vectors (skills + stage satisfaction + SUP/WP/AR/PR). An initial DBSCAN stage
        // isolates statistical outliers into a dedicated noise cohort.
        //
        // The cluster count K is fully user-adjustable (K=2..10, suggested 3..8) via the AI Clustering slider.
        // Dynamic cluster tabs (C1..CK) update responsively with auto-extracted distinguishing
        // features, mode demographics, and radar profiles.
        //
        // In addition, autoDiscoverK() runs a silhouette-score evaluation across K=2..10 to
        // diagnose the mathematically optimal cluster count, stored in window.__autoDiscoveredClusters.

        function silhouetteScoreLocal(data, assignments) {
            const n = data.length;
            const byCluster = {};
            assignments.forEach((c, i) => { (byCluster[c] = byCluster[c] || []).push(i); });
            const clusterIds = Object.keys(byCluster);
            if (clusterIds.length < 2) return -1;

            let total = 0;
            for (let i = 0; i < n; i++) {
                const own = assignments[i];
                const ownIdx = byCluster[own].filter(j => j !== i);
                // Conventional definition (Rousseeuw 1987): a singleton cluster has silhouette 0, not 1.
                if (ownIdx.length === 0) continue;
                const a = ownIdx.reduce((s, j) => s + euclideanDist(data[i], data[j]), 0) / ownIdx.length;
                let b = Infinity;
                for (const cid of clusterIds) {
                    if (cid === String(own)) continue;
                    const members = byCluster[cid];
                    const avg = members.reduce((s, j) => s + euclideanDist(data[i], data[j]), 0) / members.length;
                    if (avg < b) b = avg;
                }
                total += (Math.max(a, b) === 0) ? 0 : (b - a) / Math.max(a, b);
            }
            return total / n;
        }

        function autoDiscoverK(standardized, kMin = 2, kMax = 10) {
            const upper = Math.min(kMax, Math.max(kMin, Math.floor(standardized.length / 3)));
            let best = null;
            for (let k = kMin; k <= upper; k++) {
                const result = kmeansBestOf(standardized, k, 8);
                const score = silhouetteScoreLocal(standardized, result.assignments);
                if (!best || score > best.score) best = { k, score, result };
            }
            return best;
        }

        // ==================== K CHOICE CHECK (silhouette + subsample stability) ====================
        // Runs after every clustering run and reports how well-supported the chosen K is versus K=2..10 (each K needs at least 3 respondents per group, so fewer values are tested on small datasets).
        // Uses its own seeds per K and restores the global seed, so it never changes the clustering results.
        function adjustedRandIndex(a, b) {
            const n = a.length, tab = {}, ra = {}, rb = {};
            for (let i = 0; i < n; i++) {
                const key = a[i] + '_' + b[i];
                tab[key] = (tab[key] || 0) + 1; ra[a[i]] = (ra[a[i]] || 0) + 1; rb[b[i]] = (rb[b[i]] || 0) + 1;
            }
            const c2 = x => x * (x - 1) / 2;
            let s = 0, sa = 0, sb = 0;
            for (const k in tab) s += c2(tab[k]);
            for (const k in ra) sa += c2(ra[k]);
            for (const k in rb) sb += c2(rb[k]);
            const expected = sa * sb / c2(n), maxIdx = (sa + sb) / 2;
            return maxIdx === expected ? 1 : (s - expected) / (maxIdx - expected);
        }

        // K check input: the same preprocessing + outlier screening as assignDynamicArchetypes.
        function computeInlierStandardized(list, options = {}) {
            const prep = preprocessForClustering(list);
            const det = detectInliers(prep, options);
            return det.inlierPos.map(p => prep.standardized[p]);
        }
        function fnv1a32(str) {
            let h = 0x811c9dc5;
            for (let i = 0; i < str.length; i++) {
                h ^= str.charCodeAt(i);
                h = Math.imul(h, 0x01000193);
            }
            return (h >>> 0).toString(16).padStart(8, '0');
        }

        function getSchemaVersionHash() {
            const sc = typeof getActiveJourneySchema === 'function' ? getActiveJourneySchema() : null;
            const fKeys = CLUSTER_FEATURES.map(f => f.key).join(',');
            const mKeys = (sc && Array.isArray(sc.metrics)) ? sc.metrics.map(m => `${m.key}:${m.scaleType || ''}`).join(',') : '';
            const nStages = (sc && Array.isArray(sc.stages)) ? sc.stages.length : 0;
            return fnv1a32(`${(sc && sc.id) || ''}|${fKeys}|${mKeys}|${nStages}`);
        }

        // Deterministic fingerprint of the dataset + schema + cleaned values so two different
        // datasets with the same schema, K and row count never share validation state or diagnostics.
        function computeDatasetFingerprint(list, prep) {
            const n = list ? list.length : 0;
            const parts = [getSchemaVersionHash(), String(n)];
            if (prep) {
                parts.push(String(prep.adequacy.nValid), prep.usable.join(','));
                const rows = prep.rawFull || [];
                const step = Math.max(1, Math.floor(rows.length / 200));
                for (let i = 0; i < rows.length; i += step) {
                    const id = prep.validIds ? prep.validIds[i] : i;
                    parts.push(String(id) + ':' + rows[i].map(v => Math.round(v * 10)).join(','));
                }
            }
            return fnv1a32(parts.join('|'));
        }
        window.computeDatasetFingerprint = computeDatasetFingerprint;

        function kDiagSignature() {
            const sc = typeof getActiveJourneySchema === 'function' ? getActiveJourneySchema() : null;
            return [
                (sc && sc.id) || '',
                window.__datasetFingerprint || '',
                getClusteringObjective(),
                typeof parsedData !== 'undefined' && parsedData ? parsedData.length : 0
            ];
        }
        function toggleKDiagDetails(ev) {
            if (ev) ev.preventDefault();
            const d = document.getElementById('k-diag-details');
            if (!d) return;
            const open = d.style.display === 'none';
            d.style.display = open ? 'block' : 'none';
            const a = ev && (ev.currentTarget || ev.target);
            if (a) {
                const zh = typeof currentLang !== 'undefined' && currentLang === 'zh';
                a.textContent = open ? (zh ? '收合' : 'Collapse') : (zh ? '詳細資料' : 'Details');
            }
        }

        async function runKChoiceCheck(chosenK, manual) {
            const el = document.getElementById('k-diagnostics-results');
            if (!el) return;
            const zh = typeof currentLang !== 'undefined' && currentLang === 'zh';
            const token = window.__kDiagToken = (window.__kDiagToken || 0) + 1; // a newer run cancels this one
            const tick = () => new Promise(r => setTimeout(r, 0));
            if (typeof parsedData === 'undefined' || !parsedData || parsedData.length < 24 || window.__evidenceBasedBlocked) {
                el.innerHTML = '';
                window.__kChoiceVerdict = null;
                window.__kCheckSkippedLarge = false;
                renderEvidenceLayers();
                return;
            }
            if (!manual && parsedData.length > K_CHECK_AUTO_MAX) {
                window.__kChoiceVerdict = null;
                window.__kCheckSkippedLarge = true;
                el.innerHTML = `<div style="color:var(--text-muted);">${zh ? `資料量較大（${parsedData.length.toLocaleString()} 筆），未自動執行 K 值評估。` : `Large dataset (${parsedData.length.toLocaleString()} respondents): K check not run automatically.`} <a href="#" onclick="event.preventDefault(); runKChoiceCheck(${chosenK}, true)" style="color:var(--accent-primary);">${zh ? '執行 K 值評估' : 'Run K check'}</a></div>`;
                renderEvidenceLayers();
                return;
            }
            window.__kCheckSkippedLarge = false;
            el.textContent = zh ? '正在評估 K 的選擇…（大型資料集可能需要一段時間）' : 'Evaluating the K choice… (may take a while on large datasets)';
            await tick();
            if (token !== window.__kDiagToken) return;

            // Evaluate the exact displayed solution for chosenK whenever available, so silhouette
            // and stability are directly traceable to what the researcher sees on the dashboard.
            const disp = window.__displayedClusterSolution;
            const useDisplayed = !!(disp && disp.k === chosenK && disp.fingerprint === window.__datasetFingerprint
                && disp.objective === getClusteringObjective()
                && Array.isArray(disp.inlierStandardized) && Array.isArray(disp.labels)
                && disp.inlierStandardized.length === disp.labels.length);

            let data = useDisplayed ? disp.inlierStandardized : computeInlierStandardized(parsedData);
            let displayedLabels = useDisplayed ? disp.labels : null;
            if (data.length > CLUSTER_FIT_SAMPLE) {
                const idx = [...Array(data.length).keys()];
                for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(seededRandom() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
                const sampleIdx = idx.slice(0, CLUSTER_FIT_SAMPLE);
                data = sampleIdx.map(i => data[i]);
                if (displayedLabels) displayedLabels = sampleIdx.map(i => displayedLabels[i]);
            }
            const n = data.length;
            if (n < 24) { el.innerHTML = ''; return; }
            const shuffled = () => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(seededRandom() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
            const rows = [];
            for (let k = 2; k <= Math.min(10, Math.floor(n / 3)); k++) {
                await tick();
                if (token !== window.__kDiagToken) return;
                const savedSeed = _clusterSeed;
                _clusterSeed = 1000 + k * 101;
                try {
                    const isDisplayedK = (k === chosenK && displayedLabels);
                    const fullAssignments = isDisplayedK ? displayedLabels : kmeansBestOf(data, k, 8).assignments;
                    const sIdx = n > 1000 ? shuffled().slice(0, 1000) : [...Array(n).keys()]; // silhouette is O(n^2): subsample only above 1,000
                    const sil = silhouetteScoreLocal(sIdx.map(i => data[i]), sIdx.map(i => fullAssignments[i]));
                    const aris = [];
                    for (let r = 0; r < 8; r++) {
                        const sub = shuffled().slice(0, Math.floor(n * 0.8));
                        const res = kmeansBestOf(sub.map(i => data[i]), k, 2);
                        const lab = data.map(p => { let b = 0, bd = Infinity; res.centroids.forEach((c, ci) => { const d = euclideanDist(p, c); if (d < bd) { bd = d; b = ci; } }); return b; });
                        aris.push(adjustedRandIndex(fullAssignments, lab));
                    }
                    const mean = aris.reduce((x, y) => x + y, 0) / aris.length;
                    const sd = Math.sqrt(aris.reduce((x, y) => x + (y - mean) ** 2, 0) / aris.length);
                    rows.push({ k, sil, mean, sd, evaluatedDisplayed: !!isDisplayedK });
                } finally { _clusterSeed = savedSeed; }
            }
            if (token !== window.__kDiagToken) return;
            window.__kDiagnostics = rows;
            window.__kDiagSig = kDiagSignature();
            const cur = rows.find(r => r.k === chosenK);
            const best = rows.reduce((a, b) => b.mean > a.mean ? b : a);
            window.__kChoiceVerdict = cur ? {
                k: chosenK, sil: cur.sil, mean: cur.mean, sd: cur.sd,
                weakSep: cur.sil < QUALITY.silhouetteMin, unstable: cur.mean < QUALITY.stabilityMin,
                betterK: (best.k !== chosenK && best.mean - cur.mean >= 0.05) ? best.k : null
            } : null;
            renderEvidenceLayers();
            const f = v => v.toFixed(2);
            let line = '';
            if (cur) {
                const verdict = best.k === chosenK ? (zh ? '為所測試 K 中最穩定者' : 'most stable K tested')
                    : best.mean - cur.mean < 0.05 ? (zh ? `與最穩定的 K=${best.k} 相近` : `close to the most stable, K = ${best.k}`)
                    : (zh ? `K=${best.k} 更穩定（${f(best.mean)} ± ${f(best.sd)}）` : `K = ${best.k} is more stable (${f(best.mean)} ± ${f(best.sd)})`);
                line = zh ? `K = ${chosenK}：穩定度 ${f(cur.mean)} ± ${f(cur.sd)}，輪廓係數 ${cur.sil.toFixed(3)}；${verdict}。${cur.sil < 0.25 ? '群間分離度偏弱。' : ''}`
                          : `K = ${chosenK}: stability ${f(cur.mean)} ± ${f(cur.sd)}, silhouette ${cur.sil.toFixed(3)}; ${verdict}. ${cur.sil < 0.25 ? 'Cluster separation is weak.' : ''}`;
            }
            const bar = (v, top) => `<span style="display:inline-block;height:8px;width:${Math.max(2, Math.round(Math.max(v, 0) * 100))}px;background:var(--accent-primary);opacity:${v === top ? 1 : 0.45};vertical-align:middle;margin-right:6px;"></span>`;
            const bestS = Math.max(...rows.map(r => r.sil));
            const eb = window.__evidenceBasedStatus;
            const ebFootnote = (window.__allowExploratoryClustering && eb && !eb.passed)
                ? (zh ? `（⚠️ 探索模式進行中：樣本數未達門檻 N≥${eb.requiredMin}，此處穩定度與輪廓係數僅供參考，分群尚未經驗證）`
                      : ` (⚠️ Exploratory Mode: below the gate, N≥${eb.requiredMin}; stability metrics are preliminary and the segmentation has not been validated)`)
                : '';
            const table = `<table style="border-collapse:collapse;width:100%;max-width:600px;color:var(--text-secondary);margin-top:6px;">
                <tr style="text-align:left;"><th>K</th><th>${zh ? '輪廓係數' : 'Silhouette'}</th><th>${zh ? '穩定度 (ARI, 平均±SD)' : 'Stability (ARI, mean ± SD)'}</th></tr>` +
                rows.map(r => `<tr style="${r.k === chosenK ? 'font-weight:700;color:var(--text-primary);' : ''}"><td>${r.k}${r.k === chosenK ? ' ◂' : ''}</td><td>${bar(r.sil, bestS)}${r.sil.toFixed(3)}</td><td>${bar(r.mean, best.mean)}${f(r.mean)} ± ${f(r.sd)}${r === best ? ' ★' : ''}</td></tr>`).join('') +
                `</table><div style="margin-top:6px;color:var(--text-muted);">${zh
                    ? `基於 ${n} 筆${parsedData.length > CLUSTER_FIT_SAMPLE ? '抽樣' : ''}非離群樣本（共 ${parsedData.length} 筆回覆）。這是參考證據，不是標準答案，K 仍由研究者決定。${ebFootnote}`
                    : `Based on ${n} ${parsedData.length > CLUSTER_FIT_SAMPLE ? 'sampled ' : ''}inlier respondents (of ${parsedData.length}). Evidence, not an answer: K remains the researcher's decision.${ebFootnote}`}</div>`;
            el.innerHTML = `<div style="color:var(--text-secondary);">${line} <a href="#" onclick="toggleKDiagDetails(event)" style="color:var(--accent-primary);">${zh ? '詳細資料' : 'Details'}</a></div><div id="k-diag-details" style="display:none;">${table}</div>`;
        }

        // Existing tab keys, in their existing left-to-right order. Kept as plain slot
        // placeholders now -- NOT a claim that a given slot "is" the old research archetype
        // it used to represent.
        const ARCHETYPE_SLOT_ORDER = ['explorer', 'expert', 'optimizer', 'skeptic', 'parttimer'];

        /**
         * ==================== DENSITY-BASED OUTLIER & NOISE IDENTIFICATION (DBSCAN) ====================
         * DBSCAN identifies data points that do not belong to sufficiently dense clusters.
         * The proportion of outliers depends on the actual survey data and the DBSCAN configuration.
         * The number of points classified as noise depends on:
         *  - Dataset characteristics: How respondents answer the questions and how similar their responses are.
         *  - Dataset size and distribution: Some datasets contain clearly defined groups, while others have more scattered responses.
         *  - DBSCAN parameters: eps (the distance threshold) and min_samples (minPts, the minimum number of neighbouring points required to form a dense region).
         *  - Data preparation: Scaling, feature selection and distance calculation can affect clustering results.
         */
        const DBSCAN_CONFIG = {
            epsFactor: 0.85,    // Scaling factor proportional to sqrt(dims) in standardised Euclidean space
            minPtsRatio: 0.008, // Base density requirement relative to population size (~0.8%)
            minPtsFloor: 5      // Absolute floor for statistical reliability
        };

        function calculateDBSCANParams(dims, n, customConfig = {}) {
            const cfg = Object.assign({}, DBSCAN_CONFIG, customConfig);
            const eps = cfg.eps !== undefined ? cfg.eps : (cfg.epsFactor * Math.sqrt(Math.max(1, dims)));
            const minPts = cfg.minPts !== undefined ? cfg.minPts : Math.max(cfg.minPtsFloor, Math.floor(n * cfg.minPtsRatio));
            return { eps, minPts, config: cfg };
        }

        // Backward-compatibility wrapper
        function dbscanEps(dims) { return calculateDBSCANParams(dims, 1000).eps; }

        // Standard DBSCAN implementation for noise isolation:
        // A point is core if >= minPts points lie within eps; border points reach a core point; others are noise.

        function runDBSCAN(points, eps, minPts) {
            const n = points.length;
            const dims = points[0].length;
            const e2 = eps * eps;
            const flat = flattenPoints(points);
            // The same upload is clustered more than once (archetype assignment, cluster discovery): reuse the answer for identical input
            let checksum = 0;
            for (let q = 0; q < flat.length; q += 7) checksum += flat[q] * ((q % 13) + 1);
            const memoKey = n + '|' + dims + '|' + eps + '|' + minPts + '|' + checksum.toFixed(6);
            if (window.__dbscanMemo && window.__dbscanMemo.key === memoKey) return window.__dbscanMemo.labels.slice();
            const labels = new Int32Array(n);
            // Large uploads: decide which points are core on a seeded sample (minPts scaled to the sample size), then test every
            // respondent against those core points. Same idea as the K-means sample fit; small datasets use every point.
            const useSample = n > CLUSTER_FIT_SAMPLE;
            let sampleIdx;
            if (useSample) {
                const idx = new Int32Array(n); for (let q = 0; q < n; q++) idx[q] = q;
                let seed = 20261029;
                const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
                for (let q = n - 1; q > 0; q--) { const r = Math.floor(rnd() * (q + 1)); const tmp = idx[q]; idx[q] = idx[r]; idx[r] = tmp; }
                sampleIdx = idx.subarray(0, CLUSTER_FIT_SAMPLE);
            } else {
                sampleIdx = new Int32Array(n); for (let q = 0; q < n; q++) sampleIdx[q] = q;
            }
            const m = sampleIdx.length;
            const minPtsEff = useSample ? Math.max(3, Math.round(minPts * m / n * 0.7))  /* 0.7: calibrated so the sample finds about the same noise as the full run (97% agreement on the 10,000-row demo file) */ : minPts;
            const cores = [];
            for (let a = 0; a < m; a++) {
                const base = sampleIdx[a] * dims;
                let count = 0;
                for (let b = 0; b < m && count < minPtsEff; b++) {
                    const o = sampleIdx[b] * dims;
                    let sum = 0;
                    for (let d = 0; d < dims; d++) { const diff = flat[base + d] - flat[o + d]; sum += diff * diff; if (sum > e2) break; }
                    if (sum <= e2) count++;
                }
                if (count >= minPtsEff) cores.push(sampleIdx[a]);
            }
            for (let i = 0; i < n; i++) {
                const base = i * dims;
                let reached = false;
                for (let q = 0; q < cores.length && !reached; q++) {
                    const o = cores[q] * dims;
                    let sum = 0;
                    for (let d = 0; d < dims; d++) { const diff = flat[base + d] - flat[o + d]; sum += diff * diff; if (sum > e2) break; }
                    if (sum <= e2) reached = true;
                }
                if (!reached) labels[i] = -1;
            }
            window.__dbscanMemo = { key: memoKey, labels: labels.slice() };
            return labels;
        }

        const CLUSTER_FIT_SAMPLE = 3000;   // max respondents used to fit K-means
        const K_CHECK_AUTO_MAX = 3000;     // K check runs automatically up to this many respondents

        /**
         * ==================== EVIDENCE-BASED GATE ====================
         * Mirrors the "How many respondents do I need?" FAQ answer.
         * Minimum sample size (Nielsen Norman Group statistical persona guidelines):
         *   at least 100 valid respondents; 500 or more recommended.
         * This is a preliminary data-adequacy safeguard, NOT a guarantee of statistical validity:
         * reliability also depends on data quality, cluster separation, cluster size, stability
         * and behavioural interpretability (checked during clustering).
         * Below 100 valid respondents the dataset defaults to single-cohort analysis.
         * Exploratory Mode permits clustering below 100, subject to technical execution requirements,
         * and every view then carries an "unvalidated segmentation" advisory.
         */
        function getEvidenceBasedMetrics(n, dims) {
            const d = Math.max(1, dims || 1);
            const nngMin = 100;
            const nngIdeal = 500;
            const requiredMin = nngMin;
            const passed = n >= requiredMin;
            const meetsRecommended = passed && n >= nngIdeal;
            return { n, dims: d, nngMin, nngIdeal, ratioMin: nngMin, dolnicarMin: nngMin, requiredMin, passed, meetsRecommended };
        }
        window.getEvidenceBasedMetrics = getEvidenceBasedMetrics;

        // ==================== LAYER 1: DATA ADEQUACY (before clustering) ====================
        // Research question: do we have enough data to attempt segmentation?
        // Working rules (the platform's own thresholds, not published standards):
        const QUALITY = {
            respondentCompleteness: 0.8, // a respondent is "valid" if >= 80% of usable features were actually answered
            featureCoverageMin: 0.5,     // a feature answered by < 50% of respondents is unsuitable for clustering
            minClusterAbs: 10,           // Layer 2: smallest acceptable cluster (respondents)
            minClusterShare: 0.05,       // Layer 2: ... or 5% of clustered respondents, whichever is larger
            silhouetteMin: 0.25,         // Layer 2: below this, cluster separation is weak
            stabilityMin: 0.6,           // Layer 2: resampling stability (ARI) below this is unstable
            outlierMax: 0.25             // Layer 2: more than 25% set aside by DBSCAN is a warning
        };
        window.QUALITY = QUALITY;

        // Which entries of the clustering vector hold a real answer (not a default fill-in).
        // Same order as CLUSTER_FEATURES / extractClusterVector.
        function observedMask(agent) {
            const fin = v => { const n = typeof v === 'string' ? parseFloat(v) : v; return typeof n === 'number' && isFinite(n); };
            const schema = typeof getActiveJourneySchema === 'function' ? getActiveJourneySchema() : null;
            const metrics = (schema && schema.metrics) ? schema.metrics : [];
            const stages = (schema && schema.stages) ? schema.stages : [];
            const mask = [];
            metrics.forEach((m, idx) => {
                let ok = fin(agent[m.key]);
                if (!ok && m.key === 'Skill_Device') ok = fin(agent.Skill_Device_Familiarity);
                if (!ok) ok = fin(agent[`Skill_Dim_${idx + 1}`]) || fin(agent[`Dim_${idx + 1}`]);
                mask.push(ok);
            });
            stages.forEach((st, idx) => {
                const n = idx + 1;
                if (agent[`Journey_${n}_RatingObserved`] === false) { mask.push(false); return; }
                mask.push(fin(agent[`Journey_${n}_Rating`]) || fin(agent[`Task${n}_rating`]));
            });
            const ms = getMeasureStatus();
            if (ms.WP) mask.push(fin(agent.wp));
            if (ms.AR) mask.push(fin(agent.ar));
            if (ms.PR) mask.push(fin(agent.pr));
            return mask;
        }

        // ==================== SINGLE PREPROCESSING PIPELINE ====================
        // The ONE place that decides what goes into clustering. Both K-means (assignDynamicArchetypes)
        // and the K check (runKChoiceCheck) use its output, so the readiness check and the clustering
        // always see exactly the same data.
        //   1. Feature screening: drop features answered by < 50% of respondents, or with no variation.
        //   2. Respondent screening: keep respondents who answered >= 80% of the remaining features.
        //   3. Missing-data handling: any remaining gaps among kept respondents are filled with that
        //      feature's mean over kept respondents (z = 0 after scaling, i.e. neutral), instead of the
        //      fixed 50 / 3.0 fill-ins used by extractClusterVector.
        //   4. Scaling: z-score standardisation over kept respondents and kept features only.
        function preprocessForClustering(list) {
            const n = list.length;
            const vectors = list.map(extractClusterVector);
            const masks = list.map(observedMask);
            const dTotal = vectors[0] ? vectors[0].length : 0;
            const isObs = (i, j) => masks[i][j] !== false;

            // 1. Feature screening
            const dropped = [], lowCoverage = [], usable = [];
            for (let j = 0; j < dTotal; j++) {
                let obs = 0, sum = 0, sq = 0;
                for (let i = 0; i < n; i++) {
                    if (!isObs(i, j)) continue;
                    const v = vectors[i][j]; obs++; sum += v; sq += v * v;
                }
                const cov = n ? obs / n : 0;
                const mean = obs ? sum / obs : 0;
                const variance = obs ? Math.max(0, sq / obs - mean * mean) : 0;
                const label = CLUSTER_FEATURES[j] ? CLUSTER_FEATURES[j].label : `#${j + 1}`;
                if (cov < QUALITY.featureCoverageMin) dropped.push({ j, label, reason: 'coverage', coverage: cov });
                else if (variance < 1e-9) dropped.push({ j, label, reason: 'constant', coverage: cov });
                else { usable.push(j); if (cov < QUALITY.respondentCompleteness) lowCoverage.push({ j, label, coverage: cov }); }
            }

            // 2. Respondent screening
            const validIdx = [], excludedIdx = [];
            for (let i = 0; i < n; i++) {
                if (!usable.length) { excludedIdx.push(i); continue; }
                let ans = 0;
                for (const j of usable) if (isObs(i, j)) ans++;
                (ans / usable.length >= QUALITY.respondentCompleteness ? validIdx : excludedIdx).push(i);
            }

            // 3. Missing-data handling (mean over kept respondents' real answers)
            const fillMean = usable.map(j => {
                let s = 0, c = 0;
                for (const i of validIdx) if (isObs(i, j)) { s += vectors[i][j]; c++; }
                return c ? s / c : 50;
            });
            let imputedCells = 0;
            const imputedRows = new Set();
            const rawFull = validIdx.map(i => {
                const row = vectors[i].slice();
                usable.forEach((j, u) => {
                    if (!isObs(i, j)) { row[j] = fillMean[u]; imputedCells++; imputedRows.add(i); }
                });
                return row;
            });

            // 4. Scaling on the cleaned matrix only
            const matrix = rawFull.map(row => usable.map(j => row[j]));
            const scaled = (matrix.length && usable.length) ? standardizeMatrix(matrix) : { standardized: [], means: [], stds: [] };

            const idOf = i => {
                const a = list[i] || {};
                const id = a.ID ?? a.id ?? a.Respondent_ID ?? a.RespondentID ?? a.respondentId;
                return (id === undefined || id === null || id === '') ? i : id;
            };
            const adequacy = {
                nTotal: n, nValid: validIdx.length, incomplete: excludedIdx.length,
                dTotal, dEff: Math.max(1, usable.length), dropped, lowCoverage,
                imputedCells, imputedRespondents: imputedRows.size
            };
            return {
                vectors, usable, validIdx, excludedIdx,
                validIds: validIdx.map(idOf), excludedIds: excludedIdx.map(idOf),
                rawFull, matrix, standardized: scaled.standardized, means: scaled.means, stds: scaled.stds,
                adequacy
            };
        }
        window.preprocessForClustering = preprocessForClustering;

        // DBSCAN outlier screening on the cleaned, standardised matrix. Positions refer to prep.validIdx.
        function detectInliers(prep, options = {}) {
            const S = prep.standardized;
            if (!S.length) return { labels: [], inlierPos: [], outlierPos: [] };
            const { eps, minPts } = calculateDBSCANParams(prep.adequacy.dEff, S.length, options);
            const labels = runDBSCAN(S, eps, minPts);
            const inlierPos = [], outlierPos = [];
            labels.forEach((l, p) => (l === -1 ? outlierPos : inlierPos).push(p));
            return { labels, inlierPos, outlierPos };
        }

        function getDataAdequacy(list) {
            return preprocessForClustering(list).adequacy;
        }

        // The gate: at least 100 VALID respondents (after the preprocessing above).
        function evaluateGate(list, prep) {
            const ad = (prep || preprocessForClustering(list)).adequacy;
            const eb = getEvidenceBasedMetrics(ad.nValid, ad.dEff);
            eb.adequacy = ad;
            window.__dataAdequacy = ad;
            return eb;
        }
        window.evaluateGate = evaluateGate;

        // ==================== THREE-LAYER STATUS PANEL ====================
        // Passing Layer 1 does NOT imply passing Layers 2 and 3: each answers a different question.
        function personaValidationKey(profileKey) {
            const sc = typeof getActiveJourneySchema === 'function' ? getActiveJourneySchema() : null;
            const k = (window.__dynamicClusterProfiles || []).filter(p => p.key !== 'outlier').length;
            const fp = window.__datasetFingerprint || String((typeof parsedData !== 'undefined' && parsedData) ? parsedData.length : 0);
            const obj = getClusteringObjective();
            return [(sc && sc.id) || '', getSchemaVersionHash(), fp, obj, k, profileKey].join('|');
        }
        function readPersonaValidationStore() {
            try { return JSON.parse(localStorage.getItem('qp_persona_validation') || '{}') || {}; } catch (e) { return {}; }
        }
        function getPersonaValidation(profileKey) {
            const rec = readPersonaValidationStore()[personaValidationKey(profileKey)] || {};
            return { interpretable: !!rec.interpretable, triangulated: !!rec.triangulated, actionable: !!rec.actionable };
        }
        function isPersonaValidated(profileKey) {
            const v = getPersonaValidation(profileKey);
            return v.interpretable && v.triangulated && v.actionable;
        }
        function togglePersonaValidation(profileKey, field, on) {
            const store = readPersonaValidationStore();
            const key = personaValidationKey(profileKey);
            store[key] = Object.assign({ interpretable: false, triangulated: false, actionable: false }, store[key] || {}, { [field]: !!on });
            try { localStorage.setItem('qp_persona_validation', JSON.stringify(store)); } catch (e) {}
            renderPersonaValidationPanel();
            renderEvidenceLayers();
            if (typeof renderArchetypeTabs === 'function') renderArchetypeTabs();
        }
        window.togglePersonaValidation = togglePersonaValidation;
        window.isPersonaValidated = isPersonaValidated;

        function renderEvidenceLayers() {
            const statusEl = document.getElementById('cluster-discovery-status');
            if (!statusEl) return;
            let host = document.getElementById('evidence-layers-panel');
            if (!host) {
                host = document.createElement('div');
                host.id = 'evidence-layers-panel';
                statusEl.parentNode.insertBefore(host, statusEl.nextSibling);
            }
            const eb = window.__evidenceBasedStatus;
            if (!eb || typeof parsedData === 'undefined' || !parsedData || !parsedData.length) { host.innerHTML = ''; return; }
            const zh = (typeof currentLang !== 'undefined' && currentLang === 'zh');
            // Sync clustering objective selector labels with current language
            const objLbl = document.getElementById('cluster-objective-label');
            const objSel = document.getElementById('cluster-objective-select');
            if (objLbl) objLbl.textContent = zh ? '分群方式' : 'Mode';
            if (objSel) {
                objSel.value = getClusteringObjective();
                if (objSel.options[0]) objSel.options[0].textContent = zh ? '統計分群（無人數限制）' : 'Statistical (unconstrained)';
                if (objSel.options[1]) objSel.options[1].textContent = zh ? '均衡人數（設計導向）' : 'Balanced sizes (design)';
            }
            const ad = eb.adequacy || window.__dataAdequacy || { nTotal: eb.n, nValid: eb.n, incomplete: 0, dEff: eb.dims, dTotal: eb.dims, dropped: [], lowCoverage: [] };
            const blocked = !!window.__evidenceBasedBlocked;
            const explor = !!(window.__allowExploratoryClustering && !eb.passed);
            const badge = (yes, txt) => {
                const c = yes === true ? ['#34d399', 'rgba(52,211,153,0.14)'] : yes === false ? ['#fbbf24', 'rgba(245,158,11,0.14)'] : ['#94a3b8', 'rgba(148,163,184,0.12)'];
                return `<strong style="display:inline-block; padding:1px 7px; border-radius:8px; font-size:11px; color:${c[0]}; background:${c[1]}; border:1px solid ${c[0]}55; flex-shrink:0;">${txt}</strong>`;
            };
            const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;');

            // Q1: Do we have enough survey responses to group users?
            let q1Badge, q1Body;
            const faqLink = zh
                ? ` <a href="faq.html#faq-sample-size-zh" style="color:var(--accent-primary); text-decoration:underline; text-underline-offset:2px;">FAQ：需要多少位受訪者？</a>`
                : ` <a href="faq.html#faq-sample-size" style="color:var(--accent-primary); text-decoration:underline; text-underline-offset:2px;">FAQ: How many respondents do I need?</a>`;
            if (eb.passed) {
                q1Badge = badge(true, zh ? '是' : 'Yes');
                q1Body = (zh
                    ? `有 ${ad.nValid} 份有效回覆（達最低 ${eb.requiredMin} 份門檻）。`
                    : `${ad.nValid} usable responses (meets the ${eb.requiredMin} minimum).`) + faqLink;
            } else {
                const need = Math.max(1, eb.requiredMin - ad.nValid);
                q1Badge = badge(false, zh ? '否' : 'No');
                q1Body = (zh
                    ? `目前僅 ${ad.nValid} 份有效回覆（至少需 ${eb.requiredMin} 份）。請再收集至少 ${need} 份完整問卷，或在架構中減少未使用的題目。`
                    : `Only ${ad.nValid} usable responses (need at least ${eb.requiredMin}). Collect at least ${need} more complete responses, or remove unused questions from your schema.`) + faqLink;
            }

            // What the preprocessing set aside (same data the clustering uses)
            const prepNotes = [];
            if (ad.incomplete > 0) prepNotes.push(zh ? `${ad.incomplete} 份回覆因填答不完整（少於 80%）未納入分群` : `${ad.incomplete} incomplete responses (under 80% answered) were left out of grouping`);
            if (ad.dropped && ad.dropped.length) {
                const names = ad.dropped.map(d => esc(d.label)).join(zh ? '、' : ', ');
                prepNotes.push(zh ? `${ad.dropped.length} 個題目因作答人數過少或答案全部相同而略過（${names}）` : `${ad.dropped.length} question${ad.dropped.length > 1 ? 's were' : ' was'} skipped because too few people answered or everyone gave the same answer (${names})`);
            }
            if (ad.imputedCells > 0) prepNotes.push(zh ? `其餘回覆中 ${ad.imputedCells} 個空白答案以該題平均值補上` : `${ad.imputedCells} blank answers in the remaining responses were filled with that question's average`);
            const prepNote = prepNotes.length
                ? `<div style="margin-top:6px; color:var(--text-muted);">${zh ? '資料整理：' : 'Data clean-up: '}${prepNotes.join(zh ? '；' : '; ')}${zh ? '。' : '.'}</div>`
                : '';
            q1Body += prepNote;

            // Q2: Are the discovered groups clear and repeatable?
            const cq = window.__clusterQuality, kv = window.__kChoiceVerdict;
            let q2Badge, q2Body;
            if (blocked) {
                q2Badge = badge(false, zh ? '否' : 'No');
                q2Body = zh
                    ? '尚未分群（樣本不足）。請先補足第 1 題的樣本數，或開啟探索模式進行試算。'
                    : 'Not grouped yet. Meet the sample size above first, or enable Exploratory Mode for a pilot.';
            } else if (window.__kCheckSkippedLarge) {
                const curK = (cq && cq.k) ? cq.k : 5;
                q2Badge = badge(null, zh ? '尚未執行' : 'Not run yet');
                q2Body = zh
                    ? `資料量超過 ${K_CHECK_AUTO_MAX.toLocaleString()} 筆，系統未自動執行 K 值評估以保持流暢。<a href="#" onclick="event.preventDefault(); runKChoiceCheck(${curK}, true)" style="color:var(--accent-primary); text-decoration:underline;">立即執行評估</a>`
                    : `Not run automatically for datasets over ${K_CHECK_AUTO_MAX.toLocaleString()} responses to keep the page fast. <a href="#" onclick="event.preventDefault(); runKChoiceCheck(${curK}, true)" style="color:var(--accent-primary); text-decoration:underline;">Run K check now</a>`;
            } else if (!cq || !kv) {
                q2Badge = badge(null, zh ? '檢查中' : 'Checking…');
                q2Body = zh ? '正在比對各群組的區隔與穩定度…' : 'Testing group clarity and repeatability…';
            } else {
                const fixes = [];
                if (cq.small.length) fixes.push(zh ? (kv.k > 2 ? `有部分群組少於 ${cq.minSize} 人，建議調低分群數` : `有部分群組少於 ${cq.minSize} 人，解讀時請留意代表性`) : (kv.k > 2 ? `some groups have fewer than ${cq.minSize} people — try fewer groups` : `some groups have fewer than ${cq.minSize} people — interpret with caution`));
                if (cq.outlierShare > QUALITY.outlierMax) fixes.push(zh ? '有較多回覆無法歸入任何一群，建議檢查是否有異常或隨意填答的問卷' : 'many respondents didn\'t fit cleanly into any group — check for unusual or rushed answers');
                if (kv.weakSep && kv.unstable) {
                    fixes.push(zh
                        ? (kv.betterK ? `各群界線較模糊且重算時容易變動，建議把滑桿調到 ${kv.betterK} 比較看看` : (kv.k > 2 ? '各群界線較模糊且重算時容易變動，建議減少分群數比較看看' : '受訪者行為較像連續光譜、界線偏軟，建議搭配質性訪談一起解讀'))
                        : (kv.betterK ? `groups have soft boundaries and shift when re-tested — try moving the slider to ${kv.betterK} to compare` : (kv.k > 2 ? 'groups have soft boundaries and shift when re-tested — try fewer groups to compare' : 'behaviours form a smooth spectrum rather than sharp groups — pair these findings with qualitative interviews')));
                } else if (kv.weakSep) {
                    fixes.push(zh
                        ? (kv.betterK ? `各群界線較柔和（行為偏向連續光譜），建議把滑桿調到 ${kv.betterK} 比較，或搭配質性訪談解讀` : '群組結果可重現，但各群界線較柔和（行為偏向連續光譜），建議將人物誌視為光譜並搭配質性訪談解讀')
                        : (kv.betterK ? `group boundaries are soft (behaviours form a spectrum) — try moving the slider to ${kv.betterK} to compare, or pair with qualitative interviews` : 'groups are repeatable, though boundaries are soft (behaviours form a spectrum) — treat personas as a spectrum and validate with qualitative interviews'));
                } else if (kv.unstable) {
                    fixes.push(zh
                        ? (kv.betterK ? `換一批樣本重算時群組容易變動，建議把滑桿調到 ${kv.betterK} 會更穩定` : (kv.k > 2 ? '換一批樣本重算時群組容易變動，建議減少分群數' : '換一批樣本重算時群組容易變動，解讀時請搭配質性訪談確認'))
                        : (kv.betterK ? `groups change depending on which respondents are included — try moving the slider to ${kv.betterK} for steadier personas` : (kv.k > 2 ? 'groups change depending on which respondents are included — try fewer groups' : 'groups change depending on which respondents are included — validate with qualitative interviews')));
                }
                if (!fixes.length) {
                    q2Badge = badge(true, zh ? '是' : 'Yes');
                    q2Body = zh
                        ? '各群組人數充足、差異清楚且結果穩定。'
                        : 'Every group has enough people, clear differences, and repeatable results.';
                } else {
                    q2Badge = badge(false, zh ? '否' : 'No');
                    q2Body = zh
                        ? `${fixes.join('；')}。`
                        : `${fixes[0].charAt(0).toUpperCase() + fixes[0].slice(1)}${fixes.length > 1 ? '; ' + fixes.slice(1).join('; ') : ''}.`;
                }
            }

            const qCol = (q, b, body) => `<details style="padding:7px 10px; border:1px solid rgba(255,255,255,0.08); border-radius:8px; background:rgba(255,255,255,0.02);"><summary style="cursor:pointer; list-style:none; display:flex; align-items:center; justify-content:space-between; gap:8px; font-weight:600; color:var(--text-primary); font-size:var(--fs-small); line-height:1.35;"><span>${q}</span><span style="display:inline-flex; align-items:center; gap:5px; flex-shrink:0;">${b}<span style="color:var(--text-muted); font-size:11px;">▾</span></span></summary><div style="margin-top:6px; padding-top:6px; border-top:1px solid rgba(255,255,255,0.06); font-size:var(--fs-small); color:var(--text-secondary); line-height:1.45;">${body}</div></details>`;
            host.innerHTML = `<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:8px; margin-bottom:8px; align-items:start;">
                ${qCol(zh ? '1. 有足夠的問卷回覆嗎？' : '1. Enough survey responses?', q1Badge, q1Body)}
                ${qCol(zh ? '2. 群組夠清楚且可重現嗎？' : '2. Clear & repeatable groups?', q2Badge, q2Body)}
            </div>`;
        }
        window.renderEvidenceLayers = renderEvidenceLayers;

        // Layer 3 checkbox panel removed per UX simplification; remove any stale element if present.
        function renderPersonaValidationPanel() {
            const el = document.getElementById('persona-validation-panel');
            if (el) el.remove();
        }
        window.renderPersonaValidationPanel = renderPersonaValidationPanel;

        // Persistent advisory shown on every view while Exploratory Mode is clustering below the gate.
        function syncExploratoryStrip() {
            const anchor = document.getElementById('capsule-tabs-container');
            if (!anchor) return;
            let el = document.getElementById('clustering-advisory');
            const eb = window.__evidenceBasedStatus;
            const active = !!(window.__allowExploratoryClustering && eb && !eb.passed && !window.__evidenceBasedBlocked);
            if (!active) { if (el) el.style.display = 'none'; return; }
            if (!el) {
                el = document.createElement('div');
                el.id = 'clustering-advisory';
                anchor.parentNode.insertBefore(el, anchor.nextSibling);
            }
            const isZh = (typeof currentLang !== 'undefined' && currentLang === 'zh');
            el.setAttribute('role', 'note');
            el.style.cssText = 'margin:6px 0 10px 0; padding:8px 14px; border-radius:8px; background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.4); color:#fbbf24; font-size:var(--fs-small); line-height:1.5;';
            el.innerHTML = isZh
                ? `⚠️ <strong>探索模式：</strong>此分群尚未經驗證（N = ${eb.n}，建議門檻 ${eb.requiredMin}）。僅供前導測試、方法學實驗或介面雛形使用，不宜作為正式決策依據。`
                : `⚠️ <strong>Exploratory Mode:</strong> this segmentation has not been validated (N = ${eb.n}; gate = ${eb.requiredMin}). Use for pilot studies, methodological experimentation and UI prototyping only, not as a basis for decisions.`;
            const activeSec = (typeof activeSection !== 'undefined') ? activeSection : 'personas';
            el.style.display = (activeSec === 'analytics' || activeSec === 'about' || activeSec === 'faq') ? 'none' : 'block';
        }
        window.syncClusteringAdvisory = function () { syncExploratoryStrip(); renderPersonaValidationPanel(); };

        function toggleExploratoryMode(enable) {
            window.__allowExploratoryClustering = !!enable;
            if (typeof runClusterDiscovery === 'function') {
                runClusterDiscovery({ recluster: true, runKCheck: true });
            }
            if (typeof renderAll === 'function') {
                renderAll();
            }
        }
        window.toggleExploratoryMode = toggleExploratoryMode;

        function assignDynamicArchetypes(list, overrideK) {
            if (window.__kDiagSig) {
                const sig = kDiagSignature();
                if (sig.join('|') !== window.__kDiagSig.join('|')) {
                    const kd = document.getElementById('k-diagnostics-results');
                    if (kd) kd.innerHTML = '';
                    window.__kDiagSig = null;
                }
            }
            resetClusterSeed();
            if (!list || list.length === 0) return;
            list.forEach(a => { delete a._notGroupedReason; });

            // Single preprocessing pipeline: the gate and the clustering use the same cleaned data.
            const prep = preprocessForClustering(list);
            const datasetFp = computeDatasetFingerprint(list, prep);
            window.__datasetFingerprint = datasetFp;
            window.__displayedClusterSolution = null;
            window.__clusterPreprocess = {
                fingerprint: datasetFp,
                objective: getClusteringObjective(),
                validIds: prep.validIds,
                excludedIds: prep.excludedIds,
                usableFeatures: prep.usable.map(j => (CLUSTER_FEATURES[j] ? CLUSTER_FEATURES[j].label : `#${j + 1}`)),
                droppedFeatures: prep.adequacy.dropped,
                imputedCells: prep.adequacy.imputedCells,
                imputedRespondents: prep.adequacy.imputedRespondents
            };
            const dFull = prep.adequacy.dTotal || 1;
            const eb = evaluateGate(list, prep);
            window.__evidenceBasedStatus = eb;
            window.__clusterQuality = null;

            // Strict Evidence-Based Enforcement:
            // Unless the researcher explicitly enables Exploratory Mode,
            // refuse multi-cluster segmentation when underpowered to prevent capturing random noise.
            if (!eb.passed && !window.__allowExploratoryClustering) {
                list.forEach(agent => { agent.archetype = 'c0'; agent._dynamicClusterId = 0; });
                window.__dynamicClusterProfiles = [{
                    id: 0, ordinal: 0, key: 'c0', label: 'All Respondents (Single Cohort - Evidence Guard)', color: CLUSTER_COLORS[0],
                    count: list.length, topFeatures: [], centroidRaw: null
                }];
                window.__evidenceBasedBlocked = true;
                console.warn(`[Evidence-Based Gate] Dataset (N=${list.length}) is below the minimum sample size (${eb.requiredMin} valid respondents). Defaulting to single-cohort analysis. Enable Exploratory Mode to cluster anyway (unvalidated).`);
                return;
            }
            window.__evidenceBasedBlocked = false;

            // Absolute computational floor (even in exploratory mode), counted on valid respondents:
            if (prep.validIdx.length < 10) {
                list.forEach(agent => { agent.archetype = 'c0'; agent._dynamicClusterId = 0; });
                window.__dynamicClusterProfiles = [{
                    id: 0, ordinal: 0, key: 'c0', label: 'All Respondents', color: CLUSTER_COLORS[0],
                    count: list.length, topFeatures: [], centroidRaw: null
                }];
                console.warn(`[Exploratory Mode] Only ${prep.validIdx.length} valid respondents -- below absolute computational floor (10), grouped as a single cohort.`);
                return;
            }

            // DBSCAN outlier screening on the CLEANED, standardised matrix
            const det = detectInliers(prep);

            const inliers = [];
            const inlierVectors = [];      // cleaned raw vectors (full length, aligned with CLUSTER_FEATURES)
            const inlierStandardized = []; // cleaned standardised vectors (kept features only)
            const outliers = [];
            const incomplete = [];
            const notGroupedVectors = [];

            prep.excludedIdx.forEach(i => {
                const agent = list[i];
                agent.archetype = 'outlier';
                agent._dynamicClusterId = -1;
                agent._notGroupedReason = 'incomplete';
                incomplete.push(agent);
                notGroupedVectors.push(prep.vectors[i]);
            });
            prep.validIdx.forEach((i, p) => {
                const agent = list[i];
                if (det.labels[p] === -1) {
                    agent.archetype = 'outlier';
                    agent._dynamicClusterId = -1;
                    agent._notGroupedReason = 'outlier';
                    outliers.push(agent);
                    notGroupedVectors.push(prep.rawFull[p]);
                } else {
                    inliers.push(agent);
                    inlierVectors.push(prep.rawFull[p]);
                    inlierStandardized.push(prep.standardized[p]);
                }
            });

            const sliderEl = document.getElementById('cluster-k-slider');
            let k = overrideK || (sliderEl ? parseInt(sliderEl.value, 10) || 5 : 5);
            let labels, centroids;

            const minInliersRequired = window.__allowExploratoryClustering ? Math.max(k * 2, 6) : k * 3;
            if (inliers.length < minInliersRequired) {
                // Fall back if too few inliers for full K-means, treat all inliers as c0
                inliers.forEach(agent => { agent.archetype = 'c0'; agent._dynamicClusterId = 0; });
                k = 1;
                labels = new Array(inliers.length).fill(0);
                centroids = [new Array(prep.usable.length || 1).fill(0)];
            } else {
                let result;
                window.__clusterSampleNote = null;
                if (inlierStandardized.length > CLUSTER_FIT_SAMPLE) {
                    // Large upload: fit K-means on a seeded sample, then assign everyone to the nearest centroid.
                    const idx = [...Array(inlierStandardized.length).keys()];
                    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(seededRandom() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
                    const fit = kmeansBestOf(idx.slice(0, CLUSTER_FIT_SAMPLE).map(i => inlierStandardized[i]), k, 10);
                    const cents = fit.centroids;
                    result = {
                        centroids: cents,
                        assignments: inlierStandardized.map(p => { let b = 0, bd = Infinity; for (let c = 0; c < cents.length; c++) { const d = euclideanDist(p, cents[c]); if (d < bd) { bd = d; b = c; } } return b; })
                    };
                    window.__clusterSampleNote = { fit: CLUSTER_FIT_SAMPLE, total: inlierStandardized.length };
                    console.info(`[Dynamic Classification] ${inlierStandardized.length} inliers: K-means fitted on a ${CLUSTER_FIT_SAMPLE}-respondent sample, all respondents assigned to nearest centroid.`);
                } else {
                    result = kmeansBestOf(inlierStandardized, k, inlierStandardized.length >= 500 ? 10 : 25);
                }
                labels = result.assignments;
                centroids = result.centroids;
                
                // Assign inlier agents to respective K-means cluster key
                inliers.forEach((agent, i) => {
                    const cId = labels[i];
                    agent.archetype = 'c' + cId;
                    agent._dynamicClusterId = cId;
                });
            }

            // Record the exact displayed solution so K-check evaluates what the researcher sees
            window.__displayedClusterSolution = {
                k,
                objective: getClusteringObjective(),
                fingerprint: datasetFp,
                inlierStandardized,
                labels
            };

            // Calculate cluster centroids and summaries
            const clusterSums = Array.from({ length: k }, () => new Array(dFull).fill(0));
            const clusterCounts = new Array(k).fill(0);
            
            inlierVectors.forEach((v, i) => {
                const c = labels[i];
                clusterCounts[c]++;
                v.forEach((val, d) => { clusterSums[c][d] += val; });
            });
            const clusterAvgRaw = clusterSums.map((sums, c) => sums.map(s => s / (clusterCounts[c] || 1)));

            // Order K-means clusters by ascending mean across kept features (schema-independent)
            const clusterOrderScore = c => {
                const row = clusterAvgRaw[c];
                if (!row || !row.length) return 0;
                const idxs = (prep.usable && prep.usable.length) ? prep.usable : row.map((_, idx) => idx);
                return idxs.reduce((sum, idx) => sum + (row[idx] || 0), 0) / idxs.length;
            };
            const order = Array.from({ length: k }, (_, i) => i)
                .sort((a, b) => clusterOrderScore(a) - clusterOrderScore(b));

            const isZh = (typeof currentLang !== 'undefined' && currentLang === 'zh');
            const profiles = order.map((clusterId, ordinal) => {
                const centroidStd = centroids[clusterId];
                // Standardised centroids only cover the kept features: map back to CLUSTER_FEATURES indices.
                const ranked = centroidStd.map((z, u) => ({ d: prep.usable[u], z })).sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
                const topFeatures = ranked.slice(0, 2).map(r => ({
                    label: CLUSTER_FEATURES[r.d] ? CLUSTER_FEATURES[r.d].label : (isZh ? `維度 ${r.d}` : `dim ${r.d}`),
                    direction: r.z >= 0 ? (isZh ? '高' : 'High') : (isZh ? '低' : 'Low')
                }));
                const shortLabel = isZh
                    ? (topFeatures.map(f => `${f.label}${f.direction === '高' ? '偏高' : '偏低'}`).join(' / ') || `分群 ${ordinal + 1}`)
                    : (topFeatures.map(f => `${f.direction} ${f.label}`).join(' / ') || `Cluster ${ordinal + 1}`);
                return {
                    id: clusterId,
                    key: 'c' + clusterId,
                    ordinal,
                    label: shortLabel,
                    color: CLUSTER_COLORS[ordinal % CLUSTER_COLORS.length],
                    count: clusterCounts[clusterId],
                    topFeatures,
                    centroidRaw: clusterAvgRaw[clusterId]
                };
            });

            // Append a "not grouped" profile for DBSCAN outliers and respondents screened out as incomplete
            const notGrouped = outliers.length + incomplete.length;
            if (notGrouped > 0) {
                const ngAvg = new Array(dFull).fill(0);
                notGroupedVectors.forEach(v => v.forEach((val, d) => { ngAvg[d] += val / notGroupedVectors.length; }));
                const ngLabel = (outliers.length && incomplete.length)
                    ? (isZh ? '未分群（離群值與不完整回覆）' : 'Not grouped (outliers & incomplete responses)')
                    : incomplete.length
                        ? (isZh ? '未分群（不完整回覆）' : 'Not grouped (incomplete responses)')
                        : (isZh ? '低密度／離群值' : 'Low Density / Outliers');
                profiles.push({
                    id: -1,
                    key: 'outlier',
                    ordinal: profiles.length,
                    label: ngLabel,
                    color: '#8c8c8c',
                    count: notGrouped,
                    outlierCount: outliers.length,
                    incompleteCount: incomplete.length,
                    topFeatures: [{ direction: isZh ? '低' : 'Low', label: isZh ? '一致性／密度' : 'Conformity / Density' }],
                    centroidRaw: ngAvg
                });
            }

            window.__dynamicClusterProfiles = profiles;

            // LAYER 2 (during clustering): minimum cluster population and outlier share
            {
                const k2 = profiles.filter(p => p.key !== 'outlier').length;
                const minSize = Math.max(QUALITY.minClusterAbs, Math.ceil(QUALITY.minClusterShare * inliers.length));
                profiles.forEach(p => { p.belowMinSize = (p.key !== 'outlier' && k2 > 1 && p.count < minSize); });
                window.__clusterQuality = {
                    k: k2, inliers: inliers.length, outliers: outliers.length, incomplete: incomplete.length,
                    // outlier share is measured among VALID respondents (incomplete ones were screened out earlier)
                    outlierShare: prep.validIdx.length ? outliers.length / prep.validIdx.length : 0,
                    minSize,
                    small: profiles.filter(p => p.belowMinSize).map(p => ({ key: p.key, count: p.count, label: (isZh ? '分群 ' : 'Cluster ') + (p.ordinal + 1) }))
                };
                window.__kChoiceVerdict = null; // recomputed by the K check for this run
            }

            // Calculate mode values for each profile
            profiles.forEach(p => {
                const members = list.filter(m => m.archetype === p.key);
                p.members = members;
                p.age = calculateModeValue(members, 'Age', '36-45');
                p.exp = calculateModeValue(members, 'Experience', '3-5 years');
                p.customers = calculateModeValue(members, 'Clients', '51-100');
                p.badges = calculateTopGroupLabels(members).join(',');
                
                // Calculate dominant original archetype for this cluster
                const archetypeCounts = {};
                members.forEach(m => {
                    const a = m.researchArchetype || 'unknown';
                    archetypeCounts[a] = (archetypeCounts[a] || 0) + 1;
                });
                const dominant = Object.entries(archetypeCounts).sort((a, b) => b[1] - a[1])[0];
                p.dominantArchetype = dominant ? dominant[0] : 'explorer';
            });

            // Sync slider value
            const slider = document.getElementById('cluster-k-slider');
            const sliderVal = document.getElementById('cluster-k-value');
            if (slider) slider.value = k;
            if (sliderVal) sliderVal.textContent = k;

            const outlierPct = prep.validIdx.length > 0 ? ((outliers.length / prep.validIdx.length) * 100).toFixed(1) : '0.0';
            console.info(`[Dynamic Classification] ${list.length} respondents; ${prep.validIdx.length} valid after preprocessing (${incomplete.length} incomplete set aside, ${prep.adequacy.dropped.length} features dropped, ${prep.adequacy.imputedCells} gaps filled). Inliers: ${inliers.length} clustered into ${k} K-means groups on ${prep.usable.length} features. Outliers: ${outliers.length} (${outlierPct}% of valid) via DBSCAN.`);
        }

        let lastClusterResult = null;

        // Wrap long radar labels onto several short lines so they are not clipped on phones
        function radarLabelWrap(label, maxChars) {
            const narrow = window.innerWidth < 700;
            const max = maxChars || (narrow ? 13 : 24);
            const words = String(label).split(/\s+/); const lines = []; let cur = '';
            words.forEach(w => { if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else { cur = (cur + ' ' + w).trim(); } });
            if (cur) lines.push(cur);
            return lines.length > 1 ? lines : lines[0] || '';
        }
        function radarLabelSize() { return window.innerWidth < 700 ? 11 : 14; }

        function runClusterDiscovery(options = {}) {
            resetClusterSeed();
            const statusEl = document.getElementById('cluster-discovery-status');
            const k = parseInt(document.getElementById('cluster-k-slider').value, 10);
            const isZh = (typeof currentLang !== 'undefined' && currentLang === 'zh');

            if (!parsedData || parsedData.length === 0) {
                if (statusEl) statusEl.textContent = isZh ? '⚠️ 尚未載入資料。' : '⚠️ No data loaded.';
                return;
            }

            const rawMatrix = parsedData.map(extractClusterVector);
            const eb = evaluateGate(parsedData);
            const dims = eb.dims; // features actually used (after preprocessing)
            window.__evidenceBasedStatus = eb;

            // Only re-cluster if requested or not yet clustered
            if (options.recluster !== false || !window.__dynamicClusterProfiles || window.__dynamicClusterProfiles.length === 0) {
                assignDynamicArchetypes(parsedData, k);
                const profiles = window.__dynamicClusterProfiles || [];
                if (profiles.length > 0 && !profiles.some(p => p.key === activePersona)) {
                    activePersona = profiles[0].key;
                }
                renderArchetypeTabs();
            }

            // Check if blocked by Strict Evidence-Based Methodology Gate
            if (window.__evidenceBasedBlocked) {
                if (statusEl) {
                    statusEl.innerHTML = isZh ? `
                    <div style="background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.35); border-radius: 8px; padding: 14px 16px; margin-bottom: 12px; color: var(--text-primary); line-height: 1.6;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:8px;">
                            <div style="font-weight: 700; color: #f87171; display:flex; align-items:center; gap:6px;">
                                <span>🛡️ 實證方法學防護：已暫停多群統計分群</span>
                            </div>
                            <button type="button" onclick="toggleExploratoryMode(true)" class="btn btn-secondary" style="font-size:12px; padding:4px 12px; border-color:#f87171; color:#f87171; cursor:pointer;">
                                解鎖探索模式（未經驗證雛形分析）
                            </button>
                        </div>
                        <div style="font-size: var(--fs-small); color: var(--text-secondary);">
                            目前資料集僅有 <strong>${eb.n} 位有效受訪者</strong>，未達最低樣本數門檻（參照 Nielsen Norman Group 統計型人物誌指引，至少需 <strong>100 位</strong>有效受訪者，建議 500 位以上）。
                            此門檻為初步資料充足度防護，而非統計效度的保證。未達門檻時，系統預設進入單一整體分析，避免產出缺乏依據的行為分群，同時保留描述性研究洞察。若為前導測試、方法學實驗或介面雛形驗證，可點擊上方按鈕開啟探索模式。
                        </div>
                    </div>` : `
                    <div style="background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.35); border-radius: 8px; padding: 14px 16px; margin-bottom: 12px; color: var(--text-primary); line-height: 1.6;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:8px;">
                            <div style="font-weight: 700; color: #f87171; display:flex; align-items:center; gap:6px;">
                                <span>🛡️ Evidence-Based Methodology Gate: Statistical Clustering Paused</span>
                            </div>
                            <button type="button" onclick="toggleExploratoryMode(true)" class="btn btn-secondary" style="font-size:12px; padding:4px 12px; border-color:#f87171; color:#f87171; cursor:pointer;">
                                Unlock Exploratory Mode (Unvalidated)
                            </button>
                        </div>
                        <div style="font-size: var(--fs-small); color: var(--text-secondary);">
                            Current dataset has <strong>${eb.n} valid respondents</strong>, below the minimum sample size gate (drawing on Nielsen Norman Group's statistical persona guidelines: at least <strong>100 valid respondents</strong> required, 500+ recommended).
                            This threshold is a preliminary data adequacy safeguard, not a guarantee of statistical validity. Below it, the dataset defaults to single-cohort analysis, avoiding unsupported behavioural segmentation while preserving descriptive insights. For pilot studies, methodological experimentation or UI prototyping you may enable <strong>Exploratory Mode</strong> above.
                        </div>
                    </div>`;
                }
                const slider = document.getElementById('cluster-k-slider');
                const sliderVal = document.getElementById('cluster-k-value');
                if (slider) { slider.disabled = true; slider.style.opacity = '0.45'; }
                if (sliderVal) sliderVal.textContent = '1';

                // Update lastClusterResult to a single cohort so the radar/table/cards don't show stale clusters
                const nAll = parsedData.length || 1;
                const dimLen = rawMatrix[0] ? rawMatrix[0].length : 0;
                const avgAll = new Array(dimLen).fill(0);
                for (let i = 0; i < parsedData.length; i++) {
                    const v = rawMatrix[i];
                    if (v) for (let d = 0; d < dimLen; d++) avgAll[d] += v[d];
                }
                for (let d = 0; d < dimLen; d++) avgAll[d] /= nAll;
                lastClusterResult = {
                    clusters: [{ id: 0, key: 'c0', members: parsedData.slice(), avg: avgAll, topFeatures: [], dominantArchetype: 'all' }],
                    k: 1,
                    inertia: 0
                };

                const cr = document.getElementById('cluster-discovery-results');
                if (cr) cr.style.display = 'block';
                renderClusterDiscovery();
                renderEvidenceLayers();
                if (typeof initAnalyticsRadarChart === 'function') initAnalyticsRadarChart();
                return;
            }

            // Re-enable K slider when not blocked by the Evidence-Based Gate
            {
                const slider = document.getElementById('cluster-k-slider');
                const sliderVal = document.getElementById('cluster-k-value');
                if (slider) { slider.disabled = false; slider.style.opacity = '1'; }
                if (sliderVal && slider) sliderVal.textContent = slider.value;
            }

            const profiles = window.__dynamicClusterProfiles || [];
            // Linear O(N) grouping by cluster key
            const clusterMembersMap = {};
            const clusterSumsMap = {};
            const clusterArchetypesMap = {};
            profiles.forEach(p => {
                clusterMembersMap[p.key] = [];
                clusterSumsMap[p.key] = new Float64Array(rawMatrix[0] ? rawMatrix[0].length : 0);
                clusterArchetypesMap[p.key] = {};
            });
            for (let i = 0; i < parsedData.length; i++) {
                const m = parsedData[i];
                const key = m.archetype;
                if (clusterMembersMap[key]) {
                    clusterMembersMap[key].push(m);
                    const v = rawMatrix[i];
                    if (v) {
                        const sums = clusterSumsMap[key];
                        for (let d = 0; d < v.length; d++) sums[d] += v[d];
                    }
                    const a = m.researchArchetype || 'unknown';
                    clusterArchetypesMap[key][a] = (clusterArchetypesMap[key][a] || 0) + 1;
                }
            }

            const clusters = profiles.map(p => {
                const members = clusterMembersMap[p.key] || [];
                const n = members.length || 1;
                const sums = clusterSumsMap[p.key] || [];
                const avg = Array.from(sums, s => s / n);
                const archetypeCounts = clusterArchetypesMap[p.key] || {};
                const dominant = Object.entries(archetypeCounts).sort((a, b) => b[1] - a[1])[0];
                const dominantArchetype = dominant ? dominant[0] : 'explorer';
                return {
                    id: p.id,
                    key: p.key,
                    members,
                    avg,
                    topFeatures: p.topFeatures,
                    dominantArchetype
                };
            });

            lastClusterResult = { clusters, k, inertia: 0 };
            if (statusEl) {
                const sampleNote = window.__clusterSampleNote
                    ? (isZh ? ` 備註：K-means 以 ${window.__clusterSampleNote.fit.toLocaleString()} 位（共 ${window.__clusterSampleNote.total.toLocaleString()} 位）受訪者的樣本建模，其餘受訪者再歸入最近的分群。`
                          : ` Note: K-means was fitted on a sample of ${window.__clusterSampleNote.fit.toLocaleString()} of ${window.__clusterSampleNote.total.toLocaleString()} respondents; all respondents were then assigned to the nearest cluster.`)
                    : '';
                
                let bannerHtml = '';
                if (window.__allowExploratoryClustering && !eb.passed) {
                    bannerHtml = isZh ? `
                    <div style="background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 8px; padding: 8px 12px; margin-bottom: 8px; line-height: 1.45;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <span style="font-weight:700; color:#fbbf24;">⚠️ 探索模式進行中（未經驗證分析：N = ${eb.n} &lt; ${eb.requiredMin}）</span>
                            <button type="button" onclick="toggleExploratoryMode(false)" class="btn btn-secondary" style="font-size:11px; padding:3px 10px; cursor:pointer;">重新啟用實證防護</button>
                        </div>
                        <div style="font-size: var(--fs-small); color: var(--text-secondary); margin-top:2px;">
                            樣本數未達最低門檻（至少 100 位有效受訪者）。此分群尚未經驗證，僅供前導測試、方法學實驗或介面雛形使用，不宜作為正式決策依據。
                        </div>
                    </div>` : `
                    <div style="background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 8px; padding: 8px 12px; margin-bottom: 8px; line-height: 1.45;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <span style="font-weight:700; color:#fbbf24;">⚠️ Exploratory Mode Active (Unvalidated: N = ${eb.n} &lt; ${eb.requiredMin})</span>
                            <button type="button" onclick="toggleExploratoryMode(false)" class="btn btn-secondary" style="font-size:11px; padding:3px 10px; cursor:pointer;">Re-lock Evidence Gate</button>
                        </div>
                        <div style="font-size: var(--fs-small); color: var(--text-secondary); margin-top:2px;">
                            Below the minimum gate (at least 100 valid respondents). This segmentation has not been validated: use it for pilot studies, methodological experimentation or UI prototyping, not as a basis for decisions.
                        </div>
                    </div>`;
                    statusEl.innerHTML = bannerHtml;
                } else {
                    const targetNote = eb.meetsRecommended
                        ? (isZh ? '（達 500+ 建議目標）' : ' (meets 500+ target)')
                        : (isZh ? '（建議 500+ 更穩定）' : ' (500+ recommended)');
                    const accent = eb.meetsRecommended ? '#34d399' : '#60a5fa';
                    statusEl.innerHTML = `<div style="color:var(--text-secondary); line-height:1.45;"><span style="color:${accent}; font-weight:500;">✅ ${isZh ? `已將 ${parsedData.length} 份回覆分為 ${k} 群${targetNote}` : `${parsedData.length} responses grouped into ${k} clusters${targetNote}`}</span> — ${isZh ? '人物誌與歷程頁分頁已更新。' : 'Persona Dashboard and Journey Map tabs updated.'}${sampleNote}</div>`;
                }
            }
            renderClusterDiscovery();
            renderEvidenceLayers();
            if (typeof initAnalyticsRadarChart === 'function') {
                initAnalyticsRadarChart();
            }
            if (options.runKCheck || (!window.__kChoiceVerdict && parsedData.length <= K_CHECK_AUTO_MAX)) {
                runKChoiceCheck(k);
            }
        }

