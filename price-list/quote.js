/* Nexus Trading price list — quote request to Instagram DM
   - 見積の中身はお客様のブラウザの中だけで作る。どこにも送信・保存しない（カートだけ端末内に保存）。
   - Instagram の DM は本文を前もって入れられないため、「文面をコピー → DM を開く → 貼り付けて送信」の3手順にする。 */
(function () {
  'use strict';
  const IG_USER = 'mie_pcg_japancard';
  const DM_URL = 'https://ig.me/m/' + IG_USER;
  const CART_KEY = 'nexusQuoteCart';
  const MAX_ASK = 99;

  const DATA = Array.isArray(window.DARUMA_PRICE_GROUPS) ? window.DARUMA_PRICE_GROUPS : [];
  const isNum = v => typeof v === 'number' && isFinite(v);
  const esc = s => String(s ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  const yen = v => '¥' + new Intl.NumberFormat('ja-JP').format(v);
  const keyOf = (g, v) => [g.item, v.type, v.condition].join(' | ');
  const plain = s => String(s || '').replace(/[^\x20-\x7E]/g, '').trim();
  const $ = s => document.querySelector(s);

  let cart = load();
  let step = 'review';            // review | sent

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY));
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch (e) { return {}; }
  }
  function save() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* storage blocked */ } }

  function find(k) {
    for (const g of DATA) for (const v of g.variants || []) if (keyOf(g, v) === k) return { g, v };
    return null;
  }
  const maxOf = v => (isNum(v.stock) ? Math.max(1, v.stock) : MAX_ASK);

  function lines() {
    return Object.keys(cart).map(k => {
      const f = find(k); if (!f) return null;
      const qty = Math.min(cart[k], maxOf(f.v));
      return { k, g: f.g, v: f.v, qty, sub: isNum(f.v.price) ? f.v.price * qty : null };
    }).filter(Boolean);
  }

  /* ---------- 一覧の行に付けるボタン ---------- */
  function button(g, v) {
    const k = keyOf(g, v);
    const q = Math.min(cart[k] || 0, maxOf(v));
    const ask = !isNum(v.price);
    if (!q) {
      return `<div class="nq-row"><button type="button" class="nq-add${ask ? ' is-ask' : ''}" data-nq-add="${esc(k)}">${ask ? '+ Ask price' : '+ Add to quote'}</button></div>`;
    }
    return `<div class="nq-row is-in"><span class="nq-in">✓ In quote</span>
      <span class="nq-step" role="group" aria-label="Quantity">
        <button type="button" data-nq-dec="${esc(k)}" aria-label="One less">−</button><b>${q}</b><button type="button" data-nq-inc="${esc(k)}" aria-label="One more"${q >= maxOf(v) ? ' disabled' : ''}>+</button>
      </span></div>`;
  }

  /* ---------- 見積パネル ---------- */
  function render() {
    const ls = lines();
    const n = ls.reduce((a, l) => a + l.qty, 0);
    const total = ls.reduce((a, l) => a + (l.sub || 0), 0);
    const hasAsk = ls.some(l => l.sub == null);
    const totalText = !ls.length ? '-' : ls.every(l => l.sub == null) ? 'To be quoted' : yen(total) + (hasAsk ? ' + ASK' : '');

    // 下のバー
    const bar = $('#nq-bar');
    bar.hidden = !ls.length;
    $('#nq-bar-count').textContent = `${n} ${n === 1 ? 'item' : 'items'}`;
    $('#nq-bar-total').textContent = totalText;
    $('#nq-head-count').textContent = n;

    // 明細
    $('#nq-lines').innerHTML = ls.length ? ls.map(l => `
      <div class="nq-line">
        <div class="nq-line-name"><b>${esc(l.g.item)}</b><small>${esc(l.v.type)} · ${esc(l.v.condition)}</small>
          <small>${l.sub != null ? yen(l.v.price) + ' each' : 'Price on request'}${isNum(l.v.stock) ? ' · stock ' + l.v.stock : ''}</small></div>
        <span class="nq-step" role="group" aria-label="Quantity">
          <button type="button" data-nq-dec="${esc(l.k)}" aria-label="One less">−</button><b>${l.qty}</b><button type="button" data-nq-inc="${esc(l.k)}" aria-label="One more"${l.qty >= maxOf(l.v) ? ' disabled' : ''}>+</button>
        </span>
        <div class="nq-line-sub">${l.sub != null ? yen(l.sub) : 'ASK'}</div>
        <button type="button" class="nq-remove" data-nq-remove="${esc(l.k)}" aria-label="Remove">×</button>
      </div>`).join('') : '<p class="nq-empty">Your quote is empty. Tap “+ Add to quote” on the price list.</p>';
    $('#nq-total').textContent = totalText;
    $('#nq-preview').textContent = ls.length ? text() : '';
    $('#nq-sent-text').textContent = ls.length ? text() : '';
    $('#nq-panel').dataset.step = step;
  }

  function text() {
    const ls = lines();
    const f = new FormData($('#nq-form'));
    const out = ['Hi Nexus Trading! I would like a quote.', ''];
    ls.forEach((l, i) => {
      out.push(`${i + 1}. ${l.g.item} / ${l.v.type} / ${plain(l.v.condition)} x ${l.qty} – ${l.sub != null ? yen(l.v.price) + ' each' : 'please quote'}`);
    });
    const total = ls.reduce((a, l) => a + (l.sub || 0), 0);
    out.push('');
    out.push('Price list total: ' + (ls.every(l => l.sub == null) ? 'to be quoted' : yen(total) + (ls.some(l => l.sub == null) ? ' + ASK items' : '')));
    out.push('Ship to: ' + (f.get('country') || '-'));
    out.push('Payment: ' + (f.get('payment') || '-'));
    if (f.get('note')) out.push('Note: ' + f.get('note'));
    out.push('', '(Made on the Nexus Trading price list)');
    return out.join('\n');
  }

  function changed() { save(); render(); document.dispatchEvent(new Event('nexus-quote-change')); }
  function flash(msg) { const el = $('#nq-flash'); el.textContent = msg; el.hidden = false; clearTimeout(flash.t); flash.t = setTimeout(() => { el.hidden = true; }, 2600); }
  function open(show) { $('#nq-panel').classList.toggle('is-open', show); document.body.classList.toggle('nq-lock', show); if (show) { step = 'review'; render(); } }

  async function send(openDm) {
    const form = $('#nq-form');
    if (!lines().length) { flash('Add at least one item first.'); return; }
    if (!form.reportValidity()) return;
    const t = text();
    try { await navigator.clipboard.writeText(t); } catch (e) { /* 失敗しても下の文面を選んでコピーできる */ }
    step = 'sent'; render();
    if (openDm) { const w = window.open(DM_URL, '_blank'); if (w) w.opener = null; }
  }

  function init() {
    document.body.insertAdjacentHTML('beforeend', `
      <div class="nq-bar" id="nq-bar" hidden>
        <div class="nq-bar-info"><span id="nq-bar-count">0 items</span><b id="nq-bar-total">-</b></div>
        <button type="button" class="nq-bar-go" data-nq-open>Review &amp; send <span aria-hidden="true">→</span></button>
      </div>
      <div class="nq-shade" data-nq-close></div>
      <aside class="nq-panel" id="nq-panel" aria-label="Your quote" data-step="review">
        <div class="nq-panel-head">
          <ol class="nq-steps" aria-label="Steps">
            <li class="is-done">1 Add</li><li class="nq-s2">2 Check</li><li class="nq-s3">3 Send on Instagram</li>
          </ol>
          <button type="button" class="nq-close" data-nq-close aria-label="Close">×</button>
        </div>
        <div class="nq-panel-body nq-review">
          <h2>Your quote <span class="nq-pill" id="nq-head-count">0</span></h2>
          <div id="nq-lines"></div>
          <div class="nq-total"><span>Price list total</span><b id="nq-total">-</b></div>
          <p class="nq-hint">Shipping is not included. We reply with the final price, including shipping to your country, before you pay.</p>
          <form id="nq-form" class="nq-form" novalidate>
            <div class="pl-field"><label for="nq-country">Ship to (country) *</label><input id="nq-country" name="country" placeholder="e.g. United States" required autocomplete="country-name"></div>
            <div class="pl-field"><label for="nq-pay">Payment *</label><select id="nq-pay" name="payment" required><option value="">Choose…</option><option>PayPal</option><option>Wise</option><option>Bank transfer</option></select></div>
            <div class="pl-field nq-wide"><label for="nq-note">Note (optional)</label><input id="nq-note" name="note" placeholder="e.g. Can you ship together with my last order?"></div>
          </form>
          <details class="nq-preview-wrap"><summary>See the message we will receive</summary><pre id="nq-preview"></pre></details>
          <div class="nq-actions">
            <button type="button" class="primary-button primary-button--inline primary-button--instagram nq-send" data-nq-send>Copy &amp; open Instagram DM</button>
            <p class="nq-privacy">Instagram does not let us fill in the message for you, so we copy it. Nothing is sent or saved by this page. <a href="../privacy.html">Privacy</a></p>
          </div>
        </div>
        <div class="nq-panel-body nq-sent">
          <div class="nq-ok">✓</div>
          <h2>Copied! Now paste it in Instagram</h2>
          <ol class="nq-howto">
            <li><b>Instagram opens</b> a chat with <span class="nq-handle">@${IG_USER}</span>.</li>
            <li><b>Long-press</b> the message box and tap <b>Paste</b>.</li>
            <li><b>Tap Send.</b> We reply with the final price and shipping.</li>
          </ol>
          <a class="primary-button primary-button--inline primary-button--instagram nq-send" href="${DM_URL}" target="_blank" rel="noopener noreferrer">Open Instagram DM again <span aria-hidden="true">→</span></a>
          <button type="button" class="ghost-button nq-copy" data-nq-copy>Copy the message again</button>
          <pre class="nq-sent-text" id="nq-sent-text"></pre>
          <button type="button" class="nq-back" data-nq-back>← Back to my quote</button>
        </div>
      </aside>
      <div class="nq-flash" id="nq-flash" hidden></div>`);

    document.addEventListener('click', e => {
      const t = e.target.closest('[data-nq-add],[data-nq-inc],[data-nq-dec],[data-nq-remove],[data-nq-open],[data-nq-close],[data-nq-send],[data-nq-copy],[data-nq-back]');
      if (!t) return;
      const d = t.dataset;
      if (d.nqAdd) { cart[d.nqAdd] = 1; changed(); flash('Added to your quote'); }
      else if (d.nqInc) { const f = find(d.nqInc); if (f) cart[d.nqInc] = Math.min((cart[d.nqInc] || 0) + 1, maxOf(f.v)); changed(); }
      else if (d.nqDec) { cart[d.nqDec] = (cart[d.nqDec] || 1) - 1; if (cart[d.nqDec] < 1) delete cart[d.nqDec]; changed(); }
      else if (d.nqRemove) { delete cart[d.nqRemove]; changed(); }
      else if ('nqOpen' in d) open(true);
      else if ('nqClose' in d) open(false);
      else if ('nqSend' in d && t.tagName === 'BUTTON') send(true);
      else if ('nqCopy' in d) { navigator.clipboard.writeText(text()).then(() => flash('Copied'), () => flash('Select the text below and copy it')); }
      else if ('nqBack' in d) { step = 'review'; render(); }
    });
    $('#nq-form').addEventListener('input', render);
    render();
  }

  window.NexusQuote = { button, open, _init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
