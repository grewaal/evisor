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
  PRIVATE_PREVIEW: true,

  links: {
    app: 'http://localhost:17891',
    register: 'http://localhost:17891/register',
    signIn: 'http://localhost:17891/login',
    choosePlan: 'http://localhost:17891/choose-plan',
    trust: 'http://localhost:17891/trust',
    dpa: 'http://localhost:17891/dpa',
    subprocessors: 'http://localhost:17891/subprocessors',
    esignDisclosure: 'http://localhost:17891/electronic-signature-disclosure',
    privacy: 'http://localhost:17891/privacy',
    terms: 'http://localhost:17891/terms',
    cookies: 'http://localhost:17891/cookie-policy',
    refunds: 'http://localhost:17891/refund-policy',
    acceptableUse: 'http://localhost:17891/acceptable-use',
    email: 'hello@evisor.app',
    contactEndpoint: 'https://formsubmit.co/ajax/hello@evisor.app'
  },

  currency: { code: 'USD', symbol: '$' },
  annualSavingLabel: 'Save 22–26%',
  defaultBilling: 'annual',

  plans: [
    {
      "key": "free",
      "name": "Free",
      "tagline": "Send your first signed document — free",
      "price": {
        "monthly": 0,
        "annualMonthly": 0,
        "annualTotal": 0
      },
      "cta": "Start free",
      "ctaPlanParam": null,
      "features": [
        {
          "text": "3 active clients"
        },
        {
          "text": "3 combined proposal and engagement-letter sends per month"
        },
        {
          "text": "0 lead unlocks per month"
        },
        {
          "text": "1 included seat"
        },
        {
          "text": "Find Clients masked preview in covered areas"
        }
      ],
      "footnote": "No card needed. No time limit."
    },
    {
      "key": "starter",
      "name": "Solo",
      "tagline": "Core professional tools for solo practitioners",
      "price": {
        "monthly": 39,
        "annualMonthly": 29,
        "annualTotal": 348
      },
      "cta": "Choose Solo",
      "ctaPlanParam": "starter",
      "features": [
        {
          "text": "10 active clients"
        },
        {
          "text": "20 combined proposal and engagement-letter sends per month"
        },
        {
          "text": "10 lead unlocks per month"
        },
        {
          "text": "1 included seat"
        }
      ],
      "footnote": "No free trial."
    },
    {
      "key": "practice",
      "name": "Growth",
      "tagline": "Recommended for growing practices",
      "price": {
        "monthly": 89,
        "annualMonthly": 69,
        "annualTotal": 828
      },
      "cta": "Choose Growth",
      "ctaPlanParam": "practice",
      "features": [
        {
          "text": "40 active clients"
        },
        {
          "text": "60 combined proposal and engagement-letter sends per month"
        },
        {
          "text": "40 lead unlocks per month"
        },
        {
          "text": "1 included seat"
        },
        {
          "text": "Premium templates"
        },
        {
          "text": "Automated follow-ups"
        },
        {
          "text": "Renewals"
        }
      ],
      "footnote": "No free trial."
    },
    {
      "key": "firm",
      "name": "Firm",
      "tagline": "For teams and multi-person firms",
      "price": {
        "monthly": 179,
        "annualMonthly": 139,
        "annualTotal": 1668
      },
      "cta": "Choose Firm",
      "ctaPlanParam": "firm",
      "features": [
        {
          "text": "Unlimited active clients"
        },
        {
          "text": "150 combined proposal and engagement-letter sends per month"
        },
        {
          "text": "100 lead unlocks per month shared across the organization"
        },
        {
          "text": "3 included seats"
        },
        {
          "text": "Premium templates"
        },
        {
          "text": "Automated follow-ups"
        },
        {
          "text": "Renewals"
        },
        {
          "text": "Firm dashboard"
        },
        {
          "text": "Shared firm templates"
        }
      ],
      "footnote": "No free trial."
    }
  ],

  /* Done-with-you service, as offered on the live site. Set enabled:false to hide. */
  practiceBuild: {
    enabled: false,
    price: 1500,
    includesPlan: 'practice',
    includesMonths: 12,
    capacityNote: 'We take four practices a month.'
  },

  /* Founder commitment carried over from v1. Set enabled:false to hide. */
  promise: { enabled: true },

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
