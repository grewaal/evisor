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
  // Fictional records. A reported social presence is only a preview signal.
  const samples = [
    {
      category: 'Plumbing contractor',
      zip: '78704',
      name: 'Copper Bend Plumbing',
      reason: 'You work with construction trades and this contractor is in your search area.',
      site: 'copperbend.example',
      email: 'office',
      phone: '0142',
      social: true,
      question:
        'How do you check what a job earned once the last parts invoices and subcontractor bills come in?',
    },
    {
      category: 'Neighborhood café',
      zip: '78702',
      name: 'Blue Cup Café',
      reason: 'You selected food service in East Austin. Only a website is listed for this café.',
      site: 'bluecup.example',
      question:
        'Do the deposits from your card processor and delivery apps line up with your daily sales reports?',
    },
    {
      category: 'Landscaping service',
      zip: '78745',
      name: 'South Bend Gardens',
      reason: 'You selected outdoor services in South Austin. There’s a phone number on file, but no email.',
      phone: '0168',
      question:
        'Do you track maintenance routes separately from one-off landscaping projects when you look at margins?',
    },
    {
      category: 'Dental practice',
      zip: '78731',
      name: 'Juniper Lane Dental',
      reason: 'You selected dental practices in Northwest Austin. Three contact methods are listed.',
      site: 'juniperlane.example',
      email: 'frontdesk',
      phone: '0116',
      question:
        'How do you reconcile deposits from insurers and card payments with your practice reports each month?',
    },
    {
      category: 'Cleaning service',
      zip: '78741',
      name: 'Bright Elm Cleaning',
      reason: 'You work with local service businesses and this company is in your selected ZIP code.',
      site: 'brightelm.example',
      email: 'hello',
      phone: '0187',
      social: true,
      question: 'How do you check which recurring jobs still cover crew time, supplies and travel?',
    },
    {
      category: 'General contractor',
      zip: '78703',
      name: 'Oak Frame Builders',
      reason: 'You selected construction in West Austin. The listing includes an office email and phone.',
      site: 'oakframe.example',
      email: 'office',
      phone: '0124',
      question:
        'When a change order comes in, how do you track the extra materials and labor against the revised budget?',
    },
  ];
  let selected = 0,
    opened = false;
  const pins = all('.pins button');
  function renderProfile() {
    const sample = samples[selected];
    const methods = [
      ['Email', 'email', sample.email && sample.email + '@' + sample.site],
      ['Phone', 'phone', sample.phone && '(512) 555-' + sample.phone],
      ['Website', 'site', sample.site],
    ].filter(([, , value]) => value);
    select('.pins button', pins[selected]);
    write('#position', selected + 1 + ' of ' + samples.length);
    write('#business', opened ? sample.name : sample.category);
    write('#where', 'Austin, TX · ' + sample.zip);
    write('#reason', opened ? sample.category + ' · ' + sample.reason : sample.reason);
    write('.sample-state', opened ? 'Paid unlock example' : 'Free preview');
    write('#route-label', opened ? 'Sample contact details' : 'Contact methods on file');
    const list = $('#routes');
    list.classList.toggle('revealed', opened);
    list.replaceChildren();
    for (const [label, id, value] of methods) {
      const row = document.createElement('span');
      const key = document.createElement('strong');
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const use = document.createElementNS(icon.namespaceURI, 'use');
      use.setAttribute('href', '#i-' + id);
      icon.setAttribute('aria-hidden', 'true');
      icon.append(use);
      key.append(icon, label);
      row.append(key);
      if (opened) row.append(document.createTextNode(value));
      list.append(row);
    }
    $('#social-note').hidden = !sample.social;
    write('#social-note', sample.social ? 'Social presence reported. Profile link unconfirmed.' : '');
    $('#suggested').hidden = !opened;
    write('#starter', '“' + sample.question + '”');
    write('#reveal span', opened ? 'Back to free preview' : 'Show sample unlock');
    $('#reveal use').setAttribute('href', opened ? '#i-eye' : '#i-lock');
    $('#reveal').setAttribute('aria-expanded', String(opened));
  }
  function chooseProfile(i) {
    selected = (i + samples.length) % samples.length;
    opened = false;
    renderProfile();
    track('demo_interaction', { action: 'profile_select', sample: selected });
  }
  pins.forEach((button, i) => (button.onclick = () => chooseProfile(i)));
  $('#prev-example').onclick = () => chooseProfile(selected - 1);
  $('#next-example').onclick = () => chooseProfile(selected + 1);
  $('#reveal').onclick = () => {
    opened = !opened;
    renderProfile();
    track('demo_interaction', { action: opened ? 'sample_unlock' : 'sample_reset', sample: selected });
  };
  renderProfile();
  const feeInputs = all('.controls input');
  let letter = false,
    signed = false;
  function renderDocument() {
    const tab = letter ? 'letter' : 'proposal';
    select('[data-document]', $('[data-document="' + tab + '"]'));
    write('#document-title', letter ? 'Engagement letter' : 'Monthly bookkeeping proposal');
    write(
      '#document-intro',
      letter
        ? 'We’ll provide the following services each month for the fee below.'
        : 'For a plumbing contractor with two bank accounts and one credit card.',
    );
    $('#letter-note').hidden = !letter;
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
    const [hours, rate, buffer] = feeInputs.map((input) => Number(input.value));
    write('[data-fee-hours-out]', hours);
    write('[data-fee-rate-out]', money(rate));
    write('[data-fee-buffer-out]', buffer + '%');
    const fee = money((hours * rate * (100 + buffer)) / 100);
    all('[data-fee-total]').forEach((el) => (el.textContent = fee));
    write('[data-fee-formula]', hours + ' × ' + money(rate) + ' × ' + (1 + buffer / 100).toFixed(2));
    write('[data-fee-copy-status]', '');
    if (signed) {
      signed = false;
      renderDocument();
    }
  }
  feeInputs.forEach((input) => {
    input.oninput = estimate;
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

// Links remain playable without scripting. Create one player only on activation.
(function () {
  const rail = document.querySelector('#clips');
  const [prev, next] = document.querySelectorAll('.rail-buttons button');
  function sync() {
    prev.disabled = rail.scrollLeft < 2;
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
  }
  [prev, next].forEach((button, i) => {
    button.onclick = () => {
      const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
      rail.scrollBy({
        left: i ? step : -step,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    };
  });
  rail.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  sync();
  const dialog = document.querySelector('#viewer');
  if (!dialog.showModal) return;
  const player = dialog.querySelector('#player');
  const status = dialog.querySelector('[role=status]');
  const title = dialog.querySelector('h3');
  let opener;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    const video = player.querySelector('video');
    if (video) {
      video.pause();
      video.replaceChildren();
      video.load();
      video.remove();
    }
    opener?.focus({ preventScroll: true });
  });
  for (const link of rail.querySelectorAll('[data-video]')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.onclick = (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      const log = (name) => window.EvisorTrack(name, { video_id: link.dataset.video });
      title.textContent = link.querySelector('strong').textContent;
      status.hidden = true;
      const video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.setAttribute('aria-labelledby', title.id);
      video.setAttribute('aria-describedby', 'video-text');
      dialog.querySelector('#video-text')?.remove();
      const transcript = link.nextElementSibling.querySelector('p').cloneNode(true);
      transcript.id = 'video-text';
      transcript.className = 'sr-only';
      dialog.append(transcript);
      for (const format of ['mp4', 'webm']) {
        const source = document.createElement('source');
        source.src = link.href.replace(/\.mp4$/, '.' + format);
        source.type = 'video/' + format;
        video.append(source);
      }
      let failed = false;
      function error() {
        if (failed || !video.isConnected || !dialog.open) return;
        failed = true;
        status.hidden = false;
        log('video_error');
      }
      video.lastElementChild.addEventListener('error', error);
      video.addEventListener('error', error);
      video.addEventListener('playing', () => log('video_started'), { once: true });
      video.addEventListener('ended', () => log('video_completed'), { once: true });
      player.append(video);
      dialog.showModal();
      log('video_opened');
      video.play().catch((e) => {
        // Autoplay restrictions still allow the native Play control.
        if (!['NotAllowedError', 'AbortError'].includes(e.name)) error();
      });
    };
  }
})();
