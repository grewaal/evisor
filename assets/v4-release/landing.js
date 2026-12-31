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
  const campaignPage = [...campaigns, 'watch', 'tour', 'stories', 'example', 'faq'].includes(entry) ? entry : 'home';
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
      ? 'Start with a trade you know. Evisor finds local businesses, explains why they might be a fit and drafts an email you can make your own.'
      : 'Think of a client you enjoy working with. Evisor helps you find similar businesses and drafts an opening email for each one.';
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

  // Source names and placements are a closed vocabulary. Never send a URL path,
  // search term, click ID, free-text parameter or message to analytics.
  const { gaId, consentKey, edition, sources } = C.analytics;
  const allowed = {
    utm_source: [...new Set(Object.values(sources)), 'fb', 'email', 'newsletter', 'partner',
      'referral', 'educator', 'podcast', 'qa'],
    utm_medium: ['organic', 'video', 'bio', 'social', 'organic_social', 'referral', 'dm',
      'messenger', 'email', 'post', 'comment', 'paid_social', 'cpc', 'paid', 'social_media',
      'shorts', 'reels', 'organic_video', 'group', 'partner', 'community'],
    utm_campaign: ['home', 'find', 'find_clients', ...campaigns, ...angles.keys(),
      'fee_calculator', 'engagement_letters', 'facebook', 'bookkeeping', 'launch', 'demo',
      'precision', 'first_client', 'more_clients', 'youtube', 'instagram', 'new_year', 'jan_2027'],
    utm_content: ['comment', 'post', 'reply', 'dm', 'profile', 'group', 'messenger', 'link',
      'video', 'description', 'bio', 'short', 'shorts', 'reel', 'reels', 'pinned_comment',
      'story', 'stories', 'channel', 'community', 'pinned', 'caption', 'partner', 'precision'],
  };
  const campaign = {};
  for (const [key, values] of Object.entries(allowed)) {
    const value = (params.get(key) || '').toLowerCase();
    if (values.includes(value)) campaign[key] = value;
  }
  const viaLabel = params.get('via');
  const referredBy = Object.values(sources).includes(viaLabel) || viaLabel === 'other_referral'
    ? viaLabel : '';
  let refHost = '';
  try { if (document.referrer) refHost = new URL(document.referrer).hostname; } catch {}
  const match = Object.keys(sources).find(host => refHost === host || refHost.endsWith('.' + host));
  const external = refHost && refHost !== location.hostname && refHost !== 'evisor.app' && !refHost.endsWith('.evisor.app');
  const platform = referredBy || sources[match] || (external ? 'other_referral' : '');
  const method = campaign.utm_source ? 'tagged' : platform ? 'referrer' : 'unknown';
  if (!campaign.utm_source && platform && platform !== 'other_referral') {
    campaign.utm_source = platform;
    // Only the referring site is known. Do not guess ad, group, DM or search campaign.
    if (!campaign.utm_medium) campaign.utm_medium = 'referral';
  }
  const attribution = {
    entry: campaignPage,
    landing_source: campaign.utm_source || platform || 'direct_or_unknown',
    landing_medium: campaign.utm_medium || (platform ? 'referral' : 'unknown'),
    source_method: method,
  };
  const gaCampaign = {};
  for (const [field, key] of Object.entries({source: 'utm_source', medium: 'utm_medium',
      name: 'utm_campaign', content: 'utm_content'})) {
    if (campaign[key]) gaCampaign['campaign_' + field] = campaign[key];
  }

  let consent = null,
    loaded = false,
    billing = C.defaultBilling;
  try {
    consent = localStorage.getItem(consentKey);
  } catch {}
  const allowedAnalytics = () => consent === 'granted';
  let demoUsed = false, watchedDemo = false;
  function track(name, data = {}) {
    if (!allowedAnalytics() || !loaded) return;
    if (name === 'demo_interaction' || name === 'resource_use' || name === 'fee_calculator') demoUsed = true;
    if (name === 'video_start') watchedDemo = true;
    if (['cta_click', 'app_handoff', 'plan_selected', 'registration_entry'].includes(name))
      data = { ...data, after_demo: demoUsed, after_video: watchedDemo };
    window.gtag('event', name, { landing_edition: edition, ...attribution, ...data });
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
    const referrer = match ? 'https://' + match + '/' : '';
    window.gtag('js', new Date());
    window.gtag('set', { page_location: source.href, page_referrer: referrer, ...gaCampaign });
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
  const quoting = ['fee-calculator', 'quote', 'proposals', 'engagement-letters', 'sign'].includes(target);
  for (const link of all('a[data-plan="free"]')) {
    if (quoting && link.dataset.cta === 'nav') continue;
    if (new URL(link.href).searchParams.get('next') === '/find-clients') link.setAttribute('data-find', '');
  }
  if (quoting || allowedAnalytics()) syncLinks();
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
          watchedDemo = demoUsed = false;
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
      name: 'Fern & Field', detail: 'Wedding deposits can sit on the books for months alongside daily retail sales.',
      routes: 'Email and phone listed',
      question: 'When a couple pays a deposit months before the wedding, how do you keep it separate from this week’s shop sales?',
      intro: 'I noticed you do wedding flowers as well as daily arrangements.',
      offer: 'I’m a bookkeeper. If tracking those deposits takes time, I’d be happy to share a simple way to organize them.',
    },
    contractor: {
      name: 'Oakline Remodels', detail: 'Materials for several remodels can appear on one supplier bill. Each job needs its share.',
      routes: 'Email, phone and website listed',
      question: 'When you buy materials for two jobs on one invoice, how do you split the cost between them?',
      intro: 'I saw that you handle both repairs and kitchen remodels.',
      offer: 'I’m a bookkeeper. If you’re piecing job costs together by hand, would it help to see a sample job report?',
    },
  };
  const editor = $('#editor');
  const toggle = $('#draft-toggle');
  const draft = $('#draft');
  const status = $('#copy-status');
  const hint = status.textContent;
  // The initial café example is already rendered in HTML. Build its draft on demand.
  let selected = 'cafe';
  function fillDraft() {
    const item = trades[selected];
    editor.value = item.draft ?? ['Hi there,', item.intro + ' ' + item.question, item.offer, '[Your name]'].join('\n\n');
    editor.setSelectionRange(0, 0);
    editor.scrollTop = 0;
  }
  function selectTrade(key) {
    if (!draft.hidden) trades[selected].draft = editor.value;
    selected = key;
    const item = trades[key];
    for (const b of all('[data-trade]')) b.setAttribute('aria-pressed', b.dataset.trade === key);
    $('#business').textContent = $('#client').textContent = item.name;
    $('#detail').textContent = item.detail;
    $('#routes').textContent = item.routes;
    $('#opener').textContent = '“' + item.question + '”';
    if (!draft.hidden) fillDraft();
    status.textContent = hint;
  }
  for (const b of all('[data-trade]')) b.addEventListener('click', () => {
    selectTrade(b.dataset.trade);
    track('demo_interaction', { action: 'select_trade', industry: selected });
  });
  function openEmail(show) {
    if (show === !draft.hidden) return;
    if (!show) trades[selected].draft = editor.value;
    draft.hidden = !show;
    if (show) fillDraft();
    toggle.setAttribute('aria-expanded', String(show));
    $('span', toggle).textContent = show ? 'Close draft' : 'Edit this email';
    status.textContent = hint;
  }
  toggle.addEventListener('click', () => {
    openEmail(draft.hidden);
    if (!draft.hidden) {
      editor.focus();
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

  let currency;
  function money(amount) {
    if (!currency) currency = new Intl.NumberFormat('en-US', {
      style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
    });
    return currency.format(amount);
  }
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
    $('#fee-total').textContent = $('#proposal-total').textContent = error ? '—' : money(base + extra);
    $('#calculation').textContent = error ||
      hours + (hours === 1 ? ' hour' : ' hours') + ' × ' + money(rate) + ' + ' + money(extra) + ' buffer';
  }
  inputs.forEach(input => {
    input.setAttribute('aria-describedby', 'calculation');
    input.addEventListener('input', calculate);
    input.addEventListener('change', () => {
      if (inputs.every(i => i.value && i.validity.valid)) track('fee_calculator', {action: 'estimate'});
    });
  });
  // Keep the server-rendered quote unless the browser restored previous form values.
  if (inputs.some(input => input.value !== input.defaultValue)) calculate();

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
      $('[data-amt]', card).textContent = money(annual ? annualMonthly : monthly);
      $('[data-billed]', card).textContent = annual
        ? money(annualTotal) + ' billed yearly. Save ' + money(monthly * 12 - annualTotal) + '.'
        : 'Or ' + money(annualMonthly) + '/mo billed annually at ' + money(annualTotal) + '.';
    }
    syncLinks();
    track('billing_toggle', {billing});
  });

  // Keep MP4 and caption URLs out of the loading path until a deliberate play.
  const video = $('#walkthrough-video');
  const cover = $('.poster');
  const done = $('#film-end');
  const failure = $('#film-error');
  const moments = all('[data-time]');
  const highlights = new Set();
  let quality, origin, seek = null, started = false, completed = false;
  const videoInfo = () => ({ video_title: 'precision', video_provider: 'evisor',
    video_duration: 73, video_quality: quality, play_from: origin });
  function seekToChapter() {
    if (seek === null || video.readyState < 1) return;
    video.currentTime = seek;
    seek = null;
  }
  function watch(button) {
    const from = button.dataset.play;
    if (from === 'chapter') {
      seek = Number(button.dataset.time);
      track('demo_chapter', {second: Math.round(seek)});
    }
    if (!video.hasAttribute('src') || video.error) {
      const network = navigator.connection;
      const light = matchMedia('(max-width: 820px)').matches ||
        network?.saveData || ['2g','slow-2g','3g'].includes(network?.effectiveType);
      quality = light ? '720p' : '1080p';
      const trackElement = $('track', video);
      trackElement.src = trackElement.dataset.file;
      video.src = light ? cover.href : '/assets/v4-release/tour/precision-1080.mp4';
    }
    if (!started) origin = from;
    cover.hidden = done.hidden = failure.hidden = true;
    video.hidden = false;
    seekToChapter();
    // Native playback inside the same tap keeps mobile media policies intact.
    const play = video.play();
    if (play) play.catch(error => {
      if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') failure.hidden = false;
    });
    video.focus({preventScroll: true});
    video.scrollIntoView({block: 'center'});
  }
  for (const button of all('[data-play]')) button.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    watch(button);
  });
  video.addEventListener('loadedmetadata', seekToChapter);
  video.addEventListener('playing', () => {
    done.hidden = failure.hidden = true;
    if (!started) {
      started = true;
      track('video_start', videoInfo());
    }
  });
  video.addEventListener('timeupdate', () => {
    if (!started) return;
    const active = moments.filter(b => Number(b.dataset.time) <= video.currentTime).pop();
    for (const b of moments) b.setAttribute('aria-current', String(b === active));
    // Seeking directly to a chapter must not count skipped minutes as watched.
    let watched = 0;
    for (let i = 0; i < video.played.length; i++)
      watched += video.played.end(i) - video.played.start(i);
    for (const percent of [25, 50, 75, 90]) {
      if (watched >= video.duration * percent / 100 && !highlights.has(percent)) {
        highlights.add(percent);
        track('video_progress', { ...videoInfo(), video_percent: percent });
      }
    }
  });
  video.addEventListener('ended', () => {
    done.hidden = false;
    track('video_end', { ...videoInfo(), reached_90: highlights.has(90) });
    // played covers this source's lifetime, including replays.
    if (!completed && highlights.has(90)) {
      track('video_complete', videoInfo());
      completed = true;
    }
  });
  video.addEventListener('error', () => {
    failure.hidden = false;
    track('video_error', { ...videoInfo(), reason: video.error?.code || 0 });
  });
  if ('IntersectionObserver' in window) {
    const onScreen = new IntersectionObserver(([item]) => {
      if (!item.isIntersecting && !video.paused && !doc.fullscreenElement &&
          !doc.pictureInPictureElement && !video.webkitDisplayingFullscreen) video.pause();
    });
    onScreen.observe($('.screen'));
  }
  const reviews = all('.review');
  const topics = all('[data-review]');
  const voices = $('#reviews-list');
  const rotation = $('#review-rotation');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let reviewIndex = 0, reviewTimer;
  let inView = !('IntersectionObserver' in window);
  let paused = reducedMotion.matches;

  function scheduleReview() {
    clearTimeout(reviewTimer);
    if (paused || !inView || doc.hidden) return;
    reviewTimer = setTimeout(() => showReview((reviewIndex + 1) % topics.length), 15000);
  }
  function showReview(index) {
    reviewIndex = index;
    topics.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    reviews.forEach((story, i) => story.classList.toggle('current', i === index));
    scheduleReview();
  }
  function pauseReviews(value) {
    paused = value;
    rotation.classList.toggle('paused', paused);
    rotation.title = paused ? 'Play review rotation' : 'Pause review rotation';
    rotation.setAttribute('aria-label', rotation.title);
    voices.setAttribute('aria-live', paused ? 'polite' : 'off');
    scheduleReview();
  }
  topics.forEach((button, index) => {
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) pauseReviews(true);
    });
    button.addEventListener('click', () => {
      showReview(index);
      // Only manual choices indicate interest in a topic.
      track('review_selected', { topic: button.textContent });
    });
  });
  rotation.addEventListener('click', () => pauseReviews(!paused));
  doc.addEventListener('visibilitychange', scheduleReview);
  if (reducedMotion.addEventListener)
    reducedMotion.addEventListener('change', event => pauseReviews(event.matches));
  if ('IntersectionObserver' in window) {
    const visibleReviews = new IntersectionObserver(([item]) => {
      inView = item.intersectionRatio >= 0.5;
      scheduleReview();
    }, { threshold: 0.5 });
    visibleReviews.observe(voices);
  }
  pauseReviews(paused);

  // Known bookmarks open the requested example, including legacy campaign links.
  function follow(section) {
    if (section === 'outreach') {
      selectTrade('contractor');
      openEmail(true);
    }
    if (['engagement-letters', 'sign', 'proposals'].includes(section)) {
      showDocument(section === 'engagement-letters' ? 'letter' : 'proposal');
    }
    if (section === 'coverage') $('#sources').open = true;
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
