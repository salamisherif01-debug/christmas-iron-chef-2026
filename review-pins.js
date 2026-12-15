/**
 * Christmas Iron Chef 2026 — Click-to-Pin Review Mode (?review=1)
 * Inactive for normal guests; loads UI only when URL includes ?review=1.
 * Syncs pinned comments to the admin.easystriketools@gmail.com Google Sheet
 * via Google Apps Script Web App.
 */
(function () {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  if (params.get('review') !== '1') return;

  // Deployed Google Apps Script Web App URL (linked to "Christmas Iron Chef 2026 — Website Feedback" Sheet):
  const GOOGLE_SHEET_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbzGy651Ki39Kc40PVM08tFLuP-9S_pqCRCkD6pm4AcCXkpzcbhUuPEM_J-E-0olQyq4xA/exec';

  const STORAGE_KEY_PINS = 'cic2026_review_pins_v1';
  const STORAGE_KEY_NAME = 'cic2026_review_name_v1';
  const STORAGE_KEY_TIP = 'cic2026_review_tip_dismissed_v1';

  let pins = [];
  let pinMode = false;
  let pinsVisible = true;
  let activePopover = null;
  let drawerOpen = false;
  let drawerFilter = 'Open';

  const SECTION_LABELS = {
    top: 'Hero / Top',
    ingredient: 'Secret Ingredient (3D Apple)',
    schedule: 'Evening Schedule',
    scoring: 'Scoring & 3D Trophy',
    photowall: 'Photo Wall & Kululu',
    guide: 'Guest Guide & Allergies',
    invite: '3D Invitation Card',
    body: 'Page'
  };

  function injectStyles() {
    const style = document.createElement('style');
    style.id = 'cic-review-styles';
    style.textContent = `
      body.cic-pin-cursor, body.cic-pin-cursor * { cursor: crosshair !important; }
      .cic-review-ui, .cic-review-ui * {
        box-sizing: border-box;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .cic-review-bar {
        position: fixed;
        right: 18px;
        bottom: 18px;
        z-index: 99990;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 999px;
        background: rgba(24, 16, 18, 0.94);
        color: #fff;
        border: 1px solid rgba(212, 175, 55, 0.5);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
        backdrop-filter: blur(10px);
        flex-wrap: wrap;
        max-width: calc(100vw - 24px);
      }
      .cic-review-badge {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #f3d078;
        padding: 0 4px;
      }
      .cic-btn {
        appearance: none;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(255, 255, 255, 0.08);
        color: #fff;
        font-size: 13px;
        font-weight: 600;
        padding: 7px 12px;
        border-radius: 999px;
        cursor: pointer !important;
        transition: background 0.15s, transform 0.15s, border-color 0.15s;
      }
      .cic-btn:hover { background: rgba(255, 255, 255, 0.18); }
      .cic-btn-primary {
        background: #b11f2b;
        border-color: #e25864;
      }
      .cic-btn-primary:hover { background: #c92634; }
      .cic-btn-active {
        background: #d4af37;
        color: #1a1112;
        border-color: #f5df90;
      }
      .cic-btn-active:hover { background: #e3be45; }

      .cic-pin-layer {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 99900;
      }
      .cic-pin {
        position: absolute;
        transform: translate(-50%, -100%);
        width: 30px;
        height: 30px;
        border-radius: 50% 50% 50% 4px;
        background: #b11f2b;
        color: #fff;
        border: 2px solid #f7df9c;
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
        font-size: 12px;
        font-weight: 800;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        cursor: pointer !important;
        transition: transform 0.15s;
      }
      .cic-pin:hover { transform: translate(-50%, -105%) scale(1.12); }
      .cic-pin.is-must-fix { background: #9b111e; border-color: #ffd166; }
      .cic-pin.is-love { background: #1e6f43; border-color: #c8f5da; }
      .cic-pin.is-resolved { background: #5a5a5a; border-color: #d0d0d0; opacity: 0.65; }

      .cic-popover {
        position: fixed;
        z-index: 99995;
        width: 310px;
        max-width: calc(100vw - 24px);
        background: #fff;
        color: #1f1718;
        border-radius: 14px;
        border: 1px solid rgba(124, 23, 32, 0.2);
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
        padding: 14px;
      }
      .cic-popover h4 {
        margin: 0 0 8px;
        font-size: 14px;
        color: #7c1720;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .cic-popover label {
        display: block;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #6b5b5d;
        margin: 8px 0 4px;
      }
      .cic-popover input, .cic-popover select, .cic-popover textarea {
        width: 100%;
        border: 1px solid #d7cfd0;
        border-radius: 8px;
        padding: 8px 10px;
        font-size: 13px;
        color: #1f1718;
        background: #fdfbfb;
      }
      .cic-popover textarea { min-height: 76px; resize: vertical; }
      .cic-popover-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 10px;
      }
      .cic-pop-btn {
        border: 1px solid #d7cfd0;
        background: #f5f2f2;
        color: #1f1718;
        font-size: 12px;
        font-weight: 600;
        padding: 7px 12px;
        border-radius: 8px;
        cursor: pointer !important;
      }
      .cic-pop-btn-save {
        background: #9b111e;
        border-color: #9b111e;
        color: #fff;
      }
      .cic-meta {
        font-size: 11px;
        color: #6b5b5d;
        margin-bottom: 8px;
      }
      .cic-comment-body {
        font-size: 13px;
        line-height: 1.45;
        white-space: pre-wrap;
        background: #faf7f7;
        border: 1px solid #eee5e6;
        border-radius: 8px;
        padding: 9px 10px;
        margin-bottom: 10px;
      }
      .cic-pill {
        display: inline-block;
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        padding: 2px 7px;
        border-radius: 999px;
        background: #f4e6e7;
        color: #7c1720;
      }
      .cic-pill.is-resolved { background: #e6f4ea; color: #1e6f43; }

      .cic-drawer {
        position: fixed;
        top: 0;
        right: 0;
        width: 360px;
        max-width: 92vw;
        height: 100vh;
        z-index: 99992;
        background: #fff;
        color: #1f1718;
        box-shadow: -12px 0 36px rgba(0, 0, 0, 0.25);
        display: flex;
        flex-direction: column;
        transform: translateX(105%);
        transition: transform 0.22s ease;
      }
      .cic-drawer.open { transform: translateX(0); }
      .cic-drawer-head {
        padding: 16px;
        background: #7c1720;
        color: #fff;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .cic-drawer-head h3 { margin: 0; font-size: 15px; }
      .cic-drawer-sub {
        padding: 10px 16px;
        background: #faf5f5;
        border-bottom: 1px solid #eadede;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 12px;
      }
      .cic-drawer-list {
        flex: 1;
        overflow-y: auto;
        padding: 12px 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .cic-drawer-item {
        border: 1px solid #eadede;
        border-radius: 10px;
        padding: 10px 12px;
        background: #fff;
        cursor: pointer !important;
        transition: border-color 0.15s, background 0.15s;
      }
      .cic-drawer-item:hover { border-color: #b11f2b; background: #fffafa; }
      .cic-toast {
        position: fixed;
        left: 50%;
        bottom: 78px;
        transform: translateX(-50%);
        z-index: 99999;
        background: rgba(24, 16, 18, 0.94);
        color: #fff;
        padding: 9px 16px;
        border-radius: 999px;
        font-size: 13px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.2s;
      }
      .cic-toast.show { opacity: 1; }
      .cic-banner {
        position: fixed;
        top: 12px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 99985;
        background: rgba(124, 23, 32, 0.95);
        color: #fff;
        font-size: 12px;
        font-weight: 600;
        padding: 7px 14px;
        border-radius: 999px;
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.22);
        pointer-events: none;
        display: none;
      }
      .cic-banner.show { display: block; }
      .cic-welcome-tip {
        position: fixed;
        right: 18px;
        bottom: 76px;
        z-index: 99991;
        width: 300px;
        max-width: calc(100vw - 24px);
        background: #fff;
        color: #1f1718;
        border: 1px solid rgba(124, 23, 32, 0.25);
        border-radius: 14px;
        padding: 12px 14px;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.25);
        font-size: 13px;
        line-height: 1.45;
      }
      .cic-welcome-tip strong { color: #7c1720; }
      .cic-welcome-tip-actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 8px;
      }
    `;
    document.head.appendChild(style);
  }

  function showToast(msg) {
    let t = document.getElementById('cicReviewToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'cicReviewToast';
      t.className = 'cic-review-ui cic-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  function loadLocalPins() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PINS);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalPins() {
    try {
      localStorage.setItem(STORAGE_KEY_PINS, JSON.stringify(pins));
    } catch (_) {}
  }

  async function fetchRemotePins() {
    if (!GOOGLE_SHEET_WEBHOOK_URL) {
      pins = loadLocalPins();
      renderAll();
      return;
    }
    try {
      const res = await fetch(GOOGLE_SHEET_WEBHOOK_URL, { method: 'GET' });
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.pins)) {
        pins = data.pins;
        saveLocalPins();
        renderAll();
      }
    } catch (err) {
      pins = loadLocalPins();
      renderAll();
      showToast('Loaded local pins (could not reach Google Sheet)');
    }
  }

  async function postToSheet(payload) {
    if (!GOOGLE_SHEET_WEBHOOK_URL) {
      showToast('Saved locally — connect Google Sheet URL to sync');
      return false;
    }
    try {
      await fetch(GOOGLE_SHEET_WEBHOOK_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      showToast('Saved to Google Sheet');
      return true;
    } catch (err) {
      showToast('Saved locally — Sheet sync failed');
      return false;
    }
  }

  function getSectionElement(sectionId) {
    if (sectionId && sectionId !== 'body') {
      const el = document.getElementById(sectionId);
      if (el) return el;
    }
    return document.body;
  }

  function ensurePinLayer(sectionEl) {
    if (getComputedStyle(sectionEl).position === 'static') {
      sectionEl.style.position = 'relative';
    }
    let layer = sectionEl.querySelector(':scope > .cic-pin-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'cic-review-ui cic-pin-layer';
      sectionEl.appendChild(layer);
    }
    return layer;
  }

  function closePopover() {
    if (activePopover) {
      activePopover.remove();
      activePopover = null;
    }
  }

  function clampPopoverPosition(x, y) {
    const w = 320;
    const h = 290;
    const left = Math.min(Math.max(12, x + 14), window.innerWidth - w - 12);
    const top = Math.min(Math.max(12, y - 20), window.innerHeight - h - 12);
    return { left, top };
  }

  function openPinDetails(pin, index, clientX, clientY) {
    closePopover();
    const pos = clampPopoverPosition(clientX || window.innerWidth / 2 - 150, clientY || 140);
    const pop = document.createElement('div');
    pop.className = 'cic-review-ui cic-popover';
    pop.style.left = pos.left + 'px';
    pop.style.top = pos.top + 'px';

    const sectionName = SECTION_LABELS[pin.section] || pin.section;
    const isResolved = pin.status === 'Resolved';
    const timeStr = pin.timestamp ? new Date(pin.timestamp).toLocaleString() : '';

    pop.innerHTML = `
      <h4>
        <span>Pin #${index + 1} · ${escapeHtml(pin.reviewer || 'Guest')}</span>
        <span class="cic-pill ${isResolved ? 'is-resolved' : ''}">${escapeHtml(pin.status || 'Open')}</span>
      </h4>
      <div class="cic-meta">${escapeHtml(sectionName)} · ${escapeHtml(pin.priority || 'Quick Tweak')}${timeStr ? ' · ' + escapeHtml(timeStr) : ''}</div>
      <div class="cic-comment-body">${escapeHtml(pin.comment)}</div>
      <div class="cic-popover-actions">
        <button type="button" class="cic-pop-btn" data-action="toggle-resolve">${isResolved ? 'Reopen' : 'Mark Resolved'}</button>
        <button type="button" class="cic-pop-btn" data-action="close">Close</button>
      </div>
    `;

    pop.querySelector('[data-action="close"]').addEventListener('click', closePopover);
    pop.querySelector('[data-action="toggle-resolve"]').addEventListener('click', async () => {
      pin.status = isResolved ? 'Open' : 'Resolved';
      saveLocalPins();
      renderAll();
      closePopover();
      await postToSheet({ action: 'resolve', id: pin.id, status: pin.status });
    });

    document.body.appendChild(pop);
    activePopover = pop;
  }

  function openNewPinForm(sectionId, xPct, yPct, clientX, clientY) {
    closePopover();
    const pos = clampPopoverPosition(clientX, clientY);
    const savedName = localStorage.getItem(STORAGE_KEY_NAME) || '';
    const sectionName = SECTION_LABELS[sectionId] || sectionId;

    const pop = document.createElement('div');
    pop.className = 'cic-review-ui cic-popover';
    pop.style.left = pos.left + 'px';
    pop.style.top = pos.top + 'px';

    pop.innerHTML = `
      <h4>
        <span>New Pin · ${escapeHtml(sectionName)}</span>
      </h4>
      <label for="cicReviewerInput">Your Name</label>
      <input id="cicReviewerInput" type="text" placeholder="e.g. Darcy" value="${escapeHtml(savedName)}" />
      <label for="cicPriorityInput">Type</label>
      <select id="cicPriorityInput">
        <option value="Quick Tweak">Quick Tweak</option>
        <option value="Must Fix">Must Fix</option>
        <option value="Love It">Love It</option>
      </select>
      <label for="cicCommentInput">Comment</label>
      <textarea id="cicCommentInput" placeholder="What should we change or keep here?"></textarea>
      <div class="cic-popover-actions">
        <button type="button" class="cic-pop-btn" data-action="cancel">Cancel</button>
        <button type="button" class="cic-pop-btn cic-pop-btn-save" data-action="save">Save Pin</button>
      </div>
    `;

    pop.querySelector('[data-action="cancel"]').addEventListener('click', closePopover);
    pop.querySelector('[data-action="save"]').addEventListener('click', async () => {
      const reviewer = (pop.querySelector('#cicReviewerInput').value || '').trim() || 'Guest';
      const priority = pop.querySelector('#cicPriorityInput').value;
      const comment = (pop.querySelector('#cicCommentInput').value || '').trim();
      if (!comment) {
        pop.querySelector('#cicCommentInput').focus();
        return;
      }
      try { localStorage.setItem(STORAGE_KEY_NAME, reviewer); } catch (_) {}

      const newPin = {
        id: 'PIN-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        reviewer,
        section: sectionId,
        priority,
        comment,
        xPct: Number(xPct.toFixed(2)),
        yPct: Number(yPct.toFixed(2)),
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        status: 'Open',
        pageUrl: window.location.href
      };

      pins.push(newPin);
      saveLocalPins();
      setPinMode(false);
      closePopover();
      renderAll();

      await postToSheet({ action: 'create', ...newPin });
    });

    document.body.appendChild(pop);
    activePopover = pop;
    pop.querySelector('#cicCommentInput').focus();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderPins() {
    document.querySelectorAll('.cic-pin-layer').forEach(el => { el.innerHTML = ''; });
    if (!pinsVisible) return;

    pins.forEach((pin, idx) => {
      const secEl = getSectionElement(pin.section);
      const layer = ensurePinLayer(secEl);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cic-pin';
      if (pin.status === 'Resolved') btn.classList.add('is-resolved');
      else if (pin.priority === 'Must Fix') btn.classList.add('is-must-fix');
      else if (pin.priority === 'Love It') btn.classList.add('is-love');

      btn.style.left = `${pin.xPct}%`;
      btn.style.top = `${pin.yPct}%`;
      btn.textContent = String(idx + 1);
      btn.title = `${pin.reviewer}: ${pin.comment}`;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const r = btn.getBoundingClientRect();
        openPinDetails(pin, idx, r.left, r.top);
      });

      layer.appendChild(btn);
    });
  }

  function renderDrawer() {
    const list = document.getElementById('cicDrawerList');
    const countBtn = document.getElementById('cicCountBtn');
    const openCount = pins.filter(p => p.status !== 'Resolved').length;
    if (countBtn) countBtn.textContent = `Comments (${openCount})`;
    if (!list) return;

    const filtered = pins
      .map((p, idx) => ({ p, idx }))
      .filter(({ p }) => drawerFilter === 'All' ? true : (drawerFilter === 'Resolved' ? p.status === 'Resolved' : p.status !== 'Resolved'));

    if (!filtered.length) {
      list.innerHTML = `<div style="font-size:13px;color:#6b5b5d;padding:18px 4px;">No ${drawerFilter.toLowerCase()} comments yet. Click <strong>+ Pin a Comment</strong> and tap anywhere on the page.</div>`;
      return;
    }

    list.innerHTML = '';
    filtered.forEach(({ p, idx }) => {
      const item = document.createElement('div');
      item.className = 'cic-drawer-item';
      const secName = SECTION_LABELS[p.section] || p.section;
      item.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <strong style="font-size:13px;color:#7c1720;">#${idx + 1} ${escapeHtml(p.reviewer)}</strong>
          <span class="cic-pill ${p.status === 'Resolved' ? 'is-resolved' : ''}">${escapeHtml(p.priority)}</span>
        </div>
        <div style="font-size:11px;color:#6b5b5d;margin-bottom:5px;">${escapeHtml(secName)}</div>
        <div style="font-size:13px;line-height:1.4;">${escapeHtml(p.comment)}</div>
      `;
      item.addEventListener('click', () => {
        const secEl = getSectionElement(p.section);
        secEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => openPinDetails(p, idx, window.innerWidth / 2 - 160, 140), 380);
      });
      list.appendChild(item);
    });
  }

  function renderAll() {
    renderPins();
    renderDrawer();
  }

  function setPinMode(next) {
    pinMode = next;
    document.body.classList.toggle('cic-pin-cursor', pinMode);
    const pinBtn = document.getElementById('cicPinModeBtn');
    const banner = document.getElementById('cicReviewBanner');
    if (pinBtn) {
      pinBtn.classList.toggle('cic-btn-active', pinMode);
      pinBtn.classList.toggle('cic-btn-primary', !pinMode);
      pinBtn.textContent = pinMode ? 'Cancel Pinning' : '+ Pin a Comment';
    }
    if (banner) {
      banner.classList.toggle('show', pinMode);
    }
  }

  function buildUI() {
    const banner = document.createElement('div');
    banner.id = 'cicReviewBanner';
    banner.className = 'cic-review-ui cic-banner';
    banner.textContent = 'Pin Mode Active — Click anywhere on the page to drop a comment pin';
    document.body.appendChild(banner);

    const bar = document.createElement('div');
    bar.className = 'cic-review-ui cic-review-bar';
    bar.innerHTML = `
      <span class="cic-review-badge">Review Mode</span>
      <button type="button" id="cicPinModeBtn" class="cic-btn cic-btn-primary">+ Pin a Comment</button>
      <button type="button" id="cicCountBtn" class="cic-btn">Comments (0)</button>
      <button type="button" id="cicTogglePinsBtn" class="cic-btn">Hide Pins</button>
      <button type="button" id="cicRefreshBtn" class="cic-btn" title="Refresh from Google Sheet">↻</button>
    `;
    document.body.appendChild(bar);

    const drawer = document.createElement('aside');
    drawer.id = 'cicReviewDrawer';
    drawer.className = 'cic-review-ui cic-drawer';
    drawer.innerHTML = `
      <div class="cic-drawer-head">
        <h3>Pinned Feedback</h3>
        <button type="button" id="cicDrawerClose" class="cic-btn">Close</button>
      </div>
      <div class="cic-drawer-sub">
        <span>${GOOGLE_SHEET_WEBHOOK_URL ? 'Synced to Google Sheet' : 'Local Preview (Sheet URL not set yet)'}</span>
        <select id="cicDrawerFilter" style="font-size:12px;padding:3px 6px;border-radius:6px;border:1px solid #d7cfd0;">
          <option value="Open">Open</option>
          <option value="Resolved">Resolved</option>
          <option value="All">All</option>
        </select>
      </div>
      <div id="cicDrawerList" class="cic-drawer-list"></div>
    `;
    document.body.appendChild(drawer);

    document.getElementById('cicPinModeBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      closePopover();
      const tip = document.getElementById('cicWelcomeTip');
      if (tip) tip.remove();
      try { localStorage.setItem(STORAGE_KEY_TIP, '1'); } catch (_) {}
      setPinMode(!pinMode);
    });

    if (!localStorage.getItem(STORAGE_KEY_TIP)) {
      const tip = document.createElement('div');
      tip.id = 'cicWelcomeTip';
      tip.className = 'cic-review-ui cic-welcome-tip';
      tip.innerHTML = `
        <div><strong>Leave feedback right on the page:</strong><br>Tap <strong>+ Pin a Comment</strong> below, then click anywhere on the site to drop a note.</div>
        <div class="cic-welcome-tip-actions">
          <button type="button" id="cicTipGotIt" class="cic-pop-btn cic-pop-btn-save">Got it</button>
        </div>
      `;
      document.body.appendChild(tip);
      document.getElementById('cicTipGotIt').addEventListener('click', () => {
        tip.remove();
        try { localStorage.setItem(STORAGE_KEY_TIP, '1'); } catch (_) {}
      });
    }

    document.getElementById('cicCountBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      drawerOpen = !drawerOpen;
      drawer.classList.toggle('open', drawerOpen);
    });

    document.getElementById('cicDrawerClose').addEventListener('click', () => {
      drawerOpen = false;
      drawer.classList.remove('open');
    });

    document.getElementById('cicDrawerFilter').addEventListener('change', (e) => {
      drawerFilter = e.target.value;
      renderDrawer();
    });

    document.getElementById('cicTogglePinsBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      pinsVisible = !pinsVisible;
      e.target.textContent = pinsVisible ? 'Hide Pins' : 'Show Pins';
      renderPins();
    });

    document.getElementById('cicRefreshBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      fetchRemotePins();
      showToast('Refreshed pins');
    });

    // Click-to-pin handler on the document
    document.addEventListener('click', (e) => {
      if (!pinMode) return;
      if (e.target.closest('.cic-review-ui')) return;
      e.preventDefault();
      e.stopPropagation();

      const sectionEl = e.target.closest('section[id]') || document.body;
      const sectionId = sectionEl.id || 'body';
      const rect = sectionEl.getBoundingClientRect();
      const xPct = Math.min(98, Math.max(2, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100));
      const yPct = Math.min(98, Math.max(2, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100));

      openNewPinForm(sectionId, xPct, yPct, e.clientX, e.clientY);
    }, true);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closePopover();
        if (pinMode) setPinMode(false);
      }
    });
  }

  function init() {
    injectStyles();
    buildUI();
    fetchRemotePins();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
