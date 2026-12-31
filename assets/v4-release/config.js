/* New-customer catalog. Keep in sync with launch-offer.json via tests/render_plans.py. */
window.EVISOR_CONFIG = {
  "links": {
    "app": "https://my.evisor.app",
    "register": "https://my.evisor.app/register",
    "signIn": "https://my.evisor.app/login",
    "choosePlan": "https://my.evisor.app/choose-plan",
    "trust": "https://my.evisor.app/trust",
    "dpa": "https://my.evisor.app/dpa",
    "subprocessors": "https://my.evisor.app/subprocessors",
    "esignDisclosure": "https://my.evisor.app/electronic-signature-disclosure",
    "privacy": "https://my.evisor.app/privacy",
    "terms": "https://my.evisor.app/terms",
    "cookies": "https://my.evisor.app/cookie-policy",
    "refunds": "https://my.evisor.app/refund-policy",
    "acceptableUse": "https://my.evisor.app/acceptable-use",
    "email": "hello@evisor.app"
  },
  "currency": {
    "code": "USD",
    "symbol": "$"
  },
  "defaultBilling": "monthly",
  "plans": [
    {
      "key": "free",
      "name": "Free",
      "tagline": "Explore your area and send your first agreements.",
      "cta": "Create free account",
      "price": {
        "monthly": 0,
        "annualMonthly": 0,
        "annualTotal": 0
      },
      "contract": {
        "clients": 3,
        "proposals": 3,
        "letters": 3,
        "templates": 1,
        "documentSends": 3,
        "unlocks": 0,
        "seats": 1,
        "territories": 1
      }
    },
    {
      "key": "starter",
      "name": "Essentials",
      "tagline": "For one bookkeeper ready to reach out and send branded proposals.",
      "cta": "Choose Essentials",
      "price": {
        "monthly": 39,
        "annualMonthly": 29,
        "annualTotal": 348
      },
      "contract": {
        "clients": 10,
        "proposals": null,
        "letters": null,
        "templates": null,
        "documentSends": 20,
        "unlocks": 10,
        "seats": 1,
        "territories": 1
      }
    },
    {
      "key": "practice",
      "name": "Growth",
      "tagline": "For a growing client list, with follow-ups and renewals to manage.",
      "cta": "Choose Growth",
      "price": {
        "monthly": 89,
        "annualMonthly": 69,
        "annualTotal": 828
      },
      "contract": {
        "clients": 40,
        "proposals": null,
        "letters": null,
        "templates": null,
        "documentSends": 60,
        "unlocks": 40,
        "seats": 1,
        "territories": 3
      }
    },
    {
      "key": "firm",
      "name": "Firm",
      "tagline": "For a team sharing one client list, templates and approvals.",
      "cta": "Choose Firm",
      "price": {
        "monthly": 179,
        "annualMonthly": 139,
        "annualTotal": 1668
      },
      "contract": {
        "clients": null,
        "proposals": null,
        "letters": null,
        "templates": null,
        "documentSends": 150,
        "unlocks": 100,
        "seats": 3,
        "territories": null
      }
    }
  ],
  "coverage": {
    "live": [
      {
        "code": "US-AL",
        "name": "Alabama"
      },
      {
        "code": "US-AK",
        "name": "Alaska"
      },
      {
        "code": "US-AZ",
        "name": "Arizona"
      },
      {
        "code": "US-AR",
        "name": "Arkansas"
      },
      {
        "code": "US-CA",
        "name": "California"
      },
      {
        "code": "US-CO",
        "name": "Colorado"
      },
      {
        "code": "US-CT",
        "name": "Connecticut"
      },
      {
        "code": "US-DE",
        "name": "Delaware"
      },
      {
        "code": "US-DC",
        "name": "District of Columbia"
      },
      {
        "code": "US-FL",
        "name": "Florida"
      },
      {
        "code": "US-GA",
        "name": "Georgia"
      },
      {
        "code": "US-HI",
        "name": "Hawaii"
      },
      {
        "code": "US-ID",
        "name": "Idaho"
      },
      {
        "code": "US-IL",
        "name": "Illinois"
      },
      {
        "code": "US-IN",
        "name": "Indiana"
      },
      {
        "code": "US-IA",
        "name": "Iowa"
      },
      {
        "code": "US-KS",
        "name": "Kansas"
      },
      {
        "code": "US-KY",
        "name": "Kentucky"
      },
      {
        "code": "US-LA",
        "name": "Louisiana"
      },
      {
        "code": "US-ME",
        "name": "Maine"
      },
      {
        "code": "US-MD",
        "name": "Maryland"
      },
      {
        "code": "US-MA",
        "name": "Massachusetts"
      },
      {
        "code": "US-MI",
        "name": "Michigan"
      },
      {
        "code": "US-MN",
        "name": "Minnesota"
      },
      {
        "code": "US-MS",
        "name": "Mississippi"
      },
      {
        "code": "US-MO",
        "name": "Missouri"
      },
      {
        "code": "US-MT",
        "name": "Montana"
      },
      {
        "code": "US-NE",
        "name": "Nebraska"
      },
      {
        "code": "US-NV",
        "name": "Nevada"
      },
      {
        "code": "US-NH",
        "name": "New Hampshire"
      },
      {
        "code": "US-NJ",
        "name": "New Jersey"
      },
      {
        "code": "US-NM",
        "name": "New Mexico"
      },
      {
        "code": "US-NY",
        "name": "New York"
      },
      {
        "code": "US-NC",
        "name": "North Carolina"
      },
      {
        "code": "US-ND",
        "name": "North Dakota"
      },
      {
        "code": "US-OH",
        "name": "Ohio"
      },
      {
        "code": "US-OK",
        "name": "Oklahoma"
      },
      {
        "code": "US-OR",
        "name": "Oregon"
      },
      {
        "code": "US-PA",
        "name": "Pennsylvania"
      },
      {
        "code": "US-RI",
        "name": "Rhode Island"
      },
      {
        "code": "US-SC",
        "name": "South Carolina"
      },
      {
        "code": "US-SD",
        "name": "South Dakota"
      },
      {
        "code": "US-TN",
        "name": "Tennessee"
      },
      {
        "code": "US-TX",
        "name": "Texas"
      },
      {
        "code": "US-UT",
        "name": "Utah"
      },
      {
        "code": "US-VT",
        "name": "Vermont"
      },
      {
        "code": "US-VA",
        "name": "Virginia"
      },
      {
        "code": "US-WA",
        "name": "Washington"
      },
      {
        "code": "US-WV",
        "name": "West Virginia"
      },
      {
        "code": "US-WI",
        "name": "Wisconsin"
      },
      {
        "code": "US-WY",
        "name": "Wyoming"
      }
    ],
    "sourceNote": "Nationwide US discovery; actual matching inventory and contact information vary by location, filters and plan."
  },
  "analytics": {
    "gaId": "G-B4347EDBV9",
    "consentKey": "evisor_analytics_consent",
    "edition": "landing_video_20261231",
    "sources": {
      "youtube.com": "youtube",
      "youtu.be": "youtube",
      "facebook.com": "facebook",
      "fb.com": "facebook",
      "messenger.com": "messenger",
      "instagram.com": "instagram",
      "threads.net": "threads",
      "threads.com": "threads",
      "reddit.com": "reddit",
      "linkedin.com": "linkedin",
      "tiktok.com": "tiktok",
      "x.com": "x",
      "t.co": "x",
      "twitter.com": "x",
      "pinterest.com": "pinterest",
      "google.com": "google",
      "google.co.uk": "google",
      "google.ca": "google",
      "google.co.in": "google",
      "bing.com": "bing",
      "duckduckgo.com": "duckduckgo",
      "search.yahoo.com": "yahoo",
      "chatgpt.com": "chatgpt",
      "perplexity.ai": "perplexity",
      "claude.ai": "claude",
      "substack.com": "substack",
      "linktr.ee": "linktree",
      "intuit.com": "intuit"
    }
  },
  "offerRevision": "2026_11",
  "offerSource": {
    "repository": "grewaal/evisorv4",
    "commit": "b4f12d7eca113486347a3ea3378bce863bbae52c",
    "path": "frontend/src/lib/launchOffer.generated.json",
    "blobSha": "ffa3cff1e83242a0f4ffd936cec95cfd5c3360a9",
    "liveDisplayVerifiedAt": "2026-12-15",
    "liveDisplayNameOverride": {
      "starter": "Essentials"
    },
    "liveEvidenceRun20261207": 47802180165
  }
};
