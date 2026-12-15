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
  const samples = [
    [
      'Plumbing contractor',
      'Austin, TX · 78704',
      'In your search area and in the construction trades you selected.',
      'Phone, website',
      'Example Plumbing Co.',
      '(512) 555-0142 · plumbing.example',
    ],
    [
      'Neighborhood café',
      'Austin, TX · 78702',
      'In your area. The listing has a website, but no phone number on file.',
      'Website only',
      'Example Coffee Co.',
      'coffee.example',
    ],
    [
      'Landscaping service',
      'Austin, TX · 78745',
      'Matches your industry. Confirm the service area before reaching out.',
      'Phone only',
      'Example Landscaping',
      '(512) 555-0168',
    ],
  ];
  let selected = 0,
    opened = false;
  function renderProfile() {
    const [category, place, why, route, name, details] = samples[selected];
    write('#business', opened ? name : category);
    write('#where', place);
    write('#reason', opened ? 'Example of a paid unlock. Verify the listing before reaching out.' : why);
    write('#route-label', opened ? 'Sample details' : 'Listed contact methods');
    write('#routes', opened ? details : route);
    write('.sample-state', opened ? 'Paid unlock' : 'Free preview');
    write('#reveal span', opened ? 'Back to free preview' : 'Show sample unlock');
    $('#reveal use').setAttribute('href', opened ? '#i-eye' : '#i-lock');
    $('#reveal').setAttribute('aria-pressed', String(opened));
  }
  all('.pins button').forEach(
    (pin, i) =>
      (pin.onclick = () => {
        select('.pins button', pin);
        selected = i;
        opened = false;
        renderProfile();
        track('demo_interaction', { action: 'profile_select', sample: i });
      }),
  );
  $('#reveal').onclick = () => {
    opened = !opened;
    renderProfile();
    track('demo_interaction', { action: opened ? 'sample_unlock' : 'sample_reset', sample: selected });
  };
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
  if (new URLSearchParams(location.search).get('angle') === 'signing') {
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
