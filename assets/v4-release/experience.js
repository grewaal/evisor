/* The demonstrations below are local examples. No prospect queries or document submissions. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const track = window.EvisorTrack;
  const write = (selector, value) => {
    $(selector).textContent = value;
  };
  function select(selector, button) {
    all(selector).forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  }
  // Fictional records. The same selection drives the guide and the profile.
  const examples = JSON.parse($('#guide-data').textContent);
  const samples = [
    {
      zip: '78704',
      name: 'Copper Bend Plumbing',
      site: 'copperbend.example',
      email: 'office',
      social: true,
      phone: '0142',
    },
    {
      zip: '78702',
      name: 'Blue Cup Café',
      site: 'bluecup.example',
      email: 'hello',
      phone: '0153',
    },
    {
      zip: '78745',
      name: 'South Bend Gardens',
      site: 'southbend.example',
      phone: '0168',
    },
    {
      zip: '78731',
      name: 'Juniper Lane Dental',
      site: 'juniperlane.example',
      social: true,
      phone: '0116',
    },
    {
      zip: '78741',
      name: 'Bright Elm Cleaning',
      site: 'brightelm.example',
      email: 'hello',
    },
    {
      zip: '78703',
      name: 'Oak Frame Builders',
      phone: '0124',
    },
  ].map((record, index) => ({ ...record, ...examples[index] }));
  let selected = 0,
    opened = false;
  const pins = all('.pins button');
  // Keep edits per example in this page only. No form, storage, analytics or network.
  const editor = $('#email-example');
  const draft = $('#email-draft');
  const copyEmail = $('#copy-email');
  const drafts = new Map();
  let draftVersion = 0;
  // Expand examples when the disclosure opens. Cap long pasted drafts.
  function fitEmail() {
    if (!editor.open || !draft.clientWidth) return;
    draft.style.height = 'auto';
    const border = draft.offsetHeight - draft.clientHeight;
    draft.style.height = Math.min(640, draft.scrollHeight + border + 2) + 'px';
  }
  function prepareEmail(sample) {
    if (!editor || !draft || !copyEmail) return;
    const template = sample.email ? [
      'Subject: ' + sample.subject,
      'Hi [name],',
      sample.lead + ' ' + sample.benefit,
      sample.question,
      '[Your name]',
    ].join('\n\n') : [
      'Hi, this is [your name]. I’m a bookkeeper. Is now a good time for a quick question?',
      sample.question,
    ].join('\n\n');
    write('#email-example summary', sample.email ? 'Edit the full email' : 'Practice a phone call');
    copyEmail.textContent = sample.email ? 'Copy email' : 'Copy call notes';
    draftVersion++;
    draft.value = drafts.get(selected) ?? template;
    copyEmail.disabled = !draft.value.trim();
    write('#email-label', (sample.email ? 'Edit the email · ' : 'Edit the call notes · ') + sample.category);
    write('#email-status', '');
    if (editor.closest('#suggested') && !opened) editor.open = false;
    if (editor.open) fitEmail();
  }
  if (editor && draft && copyEmail) {
    editor.addEventListener('toggle', fitEmail);
    window.addEventListener('resize', fitEmail);
    document.fonts?.ready.then(fitEmail);
    draft.oninput = () => {
      draftVersion++;
      drafts.set(selected, draft.value);
      fitEmail();
      copyEmail.disabled = !draft.value.trim();
      write('#email-status', '');
    };
    copyEmail.onclick = async () => {
      const version = ++draftVersion;
      try {
        await navigator.clipboard.writeText(draft.value);
        if (version === draftVersion) write('#email-status', samples[selected].email ? 'Email copied.' : 'Call notes copied.');
      } catch {
        if (version !== draftVersion || !editor.open) return;
        draft.focus();
        draft.select();
        draft.setSelectionRange(0, draft.value.length);
        write('#email-status', 'Use Copy on the selected text.');
      }
    };
  }
  function renderProfile() {
    const sample = samples[selected];
    prepareEmail(sample);
    const methods = [
      ['Phone', 'phone', sample.phone && '(512) 555-' + sample.phone],
      ['Email', 'email', sample.email && sample.site && sample.email + '@' + sample.site],
      ['Website', 'site', sample.site],
      // A reported social presence does not supply a confirmed handle or profile URL.
      ['Social presence', 'social', sample.social && 'Reported · No profile link'],
    ].filter(([, , value]) => value);
    select('.pins button', pins[selected]);
    write('#position', selected + 1 + ' of ' + samples.length);
    write('#business', opened ? sample.name : sample.category);
    write('#where', 'Austin, TX · ' + sample.zip);
    write('#reason', sample.reason);
    write('#next-industry', sample.query);
    const comparing = document.body.dataset.intent === 'find-clients';
    write('.book-angle strong', sample.email ? 'Why it matters' : 'Email only?');
    const hint = sample.email
      ? (comparing && selected === 0 ? 'Email listed. Ask how late bills affect profit on a remodel.' : sample.angle)
      : 'Save your unlock. This listing has no email. ' + (comparing && selected === 5 ? 'Try the plumber.' : '');
    write('#fit-angle', hint.trim());
    if ($('#example-action')) write('#example-action', opened ? 'Sample only · No credit used' : 'No signup · No credit used');
    write('#starter-label', sample.email ? 'A question for this owner' : 'If you prefer to call');
    select('[data-pick]', $('[data-pick="' + selected + '"]'));
    write('.sample-state', opened ? 'Sample unlock' : 'Free preview');
    write('#route-label', opened ? 'Sample contact details' : 'On file for this business');
    const list = $('#routes');
    list.classList.toggle('revealed', opened);
    list.replaceChildren();
    for (const [label, id, value] of methods) {
      const row = document.createElement('span');
      const key = document.createElement('strong');
      if (id === 'social') {
        row.className = 'social-signal';
      } else {
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const use = document.createElementNS(icon.namespaceURI, 'use');
        use.setAttribute('href', '#i-' + id);
        icon.setAttribute('aria-hidden', 'true');
        icon.append(use);
        key.append(icon);
      }
      key.append(label);
      row.append(key);
      if (opened) {
        const detail = document.createElement('bdi');
        detail.textContent = value;
        row.append(detail);
      }
      list.append(row);
    }

    if ($('#question')) {
      const referral = document.body.dataset.intent === 'more-clients';
      if ($('#opening')) write('#opening', sample.email ? sample.lead : 'Hi, this is [your name]. I’m a bookkeeper.');
      if ($('#try-trade')) write('#try-trade', 'Try ' + sample.query + ' near your ZIP code.');
      write('#guide-context', referral ? 'Search example' : sample.category);
      write('#question', referral ? sample.search : sample.question);
      const first = document.body.dataset.intent === 'first-client';
      write('#why', referral ? sample.referral : first ? sample.cue : sample.why);
      if ($('#other-trade')) {
        const other = samples[selected === 0 ? 1 : 0];
        write('#other-trade', other.category);
        write('#other-question', other.question);
      }
      all('[data-sample]').forEach((b) =>
        b.setAttribute('aria-pressed', String(Number(b.dataset.sample) === selected)),
      );
      if ($('#copy-status')) write('#copy-status', '');
    }
    $('#suggested').hidden = !opened;
    write('#starter', '“' + sample.question + '”');
    write('#reveal span', opened ? 'Back to free preview' : 'Show sample details');
    $('#reveal').setAttribute('aria-expanded', String(opened));
  }
  // Each history entry owns its own fictional example. A new tab or copied
  // URL starts clean. Never store the question, contact data or search terms.
  function saveExample() {
    try {
      const state = history.state;
      if (state != null && (typeof state !== 'object' || Array.isArray(state))) return;
      history.replaceState({ ...state, evisorSample: { version: 1, selected, opened } }, '', location.href);
    } catch { /* A restricted webview can refuse writes. The demo still works. */ }
  }
  function restoreExample() {
    let saved;
    try { saved = history.state?.evisorSample; } catch { return; }
    if (saved?.version !== 1 || !Number.isInteger(saved.selected) ||
        saved.selected < 0 || saved.selected >= samples.length ||
        typeof saved.opened !== 'boolean') return;
    if (selected === saved.selected && opened === saved.opened) return;
    selected = saved.selected;
    opened = saved.opened;
    renderProfile();
  }

  function chooseProfile(i) {
    selected = (i + samples.length) % samples.length;
    opened = false;
    renderProfile();
    saveExample();
    track('demo_interaction', { action: 'profile_select', sample: selected });
  }
  all('[data-sample]').forEach(
    (b) =>
      (b.onclick = () => {
        const index = Number(b.dataset.sample);
        if (index === selected && !opened) return;
        chooseProfile(index);
        track('resource_use', { action: 'guide_choice', sample: selected });
      }),
  );
  if ($('.compare-opening')) {
    $('.compare-opening').ontoggle = (event) => {
      if (event.target.open) track('resource_use', { action: 'compare_openings' });
    };
  }
  if ($('#copy-question'))
    $('#copy-question').onclick = async () => {
      const source = $('#question');
      const value = source.textContent;
      try {
        await navigator.clipboard.writeText(value);
        if (value === source.textContent) write('#copy-status', 'Question copied.');
        track('question_copy');
      } catch {
        if (value !== source.textContent) return;
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        write('#copy-status', 'Use Copy on the selected question, or press and hold the text.');
      }
    };
  all('[data-pick]').forEach((el) => {
    el.onclick = () => {
      const i = Number(el.dataset.pick);
      if (selected !== i) chooseProfile(i);
    };
  });
  pins.forEach((button, i) => (button.onclick = () => chooseProfile(i)));
  $('#prev-example').onclick = () => chooseProfile(selected - 1);
  $('#next-example').onclick = () => chooseProfile(selected + 1);
  // Keep the sample and next action together when they fit. On a short
  // screen, protect the contact fields and the keyboard-operated toggle.
  function alignSample() {
    if (!opened) return;
    const rows = $('#routes');
    const toggle = $('#reveal');
    const top = rows.getBoundingClientRect().top;
    const bottom = toggle.getBoundingClientRect().bottom;
    const header = $('.nav').getBoundingClientRect().bottom;
    const next = $('#suggested .btn').getBoundingClientRect().bottom;
    const height = window.innerHeight;
    if (next - top + header + 24 <= height) {
      if (top < header + 8) window.scrollBy(0, Math.floor(top - header - 8));
      else if (next > height - 12) window.scrollBy(0, Math.ceil(next - height + 12));
    } else if (top < header || bottom > height) {
      if (bottom - top + header + 14 <= height) rows.scrollIntoView({ block: 'center' });
      else toggle.scrollIntoView({ block: 'nearest' });
    }
  }
  $('#reveal').onclick = () => {
    opened = !opened;
    renderProfile();
    saveExample();
    if (opened) requestAnimationFrame(alignSample);
    track('demo_interaction', { action: opened ? 'sample_unlock' : 'sample_reset', sample: selected });
  };
  // Let guide links and old campaign anchors keep their own navigation.
  const demoLink = $('.hero-copy:not(.guide) [data-cta="hero_more"][href="#example"]');
  if (demoLink) demoLink.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (location.hash !== '#example') {
      window.addEventListener('hashchange', () => {
        if (location.hash === '#example') requestAnimationFrame(alignSample);
      }, { once: true });
    }
    if (!opened) $('#reveal').click();
    else requestAnimationFrame(alignSample);
  });
  renderProfile();
  restoreExample();
  // A fragment link can create a fresh entry without a document load.
  // Commit its inherited selection there, including immediately before exit.
  window.addEventListener('hashchange', saveExample);
  window.addEventListener('popstate', restoreExample);
  window.addEventListener('pageshow', restoreExample);
  document.addEventListener('click', (event) => {
    if (event.target.closest('a[data-plan], a[href^="#"]')) saveExample();
  }, true);
  // The preview is self-hosted and only requests media on a deliberate click.
  const showTour = $('#tour-toggle');
  const screen = $('#tour-screen');
  function closeTour() {
    screen.querySelector('video')?.pause();
    screen.replaceChildren();
    screen.hidden = true;
    showTour.setAttribute('aria-expanded', 'false');
    write('#tour-verb', 'Watch 30 seconds');
  }
  showTour.onclick = () => {
    if (!screen.hidden) return closeTour();
    const video = document.createElement('video');
    video.controls = video.playsInline = true;
    video.setAttribute('aria-label', 'Find Clients, a 30-second fictional bakery example with on-screen text');
    const captions = document.createElement('track');
    Object.assign(captions, {
      src: '/assets/v4-release/find-clients-story.vtt', kind: 'captions', srclang: 'en', label: 'English',
    });
    video.append(captions);
    const compact = matchMedia('(max-width: 700px)').matches;
    video.classList.toggle('compact', compact);
    const path = '/assets/v4-release/find-clients-story' + (compact ? '-mobile' : '');
    const formats = [
      ['.mp4', compact ? 'video/mp4; codecs="avc1.640020"' : 'video/mp4; codecs="avc1.640028"'],
      ['.webm', 'video/webm; codecs="vp9"'],
    ].filter(([, mime]) => video.canPlayType(mime));
    function loadFormat() {
      const next = formats.shift();
      if (!next) {
        closeTour();
        $('.tour-text').open = true;
        $('.tour-text summary').focus();
        return;
      }
      video.src = path + next[0];
      video.play().catch(() => { /* A browser can require manual play via the controls. */ });
    }
    video.onerror = () => {
      if (video.isConnected) loadFormat();
    };
    screen.hidden = false;
    showTour.setAttribute('aria-expanded', 'true');
    write('#tour-verb', 'Close video');
    screen.append(video);
    video.addEventListener('playing', () => track('resource_use', {action:'tutorial_play'}), {once:true});
    video.addEventListener('ended', () => {
      track('resource_use', {action:'tutorial_finished'});
      $('.tour-text').open = true;
    }, {once:true});
    loadFormat();
    if (video.isConnected) $('#tour').scrollIntoView({block:'start'});
  };
  // A single deliberate tap in the hero also starts playback. The anchor
  // continues to work as a plain link with scripting disabled.
  all('[data-play-tour]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (screen.hidden) showTour.click();
      const video = screen.querySelector('video');
      if (video) {
        video.focus({preventScroll:true});
        $('#tour').scrollIntoView({block:'start'});
      }
    });
  });
  $('#copy-bakery').onclick = async () => {
    const draft = $('#bakery-draft');
    const body = [...draft.children].map(el => el.textContent.trim()).join('\n\n');
    try {
      await navigator.clipboard.writeText(body);
      write('#bakery-status', 'Email copied.');
    } catch {
      const selection = window.getSelection();
      selection?.selectAllChildren(draft);
      write('#bakery-status', 'Select the email above and choose Copy.');
    }
  };
  window.addEventListener('pagehide', closeTour);
  $('#more-discovery')?.addEventListener('toggle', (e) => {
    if (!e.target.open) closeTour();
  });
  if (/FBAN|FBAV|FB_IAB|Messenger/i.test(navigator.userAgent)) {
    const tip = document.createElement('p');
    tip.className = 'fb-help';
    tip.textContent = 'In Messenger, use email to sign up or open this page in Safari or Chrome.';
    const target = {
      pricing: '#plan-free .free-action-quiet',
      proposals: '[data-cta=document]',
      'engagement-letters': '[data-cta=document]',
      'fee-calculator': '[data-cta=document]',
      coverage: '#coverage .links',
    }[document.body.dataset.intent];
    if (target === '#plan-free .free-action-quiet') $(target).append(tip);
    else if (target) $(target).after(tip);
    else $('[data-cta=hero]').closest('.links, .guide').append(tip);
    $('#suggested .preview-note').after(tip.cloneNode(true));
  }

  const feeInputs = all('.controls input');
  const exact = all('.fee-fields input');
  let letter = false,
    signed = false;
  let scopeVersion = 0;
  function clearScope() {
    scopeVersion++;
    write('#scope-status', '');
  }
  $('#copy-scope').onclick = async () => {
    const version = ++scopeVersion;
    const lines = [
      'Included: ' + $('#included').textContent,
      'Separate quote: ' + $('#separate').textContent,
      'Monthly fee before tax: ' + $('.letter [data-fee-total]').textContent,
    ];
    if (letter) lines.push($('#letter-note').textContent);
    const copy = lines.join('\n');
    try {
      await navigator.clipboard.writeText(copy);
      if (version === scopeVersion) write('#scope-status', 'Scope and fee copied.');
    } catch {
      if (version === scopeVersion) write('#scope-status', 'Select the text to copy.\n' + copy);
    }
  };
  function renderDocument() {
    clearScope();
    const tab = letter ? 'letter' : 'proposal';
    select('[data-document]', $('[data-document="' + tab + '"]'));
    write('#document-title', letter ? 'Engagement letter' : 'Monthly bookkeeping proposal');
    write(
      '#document-intro',
      letter
        ? 'We’ll provide the following services each month for the fee below.'
        : 'Sample client · Two bank accounts and one credit card.',
    );
    $('#letter-note').hidden = !letter;
    $('.scope-choice').hidden = letter;

    write(
      '#sign-example',
      letter ? (signed ? 'Reset example' : 'Try a sample signature') : 'Preview engagement letter',
    );
    write(
      '#signature',
      signed
        ? 'Sample signature added. No real document was signed.'
        : 'Example only. Nothing is sent or signed.',
    );
    $('#signature-mark').hidden = !signed;
    $('.letter').classList.toggle('signed', signed);
  }
  function changeDocument(next, done = false) {
    letter = next;
    signed = done;
    renderDocument();
    track('demo_interaction', { action: signed ? 'sample_signature' : letter ? 'letter' : 'proposal' });
  }
  all('[data-document]').forEach((b) => (b.onclick = () => changeDocument(b.dataset.document === 'letter')));
  $('#payroll').onchange = () => {
    const include = $('#payroll').checked;
    write(
      '#included',
      'Monthly reconciliations, profit and loss statement and balance sheet' +
        (include ? ', plus payroll' : ''),
    );
    write('#separate', (include ? 'Tax' : 'Payroll, tax') + ' returns and prior months’ cleanup');
    $('#review-fee').hidden = !include;
    signed = false;
    renderDocument();
    track('resource_use', { action: 'scope_change' });
  };
  $('[data-use-fee]').onclick = () => {
    changeDocument(false);
    track('resource_use', { action: 'fee_to_proposal' });
  };
  $('#sign-example').onclick = () => changeDocument(true, letter && !signed);
  if (
    (
      new URLSearchParams(location.search).get('angle') ||
      (document.body.dataset.intent === 'engagement-letters' ? 'signing' : '')
    ).toLowerCase() === 'signing'
  ) {
    letter = true;
    renderDocument();
  }
  function estimate() {
    clearScope();
    const [hours, rate, buffer] = exact.map((input) => Number(input.value));
    write('[data-fee-hours-out]', hours);
    write('[data-fee-rate-out]', money(rate));
    write('[data-fee-buffer-out]', buffer + '%');
    const fee = money((hours * rate * (100 + buffer)) / 100);
    all('[data-fee-total]').forEach((el) => (el.textContent = fee));
    write('[data-fee-formula]', hours + ' × ' + money(rate) + ' × ' + (1 + buffer / 100).toFixed(2));
    write('[data-fee-copy-status]', '');
    const extra = Math.min(2, Number($('#fee-hours').max) - hours);
    write(
      '#hours-impact',
      extra
        ? 'Add ' +
            extra +
            ' more hour' +
            (extra === 1 ? '' : 's') +
            ' a month and the estimate rises by ' +
            money(Math.round(((hours + extra) * rate * (100 + buffer)) / 100) - Math.round((hours * rate * (100 + buffer)) / 100)) +
            ' to ' +
            money(((hours + extra) * rate * (100 + buffer)) / 100) +
            '.'
        : 'This example covers up to 40 hours a month.',
    );
    if (signed) {
      signed = false;
      renderDocument();
    }
  }
  // Sliders retain their coarse increments until a finer amount is typed.
  const guidance = ['1–40 hours in quarter hours', 'a whole dollar rate from $25 to $200', 'a whole percentage from 0 to 50'];
  function updateNumbers() {
    const invalid = exact.findIndex((field) => !field.validity.valid);
    write('#numbers-help', invalid < 0 ? '' : 'Enter ' + guidance[invalid] + '. Keeping your last valid estimate.');
    exact.forEach((field) => field.setAttribute('aria-invalid', String(!field.validity.valid)));
    if (invalid < 0) estimate();
  }
  feeInputs.forEach((input, i) => {
    const field = exact[i];
    const coarse = Number(input.step || 1);
    field.oninput = () => {
      if (field.validity.valid) {
        input.step = (field.valueAsNumber - Number(input.min)) % coarse ? field.step : coarse;
        input.value = field.value;
      }
      updateNumbers();
    };
    input.oninput = () => {
      field.value = input.value;
      updateNumbers();
    };
    input.onchange = () => track('fee_calculator', { control: input.id });
  });
  estimate();
  $('[data-fee-copy]').onclick = async () => {
    const price = $('[data-fee-total]').textContent;
    const copy =
      'Estimated monthly bookkeeping fee before tax: ' +
      price +
      ' (' +
      $('[data-fee-formula]').textContent +
      '). Subject to scope review.';
    try {
      await navigator.clipboard.writeText(copy);
      write('[data-fee-copy-status]', 'Estimate copied.');
      track('fee_estimate_copy');
    } catch {
      write('[data-fee-copy-status]', copy + ' Select this text to copy.');
    }
  };
  function slider(id, update, event) {
    const input = $(id);
    input.oninput = () => update(Number(input.value));
    input.onchange = () => track(event);
    input.oninput();
  }
  slider(
    '#roi-fee',
    (fee) => {
      const cost = window.EVISOR_CONFIG.plans.find((p) => p.key === 'practice').price.annualTotal;
      const revenue = fee * 12;
      write('#roi-value', money(fee));
      write(
        '#roi-out',
        money(revenue) +
          ' in annual revenue would leave ' +
          money(revenue * 0.6) +
          ' in contribution before the ' +
          money(cost) +
          ' annual Growth subscription, or ' +
          money(revenue * 0.6 - cost) +
          ' after it.',
      );
    },
    'roi_calculator',
  );
  slider(
    '#v4-ren-rate',
    (rate) => {
      write('#raise', rate + '%');
      write(
        '#review',
        'Proposed monthly fees of ' +
          money(480 * (1 + rate / 100)) +
          ' and ' +
          money(640 * (1 + rate / 100)) +
          '. If both agree for 12 months, annual revenue rises by ' +
          money(((1120 * rate) / 100) * 12) +
          ' before costs. Fees shown rounded to whole dollars.',
      );
    },
    'renewal_example',
  );
  const list = all('#checklist li');
  function progress(n) {
    list.forEach((li, i) => li.classList.toggle('done', i < n));
    write(
      '#progress',
      n +
        ' of ' +
        list.length +
        ' complete. ' +
        (n < list.length ? 'Next up — ' + list[n].textContent : 'All items complete.'),
    );
    $('#complete').disabled = n === list.length;
  }
  progress(2);
  $('#complete').onclick = () => {
    progress(all('#checklist .done').length + 1);
    track('demo_interaction', { action: 'onboarding' });
  };
  $('#restart').onclick = () => progress(2);
  all('[data-brand]').forEach(
    (b) =>
      (b.onclick = () => {
        select('[data-brand]', b);
        $('#brand-sample').className = b.dataset.brand;
      }),
  );
  const options = all('[data-v4-persona-pick]');
  const pick = (i) => {
    select('[data-v4-persona-pick]', options[i]);
    all('[data-persona]').forEach((el, k) => (el.hidden = k !== i));
  };
  options.forEach(
    (b, i) =>
      (b.onclick = () => {
        pick(i);
        track('v4_persona', { choice: i });
      }),
  );
  pick(
    Math.max(
      0,
      ['new', 'referrals', 'book', 'firm'].indexOf(new URLSearchParams(location.search).get('angle')),
    ),
  );
  const sliders = all('#practice input[type=range]');
  function scenario() {
    const [count, fee, added, rate, margin] = sliders.map((input, i) => {
      const value = Number(input.value);
      write('output[for="' + input.id + '"]', i === 1 ? money(value) : i > 2 ? value + '%' : value);
      return value;
    });
    const before = count * fee * 12,
      increase = (before * rate) / 100,
      extra = added * fee * 12;
    const delta = increase + extra;
    write('#practice-name', $('#lab-name').value.trim() || 'Your practice');
    write('[data-lab-delta]', '+' + money(delta));
    write(
      '#scenario',
      'From ' +
        money(before) +
        ' to ' +
        money(before + delta) +
        ' a year. ' +
        money(increase) +
        ' from fee changes and ' +
        money(extra) +
        ' from new clients. That’s ' +
        money(delta / 12) +
        ' more revenue a month and ' +
        money((delta * margin) / 100) +
        ' more contribution a year.',
    );
  }
  sliders.forEach((input) => {
    input.oninput = scenario;
    input.onchange = () => track('practice_scenario_changed');
  });
  $('#lab-name').oninput = scenario;
  $('[data-lab-underquote]').onclick = () => {
    [10, 400, 0, 25, 60].forEach((v, i) => (sliders[i].value = v));
    scenario();
  };
  $('[data-lab-reset]').onclick = () => {
    sliders.forEach((input) => (input.value = input.defaultValue));
    $('#lab-name').value = '';
    scenario();
  };
  scenario();
})();
