/* ==========================================================================
   Evisor landing v3 — the one place to change prices, plans, coverage
   and proof. landing.js renders from this object; the HTML carries
   matching defaults so the page reads correctly without JS.
   Ad-angle hero variants (?angle=) live in the inline script in index.html.
   See docs/landing-v3-handoff.md before editing.
   ========================================================================== */
window.EVISOR_CONFIG = {

  /* Show placeholder proof (testimonials etc.) so the layout can be reviewed.
     MUST stay false in production until real, permissioned proof is in `proof`.
     Preview without editing: add ?proof=placeholder to the URL. */
  PROOF_PLACEHOLDER: false,

  links: {
    app: 'https://my.evisor.app',
    register: '#contact',
    signIn: 'https://my.evisor.app/login',
    choosePlan: '#pricing',
    trust: 'https://my.evisor.app/trust',
    dpa: 'https://my.evisor.app/dpa',
    subprocessors: 'https://my.evisor.app/subprocessors',
    esignDisclosure: 'https://my.evisor.app/electronic-signature-disclosure',
    privacy: 'https://my.evisor.app/privacy',
    terms: 'https://my.evisor.app/terms',
    cookies: 'https://my.evisor.app/cookie-policy',
    refunds: 'https://my.evisor.app/refund-policy',
    acceptableUse: 'https://my.evisor.app/acceptable-use',
    email: 'hello@evisor.app',
    contactEndpoint: 'https://formsubmit.co/ajax/hello@evisor.app'
  },

  /* Approved new-customer V4 offer (2026_11). Preview only; no checkout. */
  currency: { code: 'USD', symbol: '  /* Find Clients coverage. `live` drives the coverage checker and every
     "Colorado, New York and Oregon" list on the page. Add an area here when it
     opens, AND add it to data-live on the hero <section> in index.html
     (that copy runs before first paint, without this file). */
  coverage: {
    live: [],
    sourceNote: 'Built on open business-listing data from the Overture Maps Foundation.'
  },

  /* Real proof only. Each testimonial needs written permission.
     { quote, name, practice, location, photo (path), clients (optional) } */
  proof: {
    founder: { name: null, role: null, photo: null },
    testimonials: [],
    placeholderTestimonials: []
  },

  analytics: { gaId: 'G-B4347EDBV9', consentKey: 'evisor_analytics_consent', edition: 'v4_preview' }
};
 },
  annualSavingLabel: 'Save up to 26%',
  defaultBilling: 'monthly',
  plans: [
  {
    "key": "free",
    "name": "Free",
    "tagline": "Build the foundations, at your own pace.",
    "price": {
      "monthly": 0,
      "annualMonthly": 0,
      "annualTotal": 0
    },
    "priceNote": "No card. No time limit.",
    "cta": "Request V4 access",
    "ctaPlanParam": "free",
    "features": [
      {
        "text": "3 active clients"
      },
      {
        "text": "3 combined document sends per month"
      },
      {
        "text": "Pricing calculator and floor check"
      },
      {
        "text": "Engagement letters and e-signatures"
      },
      {
        "text": "Masked business preview in supported markets"
      },
      {
        "text": "Business unlocks on paid plans",
        "off": true
      }
    ],
    "footnote": "A real free plan, not a trial."
  },
  {
    "key": "starter",
    "name": "Solo",
    "tagline": "Turn your first conversations into a professional practice.",
    "price": {
      "monthly": 39,
      "annualMonthly": 29,
      "annualTotal": 348
    },
    "cta": "Choose Solo for V4",
    "ctaPlanParam": "starter",
    "features": [
      {
        "text": "<strong>10 business profile unlocks / month</strong>"
      },
      {
        "text": "10 active clients"
      },
      {
        "text": "20 combined document sends / month"
      },
      {
        "text": "Outreach preparation and prospect pipeline"
      },
      {
        "text": "Your branding, document tracking and payment links"
      },
      {
        "text": "Client-ready quote PDF and proposal prefill"
      }
    ],
    "footnote": "1 team member. Everything in Free."
  },
  {
    "key": "practice",
    "name": "Growth",
    "tagline": "Win new work and grow the value of your existing client book.",
    "price": {
      "monthly": 89,
      "annualMonthly": 69,
      "annualTotal": 828
    },
    "recommended": true,
    "badge": "For growing practices",
    "cta": "Choose Growth for V4",
    "ctaPlanParam": "practice",
    "features": [
      {
        "text": "<strong>40 business profile unlocks / month</strong>"
      },
      {
        "text": "40 active clients"
      },
      {
        "text": "60 combined document sends / month"
      },
      {
        "text": "Accepted proposal to engagement letter"
      },
      {
        "text": "Renewals, scheduled follow-ups and quick charges"
      },
      {
        "text": "Premium templates, analytics and price-defense notes"
      },
      {
        "text": "Up to 3 territories and prospect CSV export"
      }
    ],
    "footnote": "1 team member. Everything in Solo."
  },
  {
    "key": "firm",
    "name": "Firm",
    "tagline": "Give the whole team one professional client workflow.",
    "price": {
      "monthly": 179,
      "annualMonthly": 139,
      "annualTotal": 1668
    },
    "cta": "Choose Firm for V4",
    "ctaPlanParam": "firm",
    "features": [
      {
        "text": "<strong>100 business profile unlocks / month, shared</strong>"
      },
      {
        "text": "Unlimited active clients"
      },
      {
        "text": "150 combined document sends / month, shared"
      },
      {
        "text": "3 team members included, including owner"
      },
      {
        "text": "Shared client book, templates and firm dashboard"
      },
      {
        "text": "Team roles, approvals and branding controls"
      }
    ],
    "footnote": "Additional team members available by request. Everything in Growth."
  }
],
  practiceBuild: { enabled: false },
  promise: { enabled: false },

  /* Find Clients coverage. `live` drives the coverage checker and every
     "Colorado, New York and Oregon" list on the page. Add an area here when it
     opens, AND add it to data-live on the hero <section> in index.html
     (that copy runs before first paint, without this file). */
  coverage: {
    live: [
      { code: 'US-CO', name: 'Colorado' },
      { code: 'US-NY', name: 'New York' },
      { code: 'US-OR', name: 'Oregon' }
    ],
    sourceNote: 'Built on open business-listing data from the Overture Maps Foundation.'
  },

  /* Real proof only. Each testimonial needs written permission.
     { quote, name, practice, location, photo (path), clients (optional) } */
  proof: {
    founder: { name: null, role: null, photo: null },
    testimonials: [],
    placeholderTestimonials: [
      { quote: 'Placeholder — a real bookkeeper’s words go here. Ideally it starts with a doubt (“I expected another junk list…”) and ends with what changed.', name: 'Bookkeeper name', practice: 'Practice name', location: 'City, State' },
      { quote: 'Placeholder — a specific, checkable result (“Signed two new clients in my first month from businesses within 10 miles.”) with permission to publish.', name: 'Bookkeeper name', practice: 'Practice name', location: 'City, State' },
      { quote: 'Placeholder — a quote about pricing or signing (“I stopped guessing my fee.”) from a named, photographed customer.', name: 'Bookkeeper name', practice: 'Practice name', location: 'City, State' }
    ]
  },

  analytics: { gaId: 'G-B4347EDBV9', consentKey: 'evisor_analytics_consent' }
};
