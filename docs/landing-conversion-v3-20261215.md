# Evisor marketing release V3 • 15 December 2026

## What changed

“You know the books. Find your next client.” respects the reader’s technical ability and names the job they came to do. The map shows one plausible first step. Each of six fictional examples explains the match, separates Free from a paid unlock, and suggests a question specific to the owner’s work. No account, prospect lookup or real signature is used in the website demos.

### Evidence and judgment

- [First-client discussion](https://www.reddit.com/r/Bookkeeping/comments/1vpkcd3/how_im_trying_to_book_my_first_client_what/) and [outreach discussion](https://www.reddit.com/r/Bookkeeping/comments/1ycc6eq/discouraged/) illustrate the difference between knowing the work and getting an owner to respond. Repeated themes include the limits of an existing network and uncertainty about the next person to contact. These are qualitative signals, with no estimate of prevalence.
- [Intuit’s marketing exercise](https://quickbooks.intuit.com/cas/dam/DOCUMENT/A2Pen5cfn/Create-Your-Own-Marketing-Plan-Guide.pdf) and [a practitioner story](https://bookkeepers.com/story/meet-melodie/) informed the industry-first examples. A single practitioner’s experience is anecdotal.
- [Cleanup versus monthly pricing](https://www.reddit.com/r/Bookkeeping/comments/1lv2qkf) informed the separate cleanup quote. [Proposal software reviews](https://www.capterra.com/p/140861/Practice-Ignition/) provided context for the handoff from scope to agreement. None of these sources is an Evisor endorsement.
- The hypothesis is that concrete scenarios and a clear view of the paid boundary help a visitor self-select. No conversion effect has been measured. No promise of replies, new clients, specific contact coverage or time saved.

### Commercial checks

The public app plan selector and offer catalog are the source of truth. Free masks identifying details and includes three document sends a month across both types. Paid allowances are 10, 40 and 100 shared unlocks respectively. The internal starter and practice keys still select Essentials and Growth. Keep prices, annual totals, document limits and plan identifiers synchronized with the app using the existing checks.

The customer-facing discovery implementation supports reported contact methods before unlock and available email, phone, site and postal details on reveal. A reported social presence alone does not establish an owner, a verified LinkedIn association or a usable profile URL. Four examples show the three common methods together. Two deliberately have one method. This selection says nothing about frequency. All domains and telephone numbers are reserved for examples. An observation date is insufficient evidence of incorporation. A failed promised route at reveal can result in an unlock being returned. There is no promise of a replacement for silence. No authenticated prospect or paid credit was used.

### Simulated visitor review

| Visitor | What they can check |
| --- | --- |
| Newly trained or looking for months | A local example and an industry-specific first question |
| Waiting on a referral or fitting outreach around work | One prospect at a time, with the reported contact methods together |
| Using Maps, spreadsheets or AI | Where fit review and paid tracking help, plus a direct path to quoting an existing prospect |
| Previously disappointed with leads | A partial listing, the unlock boundary and the absence of buying intent |
| Unsure what to charge | Cost of two extra hours and the distinction between recurring work and backlog |
| Needs a proposal or signature today | Sample fee, scope exclusions, document deadlines and signature |
| Already has a practice | Ledger compatibility, fee reviews, limits and annual commitments |
| Skeptical or in a hurry in Messenger | Direct intent pages, short captioned demos, Free terms and browser recovery help |

## Maintenance

- Edit the root index.html and tests/campaigns.json. Run `python3 tests/render_plans.py`, then `python3 tests/render_campaigns.py --write`. Commit the generated directory indexes with the source. Run the latter without the flag to verify parity.
- The homepage retains search indexing. Campaigns use noindex,follow and stay out of the sitemap. Each uses the same clean HTTPS path for canonical and og:url. See [Meta](https://developers.facebook.com/docs/sharing/webmasters/) and [Open Graph](https://ogp.me/). Existing angles, fragments and allowlisted campaign parameters still work. Only path-specific URLs have distinct cards.
- To regenerate art, serve the repository on localhost. Open /tests/cards.html?SLUG at 1200 × 630 with device scale 1 in Chromium. Wait for body[data-ready] and capture the viewport as a JPEG at quality 91. The home slug is home. Revise the file version in tests/render_campaigns.py and the asset checks when replacing a published image. The streetscape illustration is original AI-generated artwork. Cards are composed separately from the landing layout.
- The three silent 25-second screen recordings use the website examples with synchronized on-screen descriptions. Each link pairs an MP4 with a WebM alternative, poster and HTML text equivalent. Keep each video ID unique. Only add separately labeled customer material with documented permission. Test playback through completion, Escape, focus return and the failure message after replacing files.
- Analytics preserve the opt-in and allowlist described in the previous release notes. landing_context.entry is the entry slug. demo_interaction.action distinguishes profile_select, sample_unlock, sample_reset and document actions. video_opened, video_started, video_completed and video_error report the fixed video ID once per open and stage. cta_click.after_demo applies to consented interactions in the current page. registration_entry and plan_selected record outgoing clicks. Actual account and payment outcomes require app-side validation.

## Release and recovery

GitHub Pages serves main at evisor.app. Review the browser matrix, public offer parity and brand assets before a regular merge. Verify Pages deployment, live HTML, assets, contact examples, playback and app destinations. Facebook caches and logged-in sharing surfaces require separate in-app verification.

The backup branch archive/pre-conversion-v3-20261215 and annotated tag landing-pre-conversion-v3-20261215 both resolve to d09518743eff382244690f40c7e101fc3f3bf848. For immediate rollback, first check that the released merge is still the tip of main and its first parent is the backup. Run these steps in a clean checkout. If later work exists, preserve it by reviewing a targeted revert of the release merge.

```sh
git fetch origin main --tags
git switch -c rollback/landing-v3 origin/main
test "$(git rev-parse HEAD^1)" = "$(git rev-parse landing-pre-conversion-v3-20261215^{commit})" || exit 1
git revert -m 1 --no-edit HEAD
git diff --exit-code landing-pre-conversion-v3-20261215 HEAD -- || exit 1
git push -u origin rollback/landing-v3
gh pr create --base main --title "Restore the previous Evisor landing page" --body "Exact tree of the verified pre-V3 release."
```

Review and merge the recovery PR normally. Wait for Pages to finish and verify the homepage against the tagged index.html, the registration links and the plan selector. Do not reset or force-push main.
