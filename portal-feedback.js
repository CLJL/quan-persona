/* quan-persona - In-App Rating & Feedback Widget (Netlify Forms, zero-PII) */
(function () {
    const STORAGE_KEY = 'qp_rating_state';
    const RATED_COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;     // 90 days after rating
    const DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;   // 14 days after dismiss
    const MIN_SESSION_MS = 90 * 1000;                       // wait at least 90s before auto-prompt

    const sessionStart = Date.now();
    const visitedSections = new Set(['personas']);
    let selectedRating = 0;
    let selectedTags = new Set();
    let currentTrigger = 'manual';
    let autoPromptTimer = null;

    function isZh() {
        return (typeof currentLang !== 'undefined' && currentLang === 'zh')
            || document.documentElement.getAttribute('data-lang') === 'zh';
    }

    function readState() {
        try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch (e) { return {}; }
    }
    function writeState(patch) {
        try {
            const next = Object.assign(readState(), patch);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch (e) {}
    }

    function canAutoPrompt() {
        const st = readState();
        const now = Date.now();
        if (st.ratedAt && (now - st.ratedAt) < RATED_COOLDOWN_MS) return false;
        if (st.dismissedAt && (now - st.dismissedAt) < DISMISS_COOLDOWN_MS) return false;
        // Never interrupt while intro video, language gate, schema modal, or tutorial chooser is open
        const blockers = ['commercial-video-modal', 'lang-gate', 'schema-builder-modal', 'csv-mapping-modal', 'qps-chooser'];
        for (const id of blockers) {
            const el = document.getElementById(id);
            if (el && (el.classList.contains('active') || el.classList.contains('show') || el.style.display === 'flex')) {
                return false;
            }
        }
        return true;
    }

    function getCopy() {
        const zh = isZh();
        return {
            title: zh ? 'quan-persona 對您的研究有幫助嗎？' : 'How useful is quan-persona for your research?',
            labels: zh
                ? ['', '1 · 很需要改進', '2 · 有些困擾', '3 · 普通', '4 · 很有幫助', '5 · 非常有幫助']
                : ['', '1 · Needs work', '2 · Frustrating', '3 · Okay', '4 · Helpful', '5 · Very helpful'],
            lowPrompt: zh ? '哪個部分讓您覺得卡關或不清楚？（選填）' : 'What felt confusing or got in your way? (optional)',
            highPrompt: zh ? '哪個功能最有幫助，或希望我們下一步做什麼？（選填）' : 'What was most helpful, or what should we build next? (optional)',
            tags: zh
                ? [
                    { id: 'schema', label: '問卷架構設計' },
                    { id: 'csv', label: 'CSV 上傳對應' },
                    { id: 'clustering', label: '分群與指標解讀' },
                    { id: 'journey_bp', label: '歷程地圖／服務藍圖' },
                    { id: 'mobile', label: '手機版體驗' }
                  ]
                : [
                    { id: 'schema', label: 'Schema setup' },
                    { id: 'csv', label: 'CSV upload' },
                    { id: 'clustering', label: 'Clustering clarity' },
                    { id: 'journey_bp', label: 'Journey / Blueprint' },
                    { id: 'mobile', label: 'Mobile layout' }
                  ],
            placeholder: zh ? '輸入簡短意見或建議…' : 'Share a quick note or suggestion...',
            privacy: zh ? '🔒 僅傳送匿名評分，您的問卷資料不會離開本機瀏覽器。' : '🔒 Anonymous feedback only — your survey data stays in your browser.',
            submit: zh ? '送出回饋' : 'Submit',
            submitting: zh ? '送出中…' : 'Sending…',
            skip: zh ? '先不用' : 'Not now',
            thanks: zh ? '✓ 感謝您的寶貴回饋！' : '✓ Thank you for your feedback!',
            err: zh ? '送出失敗，請稍後再試。' : 'Could not send right now — please try again later.'
        };
    }

    function ensureCard() {
        let card = document.getElementById('qp-rating-card');
        if (!card) {
            card = document.createElement('aside');
            card.id = 'qp-rating-card';
            card.setAttribute('role', 'dialog');
            card.setAttribute('aria-label', 'In-app feedback');
            document.body.appendChild(card);
        }
        return card;
    }

    function renderCard() {
        const card = ensureCard();
        const c = getCopy();
        const starsHtml = [1, 2, 3, 4, 5].map(n => {
            const on = n <= selectedRating;
            return `<button type="button" class="qpr-star${on ? ' on' : ''}" data-star="${n}" aria-label="${n} / 5" onclick="window.__qprSelectStar(${n})">★</button>`;
        }).join('');

        let step2Html = '';
        if (selectedRating > 0) {
            const promptTxt = selectedRating <= 3 ? c.lowPrompt : c.highPrompt;
            const tagsHtml = selectedRating <= 3
                ? `<div class="qpr-tags">${c.tags.map(t => `<button type="button" class="qpr-tag${selectedTags.has(t.id) ? ' active' : ''}" onclick="window.__qprToggleTag('${t.id}')">${t.label}</button>`).join('')}</div>`
                : '';
            const existingComment = (document.getElementById('qpr-comment') || {}).value || '';
            step2Html = `
                <div class="qpr-step2">
                    <div class="qpr-subprompt">${promptTxt}</div>
                    ${tagsHtml}
                    <textarea id="qpr-comment" class="qpr-textarea" rows="2" placeholder="${c.placeholder}">${existingComment.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</textarea>
                    <div class="qpr-privacy">${c.privacy}</div>
                    <div class="qpr-actions">
                        <button type="button" class="qpr-btn-ghost" onclick="window.closeRatingWidget(true)">${c.skip}</button>
                        <button type="button" id="qpr-submit-btn" class="qpr-btn-primary" onclick="window.__qprSubmit()">${c.submit}</button>
                    </div>
                </div>
            `;
        } else {
            step2Html = `<div class="qpr-privacy" style="margin-top:8px;">${c.privacy}</div>`;
        }

        card.innerHTML = `
            <div class="qpr-head">
                <span class="qpr-title">⭐ ${c.title}</span>
                <button type="button" class="qpr-close" aria-label="Close" onclick="window.closeRatingWidget(true)">&times;</button>
            </div>
            <div class="qpr-stars-row">
                <div class="qpr-stars">${starsHtml}</div>
                <span class="qpr-rating-label">${c.labels[selectedRating] || ''}</span>
            </div>
            ${step2Html}
        `;
    }

    function openRatingWidget(trigger) {
        currentTrigger = trigger || 'manual';
        selectedRating = 0;
        selectedTags = new Set();
        const card = ensureCard();
        renderCard();
        card.classList.add('open');
    }

    function closeRatingWidget(snooze) {
        const card = document.getElementById('qp-rating-card');
        if (card) card.classList.remove('open');
        if (snooze) writeState({ dismissedAt: Date.now() });
    }

    window.__qprSelectStar = function (n) {
        selectedRating = n;
        renderCard();
    };

    window.__qprToggleTag = function (id) {
        if (selectedTags.has(id)) selectedTags.delete(id);
        else selectedTags.add(id);
        renderCard();
    };

    window.__qprSubmit = async function () {
        if (!selectedRating) return;
        const c = getCopy();
        const btn = document.getElementById('qpr-submit-btn');
        const comment = ((document.getElementById('qpr-comment') || {}).value || '').trim();
        if (btn) { btn.disabled = true; btn.textContent = c.submitting; }

        const payload = {
            'form-name': 'in-app-rating',
            rating: String(selectedRating),
            tags: Array.from(selectedTags).join(', '),
            comment: comment.slice(0, 1000),
            section: (typeof activeSection !== 'undefined' && activeSection) ? activeSection : 'personas',
            lang: isZh() ? 'zh' : 'en',
            device: window.innerWidth <= 768 ? 'mobile' : 'desktop',
            trigger: currentTrigger
        };

        const body = Object.keys(payload)
            .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(payload[k]))
            .join('&');

        let ok = false;
        if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
            try {
                const res = await fetch('/', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body
                });
                ok = res.ok;
            } catch (e) {
                ok = false;
            }
        } else {
            // Local file:// preview — simulate success and log payload for testing
            console.info('[In-App Rating · local preview]', payload);
            ok = true;
        }

        const card = document.getElementById('qp-rating-card');
        if (ok) {
            writeState({ ratedAt: Date.now(), lastRating: selectedRating });
            if (card) {
                card.innerHTML = `<div class="qpr-thanks">${c.thanks}</div>`;
                setTimeout(() => closeRatingWidget(false), 2200);
            }
        } else {
            if (btn) { btn.disabled = false; btn.textContent = c.submit; }
            const errEl = document.createElement('div');
            errEl.style.cssText = 'color:#f87171; font-size:12px; margin-top:6px;';
            errEl.textContent = c.err;
            if (card) card.appendChild(errEl);
        }
    };

    function scheduleAutoPrompt(reason, delayMs) {
        if (!canAutoPrompt()) return;
        clearTimeout(autoPromptTimer);
        autoPromptTimer = setTimeout(() => {
            if (canAutoPrompt()) openRatingWidget(reason);
        }, delayMs || 3500);
    }

    // Track section visits & high-value milestones so auto-prompt fires gently after real value
    window.notifyRatingMilestone = function (reason) {
        if (reason === 'csv_upload' || reason === 'schema_apply' || reason === 'export_download' || reason === 'tour_complete') {
            scheduleAutoPrompt(reason, 4500);
            return;
        }
        if (reason) visitedSections.add(reason);
        if (visitedSections.size >= 2 && (Date.now() - sessionStart) >= MIN_SESSION_MS) {
            scheduleAutoPrompt('exploration', 4000);
        }
    };

    // Passive check after MIN_SESSION_MS if user already explored 2+ sections
    setTimeout(() => {
        if (visitedSections.size >= 2 && canAutoPrompt()) {
            scheduleAutoPrompt('exploration', 3000);
        }
    }, MIN_SESSION_MS + 2000);

    window.openRatingWidget = openRatingWidget;
    window.closeRatingWidget = closeRatingWidget;
})();
