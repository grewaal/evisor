/* Evisor landing v3 — behaviour. No dependencies. Everything reads from
   window.EVISOR_CONFIG (assets/launch/config.js); the HTML already carries the
   same defaults, so the page is complete without this file. The ad-angle
   and coverage personalisation run inline in index.html before first paint;
   this file only reads the result (html[data-angle], [data-cov-note][data-area]). */
(function () {
  'use strict';

  window.__evLanding = true;
  window.__evLandingReady = false;
  var C = window.EVISOR_CONFIG || {};
  var LINKS = C.links || {};
  var doc = document;
  var root = doc.documentElement;
  var params = new URLSearchParams(location.search);
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function money(n) { return (C.currency && C.currency.symbol || '$') + Number(n).toLocaleString('en-US'); }
  function once(fn) { var done = false; return function () { if (!done) { done = true; fn.apply(this, arguments); } }; }
  function store(key, val) { try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) { return null; } }

  /* ------------------------------------------------------------------
     Chapter order: an ad angle (or a visitor where Find Clients isn't live)
     leads with its own chapter right under the hero. The inline script in
     index.html sets html[data-focus]; the DOM moves, so tab order matches.
     ------------------------------------------------------------------ */
  var focus = root.getAttribute('data-focus') || 'find';
  (function reorder() {
    var orders = { quote: ['quote', 'sign', 'asking', 'find'], sign: ['sign', 'quote', 'asking', 'find'], after: ['after', 'sign', 'quote', 'asking', 'find'] };
    var list = orders[focus], hero = $('main > .hero');
    if (!list || !hero) return;
    var ref = hero;
    list.forEach(function (id) { var el = doc.getElementById(id); if (el) { ref.after(el); ref = el; } });
  })();

  /* ------------------------------------------------------------------
     In-page links. Sections far below the fold skip layout until needed
     (content-visibility), so lay everything out before jumping to a target.
     ------------------------------------------------------------------ */
  var fitCanvases = function () {};
  function fullLayout() { root.classList.add('cv-off'); fitCanvases(); }
  function goTo(id, smooth) {
    var t = id && doc.getElementById(id);
    if (!t) return false;
    fullLayout();
    t.scrollIntoView({ behavior: smooth && !reduceMotion ? 'smooth' : 'auto', block: 'start' });
    return true;
  }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    var id = a.getAttribute('href').slice(1);
    if (goTo(id, true)) { e.preventDefault(); if (history.pushState) history.pushState(null, '', '#' + id); }
  });
  if (location.hash.length > 1) {
    var initialId = location.hash.slice(1); try { initialId = decodeURIComponent(initialId); } catch (e) {}
    // after the canvases have been fitted (set up further down this file)
    setTimeout(function () { goTo(initialId, false); }, 0);
  }
  window.addEventListener('popstate', function () { if (location.hash.length > 1) goTo(location.hash.slice(1), false); });

  /* ------------------------------------------------------------------
     Landing context: the ad angle and area the inline script applied
     ------------------------------------------------------------------ */
  var angle = root.getAttribute('data-angle') || null;
  var covNote = $('[data-cov-note]');
  var area = (covNote && covNote.getAttribute('data-area')) || null;

  /* ------------------------------------------------------------------
     Analytics: GA4 only, only after consent (behaviour kept from v1, F-14)
     ------------------------------------------------------------------ */
  var GA_ID = (C.analytics && C.analytics.gaId) || 'G-B4347EDBV9';
  var CONSENT_KEY = (C.analytics && C.analytics.consentKey) || 'evisor_analytics_consent';
  var gaLoaded = false;

  function loadGA() {
    if (gaLoaded) return;
    gaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    var s = doc.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    doc.head.appendChild(s);
    if (angle || area) track('landing_context', { angle: angle || 'default', area: area || '' });
  }
  function clearGACookies() {
    var names = ['_ga', '_ga_' + GA_ID.replace(/^G-/, ''), '_gid', '_gat', '_gat_gtag_' + GA_ID.replace(/-/g, '_')];
    var host = location.hostname;
    ['', ';domain=' + host, ';domain=.' + host, ';domain=.evisor.app'].forEach(function (d) {
      names.forEach(function (n) { doc.cookie = n + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/' + d; });
    });
  }
  /** Sends an event only when the visitor has accepted analytics. */
  function track(name, data) {
    if (!gaLoaded || typeof window.gtag !== 'function') return;
    var payload = Object.assign({ landing_edition: 'launch_candidate' }, data || {});
    if (angle) payload.angle = angle;
    window.gtag('event', name, payload);
  }

  var banner = null, lastFocus = null;
  function buildBanner() {
    if (banner) return banner;
    banner = doc.getElementById('cookie-consent');
    if (!banner) {
      banner = doc.createElement('div');
      banner.id = 'cookie-consent';
      banner.setAttribute('role', 'dialog');
      banner.setAttribute('aria-modal', 'false');
      banner.setAttribute('aria-labelledby', 'cc-title');
      banner.setAttribute('aria-describedby', 'cc-desc');
      banner.hidden = true;
      banner.innerHTML =
        '<p><strong id="cc-title">Analytics cookies</strong><span id="cc-desc">We use Google Analytics to understand how visitors use this site. It only loads if you accept. Necessary cookies for the site to work are always on. See our <a href="' + (LINKS.cookies || 'https://my.evisor.app/cookie-policy') + '" target="_blank" rel="noopener noreferrer">Cookie Policy</a>.</span></p>' +
        '<div class="cc-actions"><button type="button" class="cc-reject" data-choice="denied">Reject analytics</button><button type="button" class="cc-accept" data-choice="granted">Accept analytics</button></div>';
      doc.body.appendChild(banner);
    }
    banner.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-choice]');
      if (b) choose(b.getAttribute('data-choice'));
    });
    return banner;
  }
  function showBanner(focusIt) {
    buildBanner();
    lastFocus = doc.activeElement;
    banner.hidden = false;
    root.classList.add('cc-open');
    if (focusIt) { var b = banner.querySelector('button'); if (b) b.focus(); }
  }
  function hideBanner() {
    if (!banner) return;
    banner.hidden = true;
    root.classList.remove('cc-open');
    if (lastFocus && lastFocus.focus && lastFocus !== doc.body) { try { lastFocus.focus(); } catch (e) {} }
  }
  function choose(v) {
    store(CONSENT_KEY, v);
    if (v === 'granted') loadGA(); else clearGACookies();
    hideBanner();
  }
  window.EvisorConsent = { get: function () { return store(CONSENT_KEY); }, openSettings: function () { showBanner(true); } };
  (function () {
    var stored = store(CONSENT_KEY);
    buildBanner();
    if (stored === 'granted') loadGA();
    else { clearGACookies(); if (stored !== 'denied') showBanner(false); }
  })();
  $$('[data-cookie-settings]').forEach(function (b) { b.addEventListener('click', function () { showBanner(true); }); });

  /* ------------------------------------------------------------------
     Links: signup URLs carry plan, billing and any utm_* from this visit
     ------------------------------------------------------------------ */
  var REGISTER = LINKS.register || 'https://my.evisor.app/register';
  var billing = (C.defaultBilling === 'monthly') ? 'monthly' : 'annual';
  var utm = [];
  params.forEach(function (v, k) { if (/^utm_/i.test(k) && v) utm.push([k, v]); });

  function registerUrl(plan) { var u=new URL(REGISTER,location.href); if(plan&&plan!=='free'){u.searchParams.set('plan',plan);u.searchParams.set('billing',billing)} utm.forEach(function(pair){u.searchParams.set(pair[0],pair[1])}); return u.href; }
  function syncCtaLinks() { $$('a[data-signup]').forEach(function(a){a.href=registerUrl(null)}); $$('a[data-plan]').forEach(function(a){a.href=registerUrl(a.getAttribute('data-plan'))}); }
  $$('a[data-link]').forEach(function (a) { var k = a.getAttribute('data-link'); if (LINKS[k]) a.href = LINKS[k]; });

  doc.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-cta]');
    if (!a) return;
    track('cta_click', { cta_id: a.getAttribute('data-cta'), plan: a.getAttribute('data-plan') || '', billing: a.getAttribute('data-plan') ? billing : '', link_url: a.href });
  });

  /* ------------------------------------------------------------------
     Config-driven copy (coverage, prices, build, promise, proof)
     ------------------------------------------------------------------ */
  var coverage = (C.coverage && C.coverage.live) || [];
  function listNames(items) {
    var n = items.map(function (x) { return x.name; });
    if (n.length < 2) return n.join('');
    return n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
  }
  if (coverage.length) $$('[data-coverage-list]').forEach(function (el) { el.textContent = listNames(coverage); });

  var plans = C.plans || [];
  function plan(key) { for (var i = 0; i < plans.length; i++) if (plans[i].key === key) return plans[i]; return null; }
  var paid = plans.filter(function (p) { return p.price && p.price.monthly > 0; });
  var fromPrice = paid.length ? Math.min.apply(null, paid.map(function (p) { return p.price.annualMonthly; })) : null;
  if (fromPrice !== null) $$('[data-from-price]').forEach(function (el) { el.textContent = money(fromPrice); });
  var maxSave = 0;
  paid.forEach(function (p) { var s = 1 - p.price.annualTotal / (p.price.monthly * 12); if (s > maxSave) maxSave = s; });
  $$('[data-save-label]').forEach(function (el) { el.textContent = maxSave ? 'Save up to ' + Math.round(maxSave * 100) + '%' : (C.annualSavingLabel || ''); });

  var pb = C.practiceBuild;
  var buildEl = $('[data-build]');
  if (buildEl) {
    if (pb && pb.enabled === false) buildEl.hidden = true;
    else if (pb) {
      var inc = plan(pb.includesPlan);
      var priceEl = $('[data-build-price]', buildEl);
      if (priceEl) priceEl.textContent = money(pb.price);
      var incEl = $('[data-build-includes]', buildEl);
      if (incEl && inc) incEl.textContent = 'Includes ' + pb.includesMonths + ' months of ' + inc.name + ' (' + money(Math.round(inc.price.annualTotal * pb.includesMonths / 12)) + ' of it). Nothing to pay on top.';
      var capEl = $('[data-build-capacity]', buildEl);
      if (capEl && pb.capacityNote) capEl.textContent = pb.capacityNote;
    }
  }
  if (C.promise && C.promise.enabled === false) $$('[data-promise]').forEach(function (el) { el.hidden = true; });

  (function proof() {
    var P = C.proof || {};
    var f = P.founder || {};
    if (f.name) { var n = $('[data-founder-name]'); if (n) n.textContent = f.name; }
    if (f.role) { var r = $('[data-founder-role]'); if (r) r.textContent = f.role; }
    if (f.photo) { var av = $('[data-founder-avatar]'); if (av) av.innerHTML = '<img src="' + f.photo + '" alt="" width="46" height="46" loading="lazy">'; }

    var real = P.testimonials || [];
    var previewHost = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    var placeholder = !real.length && (C.PROOF_PLACEHOLDER === true || (previewHost && params.get('proof') === 'placeholder'));
    var list = real.length ? real : (placeholder ? (P.placeholderTestimonials || []) : []);
    var box = $('[data-proof]');
    if (!box || !list.length) return;
    var grid = $('[data-proof-grid]', box);
    grid.innerHTML = list.map(function (t) {
      var esc = function (s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      return '<figure class="tcard' + (placeholder ? ' is-placeholder' : '') + '"><blockquote>“' + esc(t.quote) + '”</blockquote>' +
        '<figcaption class="tc-person"><span class="tc-avatar">' + (t.photo ? '<img src="' + esc(t.photo) + '" alt="" width="42" height="42" loading="lazy">' : '') + '</span>' +
        '<span><span class="tc-name">' + esc(t.name) + '</span><br><span class="tc-meta">' + esc(t.practice) + ' · ' + esc(t.location) + '</span></span></figcaption></figure>';
    }).join('');
    var flag = $('[data-proof-flag]', box);
    if (flag) flag.hidden = !placeholder;
    box.hidden = false;
  })();

  /* ------------------------------------------------------------------
     Pricing: render plans, billing toggle, finder, one-client maths
     ------------------------------------------------------------------ */
  var plansEl = $('[data-plans]');
  var CHECK = '<svg aria-hidden="true"><use href="#i-check"/></svg>';
  var CROSS = '<svg aria-hidden="true"><use href="#i-x"/></svg>';
  function renderPlans() {
    if (!plansEl || !plans.length) return;
    plansEl.innerHTML = paid.map(function (p) {
      var isFree = !p.price || p.price.monthly === 0;
      var btnClass = 'btn btn-secondary btn-plain';
      return '<article class="plan' + (p.recommended ? ' is-rec' : '') + '" id="plan-' + p.key + '" data-plan-card="' + p.key + '">' +
        '<p class="plan-audience">' + (p.audience || '') + '</p>' +
        '<h3 class="plan-name">' + p.name + '</h3>' +
        '<p class="plan-tag">' + p.tagline + '</p>' +
        '<div class="plan-price"><span class="plan-amt" data-amt>' + money(isFree ? 0 : p.price.annualMonthly) + '</span><span class="plan-per">' + (isFree ? '' : '/mo') + '</span></div>' +
        '<p class="plan-billed" data-billed>' + (isFree ? (p.priceNote || '') : '') + '</p>' +
        '<a class="' + btnClass + '" href="' + REGISTER + '" data-cta="plan_' + p.key + '"' + (p.ctaPlanParam ? ' data-plan="' + p.ctaPlanParam + '"' : '') + '>' + p.cta + '</a>' +
        '<ul class="plan-feat">' + p.features.map(function (f) { return '<li' + (f.off ? ' class="is-off"' : '') + '>' + (f.off ? CROSS : CHECK) + '<span>' + f.text + '</span></li>'; }).join('') + '</ul>' +
        (p.footnote ? '<p class="plan-foot">' + p.footnote + '</p>' : '') +
        '</article>';
    }).join('');
    applyBilling(false);
  }
  function applyBilling(animate) {
    if (!plansEl) return;
    plans.forEach(function (p) {
      var card = $('[data-plan-card="' + p.key + '"]', plansEl);
      if (!card || !p.price || p.price.monthly === 0) return;
      var amt = $('[data-amt]', card), billed = $('[data-billed]', card);
      var save = p.price.monthly * 12 - p.price.annualTotal;
      amt.textContent = money(billing === 'annual' ? p.price.annualMonthly : p.price.monthly);
      billed.textContent = billing === 'annual'
        ? money(p.price.annualMonthly) + '/mo · ' + money(p.price.annualTotal) + ' billed yearly · save ' + money(save)
        : 'Billed monthly · ' + money(p.price.annualMonthly) + '/mo billed ' + money(p.price.annualTotal) + ' yearly';
      if (animate && !reduceMotion) { amt.classList.remove('is-swap'); void amt.offsetWidth; amt.classList.add('is-swap'); }
    });
    syncCtaLinks();
  }
  renderPlans();
  syncCtaLinks();

  var toggle = $('[data-billing]');
  function placeThumb() {
    if (!toggle) return;
    var on = $('[aria-checked="true"]', toggle);
    if (!on) return;
    toggle.style.setProperty('--tw', on.offsetWidth + 'px');
    toggle.style.setProperty('--tx', on.offsetLeft + 'px');
  }
  if (toggle) {
    var opts = $$('[data-billing-opt]', toggle);
    var setBilling = function (val, focus, initial) {
      billing = val;
      opts.forEach(function (b) {
        var on = b.getAttribute('data-billing-opt') === val;
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      requestAnimationFrame(placeThumb);
      if (!initial) applyBilling(true);
    };
    opts.forEach(function (b) {
      b.addEventListener('click', function () { var v = b.getAttribute('data-billing-opt'); if (v !== billing) { setBilling(v); track('billing_toggle', { billing: v }); } });
      b.addEventListener('keydown', function (e) {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) === -1) return;
        e.preventDefault();
        var next = billing === 'annual' ? 'monthly' : 'annual';
        setBilling(next, true); track('billing_toggle', { billing: next });
      });
    });
    setBilling(billing, false, true);
    window.addEventListener('resize', function () { requestAnimationFrame(placeThumb); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(placeThumb);
  }

  (function planGuide(){
    var guide=$('[data-finder]'),result=$('[data-finder-result]'),clear=$('[data-finder-clear]'),buttons=$$('[data-finder-pick]'),choice=null,market=$('[data-coverage-select]'),code=market?market.value:'';
    if(!guide||!result)return;
    var reasons={free:'Free lets you calculate fees and prepare agreements with up to three active records of each type. Upgrade only if you need more.',starter:'Starter adds your branding, payment links, more capacity and business details in the three published states.',practice:'Practice adds renewal and follow-up workflows, proposal-to-letter and room for up to 40 active clients.',firm:'Firm includes three team members, shared client records, roles and approvals.'};
    function paint(key,origin){choice=key;var p=key?plan(key):null;buttons.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.finderPick===key))});$$('[data-plan-card]').forEach(function(card){var match=card.dataset.planCard===key;card.classList.toggle('is-picked',match);var a=$('[data-cta]',card);if(a&&card.dataset.planCard!=='free'){a.classList.toggle('btn-primary',match);a.classList.toggle('btn-secondary',!match)}var label=$('.suggested-label',card);if(match&&!label){label=doc.createElement('span');label.className='suggested-label';label.textContent='Suggested for your goal';card.prepend(label)}else if(!match&&label)label.remove()});if(clear)clear.hidden=!p;result.textContent=p?'Suggested starting point: '+p.name+'. '+reasons[key]+(key==='starter'&&code&&!coverage.some(function(v){return v.code===code})?' Discovery is not confirmed in your selected state; choose Starter only if the other paid features fit.':''):'Choose a goal to see a suggestion. All plans remain available below.';if(origin)track('plan_finder',{answer:key||'clear',origin:origin})}
    buttons.forEach(function(b){b.addEventListener('click',function(){paint(b.dataset.finderPick,'plan_guide')})});if(clear)clear.addEventListener('click',function(){paint(null,'plan_guide')});
    doc.addEventListener('evisor:persona',function(e){var i=e.detail.index;paint(i===0?'free':i===1?(code&&coverage.some(function(v){return v.code===code})?'starter':'free'):i===2?'practice':'firm','persona')});
    doc.addEventListener('evisor:market',function(e){code=e.detail.code; if(choice)paint(choice,null)});
  })();
  
  (function roi() {
    var input = $('[data-roi-input]');
    if (!input) return;
    var practice = plan('practice');
    var feeOut = $('[data-roi-fee]'), out = $('[data-roi-out]');
    var report = once(function (band) { track('roi_calculator', { fee_band: band }); });
    var update = function (fromUser) {
      var fee = Number(input.value);
      var min = Number(input.min), max = Number(input.max);
      input.style.setProperty('--pct', ((fee - min) / (max - min) * 100) + '%');
      feeOut.textContent = money(fee);
      if (practice) {
        var yearly = fee * 12, contribution = yearly * .60, cost = practice.price.annualTotal;
        var bc = $('[data-roi-bar-client]'), bk = $('[data-roi-bar-cost]');
        if (bc && bk) {
          var top = Math.max(contribution, cost);
          bc.style.setProperty('--w', (contribution / top * 100).toFixed(1) + '%');
          bk.style.setProperty('--w', (cost / top * 100).toFixed(1) + '%');
          $('[data-roi-v-client]').textContent = money(contribution);
          $('[data-roi-v-cost]').textContent = money(cost);
        }
        var times = yearly / cost;
        out.innerHTML = money(fee) + '/mo is <b class="tnum">' + money(yearly) + '</b> in annual revenue. At a 60% contribution margin, that is <b class="tnum">' + money(contribution) + '</b> before the subscription, or <b class="tnum">' + (contribution/cost).toFixed(1) + '×</b> the ' + money(cost) + ' annual ' + practice.name + ' plan fee (' + times.toFixed(1) + '× on revenue). <span class="roi-x">Illustrative, assumes one additional client for 12 months; before taxes. Not a forecast.</span>';
      }
      if (fromUser) report(fee < 300 ? 'under_300' : fee < 600 ? '300_599' : fee < 1000 ? '600_999' : '1000_plus');
    };
    input.addEventListener('input', function () { update(true); });
    update(false);
  })();

  /* ------------------------------------------------------------------
     Mock canvases: fixed-size designs zoomed to fit their frame
     ------------------------------------------------------------------ */
  (function zoomCanvases() {
    var canvases = $$('[data-mk-canvas]');
    if (!canvases.length) return;
    var apply = function (cv, avail) {
      var w = Number(getComputedStyle(cv).getPropertyValue('--mk-w')) || 600;
      if (avail) { var z = Math.min(avail / w, 1.3).toFixed(4); if (cv.style.getPropertyValue('--mk-z') !== z) cv.style.setProperty('--mk-z', z); }
    };
    // synchronous fit, used before in-page jumps so heights are final before scrolling
    fitCanvases = function () { canvases.forEach(function (cv) { apply(cv, cv.parentElement.clientWidth); }); };
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function (entries) {
        entries.forEach(function (en) { var cv = en.target.querySelector('[data-mk-canvas]'); if (!cv) return; var width = en.contentRect.width; if (cv.__evObservedWidth === width) return; cv.__evObservedWidth = width; requestAnimationFrame(function () { apply(cv, cv.parentElement.clientWidth); }); });
      });
      canvases.forEach(function (cv) { ro.observe(cv.parentElement); });
      ['(max-width: 759px)', '(max-width: 1023px)'].forEach(function (q) { window.matchMedia(q).addEventListener('change', function () { canvases.forEach(function (cv) { apply(cv, cv.parentElement.clientWidth); }); }); });
    } else {
      var all = function () { canvases.forEach(function (cv) { apply(cv, cv.parentElement.clientWidth); }); };
      all(); window.addEventListener('resize', all);
    }
  })();

  /* ------------------------------------------------------------------
     Note 1: the Find Clients workbench, clickable
     ------------------------------------------------------------------ */
  (function heroMock() {
    var app = $('[data-hero-mock]');
    if (!app) return;
    var rows = [
      { masked: 'Ce ••••••••', name: 'Cedar Ridge Auto Care', lane: 'In your area · contactable', place: 'Lakewood · 80226',
        why: 'Matches your selected area and has a published contact route. No industry or size preference was applied — add one in Filters to narrow this list.',
        bullets: ['Within your selected geography', 'An approved contact route is published'],
        routes: 'email, phone, website', contact: [['i-mail', 'info@cedarridge.example'], ['i-phone', '+1 303 555 0142'], ['i-globe', 'cedarridge.example']] },
      { masked: 'Ha ••••••••', name: 'Harbor Lane Dental Studio', lane: 'Strong fit · contactable', place: 'Beaverton · 97005',
        why: 'Every evaluable criterion matches and an approved contact route is published; no timing evidence is required.',
        bullets: ['Within your selected geography', 'Matches an industry you prefer', 'An approved contact route is published'],
        routes: 'phone, website', contact: [['i-phone', '+1 503 555 0118'], ['i-globe', 'harborlane.example']] },
      { masked: 'Bl ••••••••', name: 'Bluestone Hair Collective', lane: 'Potential fit · important unknowns', place: 'Brooklyn · 11215',
        why: 'At least one important criterion is unknown (maturity). No established criterion mismatches, so the business is a potential match that needs confirmation.',
        bullets: ['Within your selected geography', 'An approved contact route is published'],
        routes: 'email, phone', contact: [['i-mail', 'hello@bluestone.example'], ['i-phone', '+1 718 555 0190']] },
      { masked: 'Pi ••••••••', name: 'Pinecrest Landscaping Co.', lane: 'Strong fit · research required', place: 'Fort Collins · 80521',
        why: 'Every evaluable criterion matches, but no approved contact route is published in the selected scope, so research is required.',
        bullets: ['Within your selected geography', 'Matches an industry you prefer'],
        routes: '', contact: [] }
    ];
    var revealed = {};
    var current = 0;
    var unlocks = 8;
    var els = {
      name: $('[data-d-name]', app), meta: $('[data-d-meta]', app), why: $('[data-d-why]', app), bullets: $('[data-d-bullets]', app),
      reachH: $('[data-d-reach-h]', app), reach: $('[data-d-reach]', app), action: $('[data-d-action]', app), note: $('[data-d-note]', app),
      reveal: $('[data-d-reveal]', app), detail: $('[data-mk-detail]', app), toast: $('[data-mk-toast]', app), unlocks: $('[data-mk-unlocks]', app)
    };
    var toastTimer = null;
    function icon(id) { return '<svg><use href="#' + id + '"/></svg>'; }
    function paint(i, animate) {
      var r = rows[i], isRev = revealed[i];
      els.name.textContent = isRev === 'ok' ? r.name : r.masked;
      els.meta.textContent = r.lane + ' · ' + r.place + ' · Lead Foundry';
      els.why.textContent = r.why;
      els.bullets.innerHTML = r.bullets.map(function (b) { return '<li>' + b + '</li>'; }).join('');
      els.action.classList.remove('is-done', 'is-returned');
      els.reveal.hidden = false;
      if (isRev === 'ok') {
        els.action.classList.add('is-done');
        els.note.textContent = 'Revealed — contact details are shown below.';
        els.reveal.hidden = true;
        els.reachH.textContent = 'Contact details';
        els.reach.innerHTML = r.contact.length
          ? r.contact.map(function (c) { return '<p class="mk-kv">' + icon(c[0]) + c[1] + '</p>'; }).join('')
          : '<p>No contact route was delivered for this business.</p>';
      } else {
        els.note.textContent = 'Uses one business profile. Verify the contact route before outreach.';
        els.reachH.textContent = 'How to reach them';
        els.reach.innerHTML = r.routes
          ? '<p>Reported routes: ' + r.routes + '. The values are shown after opening the profile.</p>'
          : '<p>No contact route reported.</p>';
      }
      $$('.mk-row', app).forEach(function (row) {
        var k = Number(row.getAttribute('data-row'));
        var on = k === i;
        row.classList.toggle('is-sel', on);
        $('em', row).textContent = on ? 'Selected' : 'Review';
        $('.mk-name', row).textContent = revealed[k] === 'ok' ? rows[k].name : rows[k].masked;
      });
      if (animate && !reduceMotion) { els.detail.classList.remove('is-swap'); void els.detail.offsetWidth; els.detail.classList.add('is-swap'); }
    }
    function toast(msg) {
      $('span', els.toast).textContent = msg;
      els.toast.classList.add('is-on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { els.toast.classList.remove('is-on'); }, 2600);
    }
    function resolveName(i, done) {
      if (reduceMotion) { done(); return; }
      els.name.classList.add('is-resolving');
      setTimeout(function () { els.name.classList.remove('is-resolving'); done(); }, 220);
    }
    function doReveal(i, auto) {
      if (revealed[i]) return;
      var r = rows[i];
      els.reveal.classList.add('is-press');
      setTimeout(function () { els.reveal.classList.remove('is-press'); }, 160);
      revealed[i] = 'ok';
      unlocks -= 1;
      els.unlocks.textContent = unlocks;
      els.unlocks.classList.remove('is-tick'); void els.unlocks.offsetWidth; els.unlocks.classList.add('is-tick');
      resolveName(i, function () { paint(i, false); toast('Opened — contact details below.'); });
      if (!auto) track('demo_interaction', { demo: 'find', action: 'reveal' });
    }
    var userTouched = false;
    app.addEventListener('click', function (e) {
      var row = e.target.closest('.mk-row');
      if (row) { userTouched = true; current = Number(row.getAttribute('data-row')); paint(current, true); track('demo_interaction', { demo: 'find', action: 'select' }); return; }
      if (e.target.closest('[data-d-reveal]')) { userTouched = true; doReveal(current, false); }
    });
    paint(current, false);
    if (!reduceMotion && hasIO) {
      var wio = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        wio.disconnect();
        setTimeout(function () { if (!userTouched) doReveal(current, true); }, 1800);
      }, { threshold: 0.45 });
      wio.observe(app);
    }
  })();

  /* ------------------------------------------------------------------
     Coverage checker
     ------------------------------------------------------------------ */
  (function coverageChecker() {
    var form = $('[data-coverage-form]'), select = $('[data-coverage-select]'), out = $('[data-coverage-result]');
    if (!form || !select || !out) return;
    var states = [['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'], ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'], ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming']];
    var usGroup = doc.createElement('optgroup'); usGroup.label = 'United States';
    states.forEach(function (s) { var o = doc.createElement('option'); o.value = 'US-' + s[0]; o.textContent = s[1]; usGroup.appendChild(o); });
    select.appendChild(usGroup);
    var liveCodes = coverage.map(function (c) { return c.code; });
    var pre = (params.get('area') || '').toUpperCase() || area;
    if (pre && Array.from(select.options).some(function(o){return o.value === pre;})) select.value = pre;
    function show() {
      var code = select.value;
      if (!code) { out.innerHTML = ''; out.className = 'coverage-result'; doc.dispatchEvent(new CustomEvent('evisor:market',{detail:{code:'',covered:false}})); return; }
      var name = select.options[select.selectedIndex].textContent;
      var live = liveCodes.indexOf(code) !== -1;
      var where = name;
      out.className = 'coverage-result';
      out.innerHTML = '<p class="cov-status">'+ (live?'Find Clients is available: ':'Discovery not yet confirmed: ') + where + '</p><p>'+ (live?'Explore businesses that fit your practice. Preview masked profiles free; contact details require a paid plan.':'Start with fee calculations and agreements today. Request an email update about discovery in your state.') + '</p><a class="btn btn-primary" href="'+(live?registerUrl(null):'#fee-calculator')+'" data-cta="coverage_interest">'+(live?'Start exploring clients':'Try the free fee calculator')+'</a>'; 
      if(!live){
        var capture=doc.createElement('form');capture.className='coverage-capture';capture.dataset.coverageCapture='';capture.innerHTML='<label for="coverage-email">Notify me about my state</label><div class="coverage-email-row"><input id="coverage-email" type="email" name="email" autocomplete="email" placeholder="you@yourpractice.com" required><button type="submit" class="btn btn-secondary">Request updates</button></div><label class="coverage-consent"><input type="checkbox" required name="consent"><span>I agree to receive email about Find Clients coverage in my selected state. <a href="https://my.evisor.app/privacy">Privacy policy</a>.</span></label><p class="coverage-submit-status" role="status"></p>';
        out.appendChild(capture);
        capture.addEventListener('submit',function(e){e.preventDefault();if(!capture.reportValidity())return;var email=capture.elements.email.value.trim(),submit=capture.querySelector('button'),status=capture.querySelector('[role=status]');submit.disabled=true;submit.textContent='Sending…';status.textContent='';fetch(LINKS.contactEndpoint,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({email:email,name:'Coverage update request',message:'State: '+name+' ('+code+'). Explicit email consent for Find Clients coverage updates.',_subject:'[coverage interest] '+name,_template:'table',_captcha:'false'})}).then(function(r){if(!r.ok)throw Error('request');return r.json()}).then(function(v){if(!(v&&(v.success===true||v.success==='true')))throw Error('request');status.textContent='Your request was received. Thank you.';capture.reset();track('coverage_interest_submit',{area:code,status:'ok'});}).catch(function(){status.textContent='Could not send your request. Please try again or email hello@evisor.app.';track('coverage_interest_submit',{area:code,status:'error'});}).finally(function(){submit.disabled=false;submit.textContent='Request updates';});});
      } doc.dispatchEvent(new CustomEvent('evisor:market',{detail:{code:code,covered:live}})); track('coverage_check', { area: code, status: live?'published':'unconfirmed' });
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); show(); });
    select.addEventListener('change', show);
    if (select.value) show();
  })();

  /* ------------------------------------------------------------------
     Hero: the note chain plays once (found, priced, signed). index.html
     arms it before first paint; without this file it shows its end state.
     ------------------------------------------------------------------ */

  /* ------------------------------------------------------------------
     Note 2: what underquoting costs, from the visitor's own numbers
     ------------------------------------------------------------------ */
  (function gapCalc() {
    var box = $('[data-gap]');
    if (!box) return;
    var range = $('[data-gc-clients]', box), out = $('[data-gc-clients-out]', box);
    var total = $('[data-gc-total]', box), txt = $('[data-gc-txt]', box);
    var seg = $$('[data-gc-gap] [role="radio"]', box);
    var gap = 100;
    var report = once(function (n) { track('underquote_calculator', { clients_band: n < 5 ? 'under_5' : n < 15 ? '5_14' : n < 30 ? '15_29' : '30_plus', gap: gap }); });
    function update(fromUser) {
      var n = Number(range.value), min = Number(range.min), max = Number(range.max);
      range.style.setProperty('--pct', ((n - min) / (max - min) * 100) + '%');
      out.textContent = n;
      total.innerHTML = money(n * gap * 12) + '<small> a year</small>';
      txt.innerHTML = 'That’s <b>' + n + (n === 1 ? ' client' : ' clients') + '</b>, each <b>' + money(gap) + ' a month</b> under, for a year. Illustrative revenue difference before costs.';
      if (fromUser) report(n);
    }
    function setGap(btn, focus) {
      gap = Number(btn.getAttribute('data-v'));
      seg.forEach(function (b) { var on = b === btn; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
      update(true);
    }
    range.addEventListener('input', function () { update(true); });
    seg.forEach(function (b, i) {
      b.addEventListener('click', function () { setGap(b); });
      b.addEventListener('keydown', function (e) {
        var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        setGap(seg[(i + d + seg.length) % seg.length], true);
      });
    });
    update(false);
  })();

  /* ------------------------------------------------------------------
     Note 3: sign the example letter yourself
     ------------------------------------------------------------------ */
  (function signDemo() {
    var phone = $('[data-sign-phone]'), pad = $('[data-sign-pad]');
    if (!phone || !pad) return;
    var inner = $('.phone-in', phone), done = $('[data-sign-done]', phone), hint = $('[data-sign-hint]');
    var HINT = hint ? hint.textContent : '';
    var busy = false, timer = null;
    pad.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      inner.classList.add('is-signed');
      pad.setAttribute('aria-disabled', 'true');
      timer = setTimeout(function () {
        done.classList.add('is-on');
        if (hint) hint.innerHTML = 'Signed. That’s all your client has to do. <button type="button" class="sign-replay" data-sign-replay>Sign again</button>';
      }, reduceMotion ? 0 : 2400);
      track('sign_demo', { action: 'sign' });
    });
    doc.addEventListener('click', function (e) {
      if (!e.target.closest('[data-sign-replay]')) return;
      clearTimeout(timer);
      done.classList.remove('is-on');
      inner.classList.remove('is-signed');
      pad.removeAttribute('aria-disabled');
      busy = false;
      if (hint) hint.textContent = HINT;
      pad.focus();
      track('sign_demo', { action: 'replay' });
    });
  })();

  /* ------------------------------------------------------------------
     Section views and scroll depth
     ------------------------------------------------------------------ */
  (function measure() {
    if (!hasIO) return;
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { track('section_view', { section: en.target.getAttribute('data-section') }); sio.unobserve(en.target); } });
    }, { threshold: 0.35 });
    $$('[data-section]').forEach(function (s) { sio.observe(s); });

    var marks = [25, 50, 75, 100], hit = {}, ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var max = root.scrollHeight - innerHeight;
        var pct = max > 0 ? (scrollY / max) * 100 : 100;
        marks.forEach(function (m) { if (!hit[m] && pct >= m - 1) { hit[m] = true; track('scroll_depth', { percent: m }); } });
      });
    }, { passive: true });
  })();

  /* ------------------------------------------------------------------
     Nav: condensed bar after the top, active section, mobile menu
     ------------------------------------------------------------------ */
  (function nav() {
    var navEl = $('[data-nav]');
    if (!navEl) return;
    var pending = false;
    var set = function () { pending = false; navEl.classList.toggle('is-scrolled', window.pageYOffset > 24); };
    requestAnimationFrame(set);
    window.addEventListener('scroll', function () { if (!pending) { pending = true; requestAnimationFrame(set); } }, { passive: true });

    if (hasIO) {
      var darkOn = new Set();
      var dio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) darkOn.add(en.target); else darkOn.delete(en.target); });
        navEl.classList.toggle('is-dark', darkOn.size > 0);
      }, { rootMargin: '0px 0px -' + Math.max(0, innerHeight - 60) + 'px 0px' });
      $$('.lp-ink').forEach(function (s) { if (s.tagName === 'SECTION') dio.observe(s); });
    }

    var links = $$('[data-nav-link]');
    if (hasIO && links.length) {
      var map = {};
      links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
      var aio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var a = map[en.target.id];
          if (!a) return;
          if (en.isIntersecting) { links.forEach(function (l) { l.removeAttribute('aria-current'); }); a.setAttribute('aria-current', 'true'); }
          else if (a.getAttribute('aria-current')) a.removeAttribute('aria-current');
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      Object.keys(map).forEach(function (id) { var s = doc.getElementById(id); if (s) aio.observe(s); });
    }

    var btn = $('[data-menu-toggle]'), menu = $('[data-menu]');
    if (!btn || !menu) return;
    function open(state) {
      btn.setAttribute('aria-expanded', state ? 'true' : 'false');
      if (state) {
        menu.hidden = false;
        requestAnimationFrame(function () { menu.classList.add('is-open'); });
        doc.body.style.overflow = 'hidden';
        var first = $('a', menu); if (first) setTimeout(function () { first.focus(); }, 60);
      } else {
        menu.classList.remove('is-open');
        menu.hidden = true;
        doc.body.style.overflow = '';
      }
    }
    btn.addEventListener('click', function () { open(btn.getAttribute('aria-expanded') !== 'true'); });
    $$('[data-menu-link]', menu).forEach(function (a) { a.addEventListener('click', function () { open(false); }); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { open(false); btn.focus(); } });
    window.matchMedia('(min-width: 900px)').addEventListener('change', function (m) { if (m.matches) open(false); });
  })();

  /* ------------------------------------------------------------------
     Floating CTA dock: after the hero, away from pricing and final CTA
     ------------------------------------------------------------------ */
  (function dock() {
    var el = $('[data-dock]');
    if (!el || !hasIO) return;
    var link = $('a', el);
    // Appears once the visitor is past Note 1 (they have seen the product),
    // and steps aside wherever the page already shows its own CTA.
    var state = { past: false, pricing: false, final: false, contact: false, footer: false };
    var DOCK = { find: 'Find. Price. Sign.', quote: 'Price with confidence.', sign: 'Get it signed on their phone.', after: 'Review fees at renewal.' };
    var txt = $('[data-dock-txt]', el);
    function updateDockMarket(code,covered){if(txt)txt.textContent=code&&!covered?'Price. Sign. Renew.':(DOCK[focus]||'Find. Price. Sign.');} var initialState=$('[data-coverage-select]');var initialCode=initialState?initialState.value:'';updateDockMarket(initialCode,coverage.some(function(c){return c.code===initialCode}));doc.addEventListener('evisor:market',function(e){updateDockMarket(e.detail.code,e.detail.covered);});
    var update = function () {
      var on = state.past && !state.pricing && !state.final && !state.contact && !state.footer;
      el.classList.toggle('is-on', on);
      root.classList.toggle('dock-on', on);
      el.setAttribute('aria-hidden', on ? 'false' : 'true');
      if (link) link.tabIndex = on ? 0 : -1;
    };
    var watch = function (sel, key) {
      var t = $(sel); if (!t) return;
      new IntersectionObserver(function (entries) { entries.forEach(function (en) { state[key] = en.isIntersecting; update(); }); }).observe(t);
    };
    var journeyEl = doc.getElementById(focus) || $('#find');
    if (journeyEl) new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { state.past = !en.isIntersecting && en.boundingClientRect.top < 0; update(); });
    }).observe(journeyEl);
    watch('#pricing', 'pricing'); watch('#start-now', 'final'); watch('#contact', 'contact'); watch('.footer', 'footer');
  })();

  /* ------------------------------------------------------------------
     FAQ, contact form, small pointer touches
     ------------------------------------------------------------------ */
  $$('details[data-faq-id]').forEach(function (d) {
    d.addEventListener('toggle', function () { if (d.open) track('faq_open', { faq_id: d.getAttribute('data-faq-id') }); });
  });

  (function contact() {
    var form = $('[data-contact-form]');
    if (!form) return;
    var status = $('[data-contact-status]', form), btn = $('[data-contact-submit]', form);
    var prefills = {
      build: "I'd like to apply for Practice Build. Where my practice is right now: ",
      firm: "We're a team of [how many?] and would like a Firm plan. What we need: "
    };
    doc.addEventListener('click', function (e) {
      var a = e.target.closest('[data-prefill]');
      if (!a) return;
      var msg = $('#cf-message');
      if (msg && !msg.value.trim()) msg.value = prefills[a.getAttribute('data-prefill')] || '';
      setTimeout(function () { var n = $('#cf-name'); if (n) n.focus({ preventScroll: true }); }, reduceMotion ? 0 : 650);
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fields = { name: $('#cf-name'), email: $('#cf-email'), message: $('#cf-message') };
      var bad = null;
      Object.keys(fields).forEach(function (k) {
        var f = fields[k];
        var ok = f.value.trim() && (k !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()));
        f.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (!ok && !bad) bad = f;
      });
      if (bad) { status.className = 'form-status is-err'; status.textContent = 'Please add your name, a valid email and a message.'; bad.focus(); return; }
      btn.disabled = true; btn.textContent = 'Sending…'; status.className = 'form-status'; status.textContent = '';
      var topic = /practice build/i.test(fields.message.value) ? 'practice_build' : /firm/i.test(fields.message.value) ? 'firm' : 'general';
      fetch(LINKS.contactEndpoint || 'https://formsubmit.co/ajax/hello@evisor.app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: fields.name.value.trim(), email: fields.email.value.trim(), message: fields.message.value.trim(), _subject: '[landingpage] Message from ' + fields.name.value.trim(), _template: 'table', _captcha: 'false' })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (!(j && (j.success === true || j.success === 'true'))) throw new Error('fail');
        status.className = 'form-status is-ok'; status.textContent = 'Sent. We’ll reply by email.';
        form.reset(); track('contact_submit', { topic: topic, status: 'ok' });
      }).catch(function () {
        status.className = 'form-status is-err'; status.textContent = 'That didn’t send. Please email ' + (LINKS.email || 'hello@evisor.app') + '.';
        track('contact_submit', { topic: topic, status: 'error' });
      }).then(function () { btn.disabled = false; btn.textContent = 'Send message'; });
    });
  })();

  (function swatches() {
    var page = $('[data-brand-page]');
    var btns = $$('[data-swatch]');
    if (!page || !btns.length) return;
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        page.style.setProperty('--firm', b.getAttribute('data-swatch'));
      });
    });
  })();

  window.__evLandingReady = true;
})();
