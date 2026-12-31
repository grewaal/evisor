/* Navigation, offer, coverage and consent. All primary links work without JS. */
(function () {
  'use strict';
  const doc = document;
  const $ = (selector, root = doc) => root.querySelector(selector);
  const all = (selector) => [...doc.querySelectorAll(selector)];
  const C = window.EVISOR_CONFIG;
  if (!C) return;
  const LINKS = C.links;
  const params = new URLSearchParams(location.search);
  const entry = location.hash.slice(1);
  const campaigns = ['first-client', 'more-clients', 'find-clients', 'outreach', 'fee-calculator',
    'proposals', 'engagement-letters', 'coverage', 'pricing'];
  const campaignPage = campaigns.includes(entry) ? entry : 'home';
  const angles = new Map([
    ['new', 'first-client'], ['referrals', 'more-clients'], ['leads', 'outreach'],
    ['pricing', 'fee-calculator'], ['book', 'fee-calculator'], ['signing', 'engagement-letters'],
    ['firm', 'plan-firm'], ['elsewhere', 'fee-calculator'],
  ]);
  const angle = (params.get('angle') || '').toLowerCase();
  const bookmarks = new Map([
    ['email-example', 'outreach'], ['email-draft', 'outreach'], ['own-list', 'outreach'],
    ['asking', 'faq'], ['learn', 'faq'], ['data', 'sources'],
    ['journey', 'find'], ['after', 'pricing'], ['practice', 'pricing'], ['firm', 'plan-firm'],
    ['sign-example', 'engagement-letters'], ['signature', 'engagement-letters'],
    ['letter-note', 'engagement-letters'], ['rates', 'fee-calculator'], ['review', 'fee-calculator'],
    ['straight', 'pricing'], ['raise', 'fee-calculator'], ['international', 'coverage'],
  ]);
  const target = bookmarks.get(entry) || entry || angles.get(angle);
  if (target === 'first-client' || target === 'more-clients') {
    const first = target === 'first-client';
    $('#hero-title').firstChild.textContent = first ? 'Find your first' : 'Between referrals?';
    if (!first) $('#hero-title span').textContent = 'Find your next client.';
    $('#pitch').textContent = first
      ? 'Start with a trade you know and a ZIP code. Pick a business, find a reason to write and ask the owner one question about their books.'
      : 'Think of a client you enjoy working with. Search for businesses in the same industry and see how to start a conversation with the owner.';
  }
  const menu = $('#menu');
  const nav = $('#mobile-menu');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    if (open) $('a', nav).focus();
  }
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  doc.addEventListener('focusin', ({target}) => {
    if (!nav.contains(target) && !menu.contains(target)) setMenu(false);
  });
  doc.addEventListener('click', ({target}) => {
    if (!menu.contains(target)) setMenu(false);
  });
  const desktop = matchMedia('(min-width: 761px)');
  if (desktop.addEventListener) desktop.addEventListener('change', () => setMenu(false));
  else desktop.addListener(() => setMenu(false));

  // Only fixed campaign labels may cross domains. Never forward free text or click IDs.
  const allowed = {
    utm_source: [
      'facebook',
      'youtube',
      'referral',
      'partner',
      'reddit',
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
      'video',
      'bio',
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
    utm_content: ['comment', 'post', 'reply', 'dm', 'profile', 'group', 'messenger', 'link',
      'video', 'description', 'bio', 'short', 'shorts', 'reel', 'reels', 'pinned_comment'],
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
  function enableAnalytics() {
    window['ga-disable-' + gaId] = false;
    if (loaded || !['evisor.app', 'www.evisor.app', 'evisor.test'].includes(location.hostname)) return;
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
      entry: campaignPage,
      angle: angles.has(angle) ? angle : campaignPage,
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
      if (a.dataset.plan === 'free' && a.hasAttribute('data-find'))
        url.searchParams.set('next', '/find-clients');
      if (allowedAnalytics()) Object.entries(campaign).forEach(([k, v]) => url.searchParams.set(k, v));
      a.href = url.href;
    }
  }
  for (const link of all('a[data-plan="free"]')) {
    const quoting = ['fee-calculator', 'quote', 'proposals', 'engagement-letters', 'sign'].includes(target);
    if (quoting && link.dataset.cta === 'nav') continue;
    if (new URL(link.href).searchParams.get('next') === '/find-clients') link.setAttribute('data-find', '');
  }
  syncLinks();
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
      entry: campaignPage,
      plan: plan || '',
      billing: plan && plan !== 'free' ? billing : '',
    };
    track('cta_click', data);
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

  // One business stays with the visitor from the initial question to the quote.
  const trades = {
    cafe: {
      name: $('#business').textContent, detail: $('#detail').textContent,
      routes: $('#routes').textContent, question: $('#opener').textContent.slice(1, -1),
      intro: 'I saw that you take orders online and at the counter.',
      offer: 'I help cafés match sales to bank deposits. If that takes time each week, I’d be happy to compare notes.',
    },
    florist: {
      name: 'Fern & Field', detail: 'Wedding flowers and a retail shop',
      routes: 'Email and phone listed',
      question: 'When a couple pays a deposit months before the wedding, how do you keep it separate from this week’s shop sales?',
      intro: 'I noticed you do wedding flowers as well as daily arrangements.',
      offer: 'I’m a bookkeeper. If tracking those deposits takes time, I’d be happy to share a simple way to organize them.',
    },
    contractor: {
      name: 'Oakline Remodels', detail: 'Kitchen remodels and repairs',
      routes: 'Email, phone and website listed',
      question: 'When a supplier bill comes in after a remodel wraps up, how do you match it to the right job?',
      intro: 'I saw that you handle both repairs and kitchen remodels.',
      offer: 'I’m a bookkeeper. If you’re piecing job costs together by hand, would it help to see a sample job report?',
    },
  };
  const editor = $('#editor');
  const toggle = $('#draft-toggle');
  const draft = $('#draft');
  const status = $('#copy-status');
  const hint = status.textContent;
  let selected;
  function selectTrade(key) {
    if (selected) trades[selected].draft = editor.value;
    selected = key;
    const item = trades[key];
    for (const b of all('[data-trade]')) b.setAttribute('aria-pressed', b.dataset.trade === key);
    $('#business').textContent = $('#client').textContent = item.name;
    $('#detail').textContent = item.detail;
    $('#routes').textContent = item.routes;
    $('#opener').textContent = '“' + item.question + '”';
    editor.value = item.draft ?? ['Hi there,', item.intro + ' ' + item.question, item.offer, '[Your name]'].join('\n\n');
    editor.setSelectionRange(0, 0);
    editor.scrollTop = 0;
    status.textContent = hint;
  }
  for (const b of all('[data-trade]')) b.addEventListener('click', () => {
    selectTrade(b.dataset.trade);
    track('demo_interaction', { action: 'select_trade', industry: selected });
  });
  function openEmail(show) {
    draft.hidden = !show;
    toggle.setAttribute('aria-expanded', String(show));
    $('span', toggle).textContent = show ? 'Close draft' : 'Edit the first email';
    status.textContent = hint;
  }
  toggle.addEventListener('click', () => {
    openEmail(draft.hidden);
    if (!draft.hidden) {
      editor.setSelectionRange(0, 0);
      editor.focus();
      editor.scrollTop = 0;
      track('demo_interaction', {action: 'draft_open', industry: selected});
    }
  });
  editor.addEventListener('input', () => { status.textContent = hint; });
  $('#copy-email').addEventListener('click', async () => {
    if (!editor.value.trim()) {
      status.textContent = 'Write a message first.';
      editor.focus();
      return;
    }
    try {
      await navigator.clipboard.writeText(editor.value);
      status.textContent = 'Email copied.';
      track('resource_use', {action: 'copy_email', industry: selected});
    } catch {
      editor.focus();
      editor.select();
      status.textContent = 'Text selected. Use Copy on your device.';
    }
  });
  $('.jump').addEventListener('click', () => {
    if (draft.hidden) openEmail(true);
    $('[data-trade][aria-pressed=true]').focus({preventScroll: true});
  });
  selectTrade('cafe');

  const money = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
  });
  const inputs = all('.numbers input');
  function calculate() {
    const values = inputs.map(input => input.valueAsNumber);
    let error = '';
    inputs.forEach((input, i) => {
      const invalid = !Number.isFinite(values[i]) || !input.validity.valid;
      input.setAttribute('aria-invalid', String(invalid));
      if (!error && invalid) error = [
        'Enter 0.25 to 744 hours in quarter-hour increments.',
        'Enter an hourly rate from $1 to $10,000, to the nearest cent.',
        'Enter a buffer from 0 to 100%, with up to two decimal places.',
      ][i];
    });
    const [hours, rate, buffer] = values;
    const base = hours * rate;
    const extra = base * buffer / 100;
    $('#fee-total').textContent = $('#proposal-total').textContent = error ? '—' : money.format(base + extra);
    $('#calculation').textContent = error ||
      hours + (hours === 1 ? ' hour' : ' hours') + ' × ' + money.format(rate) + ' + ' + money.format(extra) + ' buffer';
  }
  inputs.forEach(input => {
    input.setAttribute('aria-describedby', 'calculation');
    input.addEventListener('input', calculate);
    input.addEventListener('change', () => {
      if (inputs.every(i => i.value && i.validity.valid)) track('fee_calculator', {action: 'estimate'});
    });
  });
  calculate();

  function showDocument(kind) {
    const letter = kind === 'letter';
    for (const b of all('[data-document]')) b.setAttribute('aria-pressed', b.dataset.document === kind);
    $('#proposal-copy').hidden = letter;
    $('#letter-copy').hidden = !letter;
    $('#doc-label').textContent = letter ? 'Sample engagement letter' : 'Sample proposal';
  }
  for (const b of all('[data-document]')) b.addEventListener('click', () => {
    showDocument(b.dataset.document);
    track('demo_interaction', {action: 'document', kind: b.dataset.document});
  });

  for (const b of all('[data-billing-opt]')) b.addEventListener('click', () => {
    billing = b.dataset.billingOpt;
    for (const opt of all('[data-billing-opt]')) opt.setAttribute('aria-pressed', opt === b);
    for (const { key, price } of C.plans.slice(1)) {
      const card = $('#plan-' + key);
      const { monthly, annualMonthly, annualTotal } = price;
      const annual = billing === 'annual';
      $('[data-amt]', card).textContent = money.format(annual ? annualMonthly : monthly);
      $('[data-billed]', card).textContent = annual
        ? money.format(annualTotal) + ' billed yearly. Save ' + money.format(monthly * 12 - annualTotal) + '.'
        : 'Or ' + money.format(annualMonthly) + '/mo billed annually at ' + money.format(annualTotal) + '.';
    }
    syncLinks();
    track('billing_toggle', {billing});
  });

  const slot = $('#walkthrough-video');
  const player = $('video', slot.content);
  if (player.hasAttribute('poster') && $('source[src]', player) && $('track[src]', player)) {
    player.addEventListener('play', () => track('demo_interaction', { action: 'watch_tour' }), { once: true });
    player.addEventListener('error', () => player.remove(), true);
    slot.replaceWith(player);
  }

  // Known bookmarks open the requested example, including legacy campaign links.
  function follow(section) {
    if (section === 'outreach') {
      selectTrade('contractor');
      openEmail(true);
    }
    if (['engagement-letters', 'sign', 'proposals'].includes(section)) {
      showDocument(section === 'engagement-letters' ? 'letter' : 'proposal');
    }
    const el = section && doc.getElementById(section);
    if (el && el.tagName === 'DETAILS') el.open = true;
    if (el && section !== location.hash.slice(1)) el.scrollIntoView();
  }
  follow(target);
  window.addEventListener('hashchange', () => {
    const key = location.hash.slice(1);
    follow(bookmarks.get(key) || key);
  });
})();
