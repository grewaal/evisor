/* Navigation, offer, coverage and consent. All primary links work without JS. */
(function () {
  'use strict';
  const doc = document;
  const $ = (selector, root = doc) => root.querySelector(selector);
  const all = (selector) => [...doc.querySelectorAll(selector)];
  const C = window.EVISOR_CONFIG;
  const LINKS = C.links;
  const params = new URLSearchParams(location.search);
  const coverage = C.coverage.live;
  const area = (params.get('area') || '').toUpperCase();
  const intents = new Map([
    [
      'new',
      [
        'You’re ready for your first bookkeeping client.',
        'You finished the training. Now, who do you approach? Pick a trade you know and see which local businesses fit before you introduce yourself.',
        'find',
        'Explore Find Clients',
      ],
    ],
    [
      'referrals',
      [
        'Room for one more client?',
        'You can make room for a new client this month. You can’t schedule the next referral. Explore nearby businesses in a trade you know and choose who to approach.',
        'find',
        'Explore Find Clients',
      ],
    ],
    [
      'leads',
      [
        'Give your next email a reason.',
        'Already have a list? Look for a reason to write to one owner. Try a sample profile and see a question you could ask about their work.',
        'find',
        'Explore Find Clients',
      ],
    ],
    [
      'pricing',
      [
        'What should you charge for bookkeeping?',
        'Use your own hours and rate to estimate a monthly fee. Try the calculator here without an account, then see how the number looks in a proposal.',
        'fee-calculator',
        'Try the calculator',
      ],
    ],
    [
      'signing',
      [
        'Send a bookkeeping engagement letter.',
        'Put your scope and fee in writing. Your client opens a link and signs on their device. Free includes three proposal and letter sends a month in total.',
        'sign',
        'See a sample letter',
      ],
    ],
    [
      'book',
      [
        'Is your monthly fee keeping up?',
        'Compare the work you do today with the original agreement. Estimate a new fee here and review renewals on Growth or Firm.',
        'after',
        'Try a fee review',
      ],
    ],
    [
      'firm',
      [
        'One client list for your bookkeeping team.',
        'Share templates, review proposals and manage approvals on Firm. Three seats are included.',
        'plan-firm',
        'See Firm pricing',
      ],
    ],
    [
      'elsewhere',
      [
        'Quote the work and get it signed.',
        'Estimate a fee, prepare a proposal and send an engagement letter. Business discovery is for the US.',
        'fee-calculator',
        'Try the calculator',
      ],
    ],
  ]);
  const angle = (params.get('angle') || '').toLowerCase();
  const campaignPage = document.body.dataset.intent || 'home';
  if (intents.has(angle)) {
    const [heading, description, anchor, label] = intents.get(angle);
    $('#hero-title').textContent = heading;
    $('.intro').textContent = description;
    const link = $('.hero .jump');
    link.href = '#' + anchor;
    link.textContent = label;
  }
  // Old bookmarks now land on the interactive profile.
  const menu = $('#menu');
  const nav = $('#mobile-menu');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    if (open) $('a', nav).focus();
  }
  menu.onclick = () => setMenu(!nav.classList.contains('open'));
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  doc.addEventListener('focusin', (e) => {
    if (!nav.contains(e.target) && !menu.contains(e.target)) setMenu(false);
  });
  doc.addEventListener('click', (e) => {
    if (!menu.contains(e.target)) setMenu(false);
  });
  matchMedia('(min-width: 961px)').addEventListener('change', () => setMenu(false));
  function openParents(target) {
    for (let panel = target?.closest('details'); panel; panel = panel.parentElement?.closest('details')) {
      panel.open = true;
    }
  }
  function showAnchor(focus) {
    const key = location.hash.slice(1);
    const target = doc.getElementById(
      ['demo', 'demos', 'clips', 'watch-title'].includes(key) ? 'watch' : key,
    );
    // A delayed hashchange must not take focus back from a field the visitor just reached.
    if (!target || (target !== doc.activeElement && target.contains(doc.activeElement))) return;
    openParents(target);
    target.scrollIntoView({ block: 'start' });
    if (focus) {
      const active = target.matches('details') ? $('summary', target) : target;
      if (!active.hasAttribute('tabindex') && active.tabIndex < 0) active.tabIndex = -1;
      active.focus({ preventScroll: true });
    }
  }
  window.addEventListener('hashchange', () => showAnchor(true));
  doc.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const target = doc.getElementById(link.hash.slice(1));
    openParents(target);
    if (link.hash === location.hash) showAnchor(true);
  });
  // Only fixed campaign labels may cross domains. Never forward free text or click IDs.
  const allowed = {
    utm_source: [
      'facebook',
      'fb',
      'messenger',
      'instagram',
      'google',
      'newsletter',
      'email',
      'linkedin',
      'qa',
    ],
    utm_medium: [
      'organic',
      'social',
      'organic_social',
      'referral',
      'dm',
      'messenger',
      'email',
      'post',
      'comment',
      'paid_social',
      'cpc',
    ],
    utm_campaign: [
      'home',
      'find',
      'find_clients',
      'find-clients',
      'first-client',
      'more-clients',
      'outreach',
      'coverage',
      'fee-calculator',
      'proposals',
      'engagement-letters',
      'new',
      'referrals',
      'pricing',
      'fee_calculator',
      'signing',
      'engagement_letters',
      'book',
      'firm',
      'leads',
      'facebook',
      'bookkeeping',
      'launch',
    ],
    utm_content: ['comment', 'post', 'reply', 'dm', 'profile', 'group', 'messenger', 'link'],
  };
  const campaign = {};
  for (const [key, values] of Object.entries(allowed)) {
    const value = (params.get(key) || '').toLowerCase();
    if (values.includes(value)) campaign[key] = value;
  }
  const { gaId, consentKey, edition } = C.analytics;
  let consent = null,
    loaded = false,
    billing = C.defaultBilling;
  try {
    consent = localStorage.getItem(consentKey);
  } catch {}
  const allowedAnalytics = () => consent === 'granted';
  let demoUsed = false;
  function track(name, data = {}) {
    if (!allowedAnalytics() || !loaded) return;
    if (name === 'demo_interaction' || name === 'resource_use' || name === 'fee_calculator') demoUsed = true;
    if (name === 'cta_click') data = { ...data, after_demo: demoUsed };
    window.gtag('event', name, { landing_edition: edition, ...data });
  }
  window.EvisorTrack = track;
  function enableAnalytics() {
    window['ga-disable-' + gaId] = false;
    if (loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    const source = new URL($('link[rel=canonical]').href);
    Object.entries(campaign).forEach(([key, value]) => source.searchParams.set(key, value));
    const referrer = document.referrer && new URL(document.referrer).origin;
    window.gtag('js', new Date());
    window.gtag('set', { page_location: source.href, page_referrer: referrer || '' });
    window.gtag('config', gaId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    track('page_view', { page_title: document.title });
    track('landing_context', {
      entry: new URL(source).pathname,
      angle: intents.has(angle) ? angle : campaignPage,
      ...campaign,
    });
    const tag = doc.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + gaId;
    doc.head.appendChild(tag);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        for (const item of entries)
          if (item.isIntersecting) {
            track('section_view', { section: item.target.dataset.section });
            observer.unobserve(item.target);
          }
      });
      all('[data-section]').forEach((el) => observer.observe(el));
    }
  }
  function syncLinks() {
    for (const a of all('a[data-plan]')) {
      const url = new URL(LINKS.register);
      if (a.dataset.plan !== 'free') {
        url.searchParams.set('plan', a.dataset.plan);
        url.searchParams.set('billing', billing);
      }
      if (allowedAnalytics()) Object.entries(campaign).forEach(([k, v]) => url.searchParams.set(k, v));
      a.href = url.href;
    }
  }
  const banner = $('#cookie-consent');
  let previous = null;
  function settings() {
    previous = doc.activeElement;
    banner.hidden = false;
    banner.scrollIntoView({ block: 'center' });
    $('button', banner).focus({ preventScroll: true });
  }
  window.EvisorConsent = { get: () => consent, openSettings: settings };
  $('[data-cookie-settings]').onclick = settings;
  banner.hidden = ['granted', 'denied'].includes(consent);
  if (allowedAnalytics()) enableAnalytics();
  all('[data-consent]').forEach(
    (button) =>
      (button.onclick = () => {
        consent = button.dataset.consent;
        try {
          localStorage.setItem(consentKey, consent);
        } catch {}
        if (allowedAnalytics()) enableAnalytics();
        else {
          demoUsed = false;
          window['ga-disable-' + gaId] = true;
          for (const key of [
            '_ga',
            '_ga_' + gaId.slice(2),
            '_gid',
            '_gat',
            '_gat_gtag_' + gaId.replace(/-/g, '_'),
          ]) {
            for (const scope of ['', ';domain=' + location.hostname, ';domain=.evisor.app'])
              doc.cookie = key + '=;max-age=0;path=/' + scope;
          }
        }
        syncLinks();
        banner.hidden = true;
        if (previous) {
          previous.focus();
          previous = null;
        }
      }),
  );
  doc.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-cta]');
    if (!link) return;
    const { cta, plan } = link.dataset;
    const data = {
      cta_id: cta,
      entry: new URL($('link[rel=canonical]').href).pathname,
      plan: plan || '',
      billing: plan && plan !== 'free' ? billing : '',
    };
    track('cta_click', data);
    if (cta === 'preview' || cta === 'sample_local_preview') track('preview_entry', data);
    if (plan) {
      track(plan === 'free' ? 'registration_entry' : 'plan_selected', data);
      track('app_handoff', data);
    }
  });
  all('details').forEach((d) =>
    d.addEventListener('toggle', () => {
      if (d.open && d.closest('#faq')) track('faq_open', { faq_id: d.id });
    }),
  );
  function updatePlans() {
    for (const button of all('[data-billing-opt]'))
      button.setAttribute('aria-pressed', String(button.dataset.billingOpt === billing));
    for (const plan of C.plans.slice(1)) {
      const card = $('#plan-' + plan.key);
      const { monthly, annualMonthly, annualTotal } = plan.price;
      const annual = billing === 'annual';
      $('[data-amt]', card).textContent = '$' + (annual ? annualMonthly : monthly);
      $('[data-billed]', card).textContent = annual
        ? '$' + annualTotal.toLocaleString('en-US') + ' billed yearly · Save $' + (monthly * 12 - annualTotal)
        : 'Billed monthly';
    }
    syncLinks();
  }
  all('[data-billing-opt]').forEach(
    (button) =>
      (button.onclick = () => {
        billing = button.dataset.billingOpt;
        updatePlans();
        track('billing_toggle', { billing });
      }),
  );
  updatePlans();
  (function locationSearch() {
    var ui = $('[data-location-ui]'),
      input = $('#location-state'),
      list = $('#location-suggestions'),
      clear = $('[data-location-clear]'),
      confirm = $('[data-location-confirm]'),
      status = $('[data-location-status]'),
      copy = $('[data-location-copy]'),
      help = $('#location-help'),
      announce = $('[data-location-announcement]'),
      pricing = $('[data-pricing-location]');
    if (!ui || !input || !list || !coverage.length) return;
    var selected = null,
      matches = [],
      active = -1,
      gesture = null;
    var norm = function (v) {
      return String(v || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    };
    function code(s) {
      return s.code.slice(3).toLowerCase();
    }
    function find(q) {
      var n = norm(q);
      if (!n) return [];
      return coverage
        .map(function (s) {
          var name = norm(s.name),
            abbr = code(s),
            alias = abbr === 'dc' ? 'washingtondc' : '';
          var score =
            n === abbr || n === name || n === alias
              ? 0
              : name.indexOf(n) === 0 || (alias.indexOf(n) === 0 && alias)
                ? 1
                : name.indexOf(n) !== -1
                  ? 2
                  : 99;
          return { state: s, score: score };
        })
        .filter(function (s) {
          return s.score < 99;
        })
        .sort(function (a, b) {
          return a.score - b.score || a.state.name.localeCompare(b.state.name);
        })
        .map(function (s) {
          return s.state;
        });
    }
    function close() {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      active = -1;
    }
    function unset() {
      selected = null;
      confirm.hidden = true;
      pricing.hidden = true;
      pricing.textContent = '';
      clear.hidden = !input.value;
      input.removeAttribute('aria-invalid');
    }
    function setActive(i) {
      active = i;
      Array.from(list.children).forEach(function (el, k) {
        el.setAttribute('aria-selected', String(k === i));
      });
      if (i >= 0) {
        var el = list.children[i];
        input.setAttribute('aria-activedescendant', el.id);
        el.scrollIntoView({ block: 'nearest' });
      } else input.removeAttribute('aria-activedescendant');
    }
    function choose(s, report) {
      selected = s;
      input.value = s.name;
      clear.hidden = false;
      close();
      input.removeAttribute('aria-invalid');
      help.textContent = '';
      status.textContent = s.name + ' is covered.';
      copy.textContent = 'Search by ZIP code in your account. Results depend on your filters.';
      confirm.hidden = false;
      pricing.textContent = 'Check for matches in ' + s.name + ' on Free before you upgrade.';
      pricing.hidden = false;
      announce.textContent = s.name + ' is covered. Set your ZIP code in Find Clients.';
      if (report) track('coverage_selected', { result: 'supported' });
    }
    function update() {
      gesture = null;
      unset();
      matches = find(input.value);
      list.replaceChildren();
      if (!input.value.trim()) {
        help.textContent = '';
        announce.textContent = '';
        close();
        return;
      }
      if (!matches.length) {
        help.textContent = 'No matching US state. Try a full state name or two-letter abbreviation.';
        announce.textContent = 'No matching state.';
        close();
        return;
      }
      matches.forEach(function (s, i) {
        var li = doc.createElement('li');
        li.id = 'state-option-' + i;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        var name = doc.createElement('span');
        name.textContent = s.name;
        var abbr = doc.createElement('span');
        abbr.className = 'location-abbr';
        abbr.textContent = s.code.slice(3);
        li.append(name, abbr);
        li.addEventListener('pointerdown', function (e) {
          if (e.pointerType === 'mouse') e.preventDefault();
        });
        li.addEventListener('mousedown', function (e) {
          e.preventDefault();
        });
        li.addEventListener(
          'touchstart',
          function (e) {
            if (e.touches.length !== 1) {
              gesture = null;
              return;
            }
            var t = e.touches[0];
            gesture = { state: s, x: t.clientX, y: t.clientY, id: t.identifier, moved: false };
          },
          { passive: true },
        );
        li.addEventListener(
          'touchmove',
          function (e) {
            if (!gesture) return;
            var t = Array.from(e.touches).find(function (t) {
              return t.identifier === gesture.id;
            });
            if (!t || Math.hypot(t.clientX - gesture.x, t.clientY - gesture.y) > 12) gesture.moved = true;
          },
          { passive: true },
        );
        li.addEventListener(
          'touchcancel',
          function () {
            gesture = null;
          },
          { passive: true },
        );
        li.addEventListener(
          'touchend',
          function (e) {
            var g = gesture;
            gesture = null;
            if (!g || g.state !== s || g.moved || selected) return;
            var t = Array.from(e.changedTouches).find(function (t) {
              return t.identifier === g.id;
            });
            if (!t || Math.hypot(t.clientX - g.x, t.clientY - g.y) > 12) return;
            if (e.cancelable) e.preventDefault();
            choose(s, true);
            input.blur();
          },
          { passive: false },
        );
        li.addEventListener('click', function () {
          if (!selected) {
            choose(s, true);
            input.blur();
          }
        });
        list.appendChild(li);
      });
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      active = -1;
      help.textContent = '';
      announce.textContent = matches.length + ' matching states.';
    }
    input.addEventListener('input', update);
    input.addEventListener('focus', function () {
      if (!selected && input.value.trim()) update();
    });
    /* A touch can blur the input before click/touchend on iOS. Keep the list alive until selection or an actual outside interaction. */
    input.addEventListener('blur', function (e) {
      if (!gesture && e.relatedTarget && !ui.contains(e.relatedTarget)) close();
    });
    doc.addEventListener(
      'pointerdown',
      function (e) {
        if (!ui.contains(e.target)) {
          gesture = null;
          close();
        }
      },
      { passive: true },
    );
    doc.addEventListener('focusin', function (e) {
      if (!gesture && !ui.contains(e.target)) close();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        close();
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (selected) return;
        if (list.hidden) {
          update();
        }
        if (!matches.length) return;
        e.preventDefault();
        setActive(
          active === -1
            ? e.key === 'ArrowDown'
              ? 0
              : matches.length - 1
            : (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length,
        );
        return;
      }
      if (e.key === 'Enter' && !selected) {
        e.preventDefault();
        var exact = matches.find(function (s) {
          return (
            norm(s.name) === norm(input.value) ||
            code(s) === norm(input.value) ||
            (code(s) === 'dc' && norm(input.value) === 'washingtondc')
          );
        });
        if (active >= 0) choose(matches[active], true);
        else if (exact) choose(exact, true);
        else if (matches.length === 1) choose(matches[0], true);
        else {
          help.textContent = 'Select a matching state to continue.';
          input.setAttribute('aria-invalid', 'true');
        }
      }
    });
    clear.addEventListener('click', function () {
      input.value = '';
      update();
      input.focus();
    });
    ui.hidden = false;
    var initial = coverage.find(function (s) {
      return s.code === area;
    });
    if (initial) {
      input.value = initial.name;
      clear.hidden = false;
      choose(initial, false);
    }
  })();
  (function contact() {
    var form = $('[data-contact-form]');
    if (!form) return;
    form.hidden = false;
    var status = $('[data-contact-status]', form),
      btn = $('[data-contact-submit]', form);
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
      if (bad) {
        status.className = 'form-status is-err';
        status.textContent = 'Please add your name, a valid email and a message.';
        bad.focus();
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Sending…';
      status.className = 'form-status';
      status.textContent = '';
      fetch(LINKS.contactEndpoint || 'https://formsubmit.co/ajax/hello@evisor.app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: fields.name.value.trim(),
          email: fields.email.value.trim(),
          message: fields.message.value.trim(),
          _subject: '[landingpage] Message from ' + fields.name.value.trim(),
          _template: 'table',
          _captcha: 'false',
        }),
      })
        .then(function (r) {
          return r.json();
        })
        .then(function (j) {
          if (!(j && (j.success === true || j.success === 'true'))) throw new Error('fail');
          status.className = 'form-status is-ok';
          status.textContent = 'Sent. We’ll reply by email.';
          form.reset();
          track('contact_submit', { status: 'ok' });
        })
        .catch(function () {
          status.className = 'form-status is-err';
          status.textContent = 'That didn’t send. Please email ' + (LINKS.email || 'hello@evisor.app') + '.';
          track('contact_submit', { status: 'error' });
        })
        .then(function () {
          btn.disabled = false;
          btn.textContent = 'Send message';
        });
    });
  })();
  window.__evLandingReady = true;
  // Let the browser restore scroll on a traversal. A late font callback
  // must not scroll back to the top of a just-restored sample.
  if (location.hash && performance.getEntriesByType?.('navigation')[0]?.type !== 'back_forward') {
    showAnchor(false);
    document.fonts.ready.then(() => showAnchor(false));
  }
})();
