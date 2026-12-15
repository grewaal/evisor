# Evisor marketing release · December 15, 2026

## Release and recovery

GitHub Pages builds the root of main with the existing Jekyll exclusions, CNAME evisor.app and HTTPS enforcement. The www host redirects to the apex. Before edits, the Pages build and main both referenced afce70dff94caa8b7566de63ca20e9420715cc58. The public HTML matched the repository byte for byte. Remote branch archive/pre-cro-20261215 and annotated tag landing-pre-cro-20261215 both resolve to that commit. Tag object bc96c1d6e73ec8d4b750ebdd366624e5151e511d.

The candidate branch is marketing/v4-conversion-20261215. Use a merge commit after the candidate browser, brand and live-offer jobs pass. Verify the resulting Pages deployment, both hosts, the asset responses and public registration paths. Do not deploy any application or DNS changes.

### Roll back with a forward commit

In a clean clone of grewaal/evisor, immediately after this release, run the following. The parent and tree checks intentionally stop a rollback if main has moved or anything is unexpected. In that case, revert only this release's merge SHA with `git revert -m 1 <merge-sha>` on a fresh branch from main, preserve subsequent changes, resolve any conflicts and review the diff before merging.

```sh
set -eu
git fetch origin main --tags
old=$(git rev-parse 'landing-pre-cro-20261215^{commit}')
test "$old" = afce70dff94caa8b7566de63ca20e9420715cc58
test "$(git rev-parse origin/main^1)" = "$old"
git switch -c rollback/landing-cro-20261215 origin/main
git revert -m 1 --no-edit HEAD
git diff --exit-code "$old" HEAD --
git push -u origin HEAD
gh pr create --base main --title 'Restore the pre-CRO homepage' --body 'Forward revert of the landing release. The tree matches the archived production commit.'
```

Merge the rollback PR through the normal review process. Verify the Pages build commit, fetch both hostnames, and compare index.html, its referenced assets and CNAME with the tag. Never reset main or force-push. The original design intentionally routes general free CTAs to the plans section.

## Offer and content controls

The frozen source matches the generated application offer at blob ffa3cff1e83242a0f4ffd936cec95cfd5c3360a9. Preserve the existing Essentials display override for the internal starter key. Rechecked on the public plan selector and the registration review summaries. The practice key remains Growth. To update future offers, verify the source snapshot and public display override, run `python tests/render_plans.py --write`, review the prose, then run the same command without --write to check for drift. No build or JSON fetch is needed in production.

The state list checks the supported US markets only. The illustrative map is a selector for fictional examples. It does not show inventory or reproduce a live product search. The free opportunity feed is masked. Actual coverage, contact channels, dates and available matches vary. No assumption of buying intent, outreach automation, credit replacement or conversion is used. Report errors to support for review. Review the public registration, refund and terms screens when changing these statements. No customer endorsements were available for publication.

Canonical entry points use /, /#find, /#coverage, /#example, /#fee-calculator, /#sign, /?angle=signing#sign, /#plan-free and /#pricing. The historical /#quote, /#outreach, /#after, /#practice, /#asking and /#journey targets remain usable. No parallel indexed pages were added. All angles use the same price data. The previous social card still describes the same find, price and sign workflow.

## Design decisions and simulated scenarios

- A new bookkeeper or a practitioner between referrals should see one concrete business example before deciding to sign up. The referral and first-client links tailor the opening. Industry fit and a message about job costs address the unanswered-email scenario without promising replies.
- Someone already using Maps, AI, referrals or a spreadsheet can keep that process. The fee, proposal and letter examples also work for an existing prospect. A skeptical visitor can switch between reported channels and sample contact values. State coverage and ZIP-level supply are deliberately separate.
- A visitor with a quote due can change hours, rate or buffer. The price flows into both sample documents. Changing the fee clears the illustrative signature. The inclusion and exclusion examples make scope tangible for someone seeking a letter.
- An established practice or team can expand onboarding, renewal, revenue and team comparisons. They stay secondary to finding a prospect. Pricing begins with Free, then monthly plans, with annual charges beside the equivalent monthly amounts.
- Short mobile visits have a direct registration link, an inline optional consent choice, touch-friendly state selection and an email fallback for embedded browsers. Real device testing and representative customer research remain outstanding.

The design uses the visitor's immediate task as the entry point. Helpful references include [Google on matching the next action](https://support.google.com/google-ads/answer/6238826), [Dunford on competitive alternatives](https://www.aprildunford.com/post/a-quickstart-guide-to-positioning), [NN/g on progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/), [Baymard on total price visibility](https://baymard.com/blog/audit-checkout-flow-hidden-friction) and [Unbounce on SaaS mobile traffic](https://unbounce.com/conversion-benchmark-report/saas-conversion-rate/). These inform hypotheses, not predicted results. Compare the customer tasks in [Maps](https://support.google.com/maps/answer/4610185), [Apollo](https://knowledge.apollo.io/hc/en-us/articles/4412665755661-Use-Search-Filters-to-Find-Prospects), [Ignition](https://www.ignitionapp.com/blog/client-engagement-checklist), [TaxDome](https://en-gb.help.taxdome.com/article/181-contracts) and [Proposify](https://legacy-support.proposify.com/hc/en-us/articles/5172043929243-Add-Edit-and-Remove-Signatures). The design demonstrates the handoff between research, quoting and agreement without claiming exclusive features.

## Tracking specification

GA4 loads only after analytics consent. The prior consent key remains in use. Reopening Cookie settings allows withdrawal, stops events, sets the GA disable flag, clears known GA cookies and drops campaign labels from signup links. A rejected or undecided visit leaves no measurement in this implementation. Do not interpret measured visitors as everyone who landed.

| Event | Meaning |
| --- | --- |
| page_view, landing_context | Consenting page visit. Edition, approved campaign labels and intent only. |
| section_view, faq_open | Section entered the viewport or a question was expanded. |
| cta_click | Tagged link activated. Use cta_id for placement. |
| preview_entry, registration_entry | Free preview invitation or Free signup link clicked. The former is a subset of the latter. |
| billing_toggle, plan_selected | Billing display changed or a paid registration link clicked with its plan key and interval. |
| app_handoff | Any signup link clicked. Do not add this to the entry counts. |
| coverage_selected | State chosen. No state value, ZIP or inventory count is sent. |
| demo_interaction, v4_persona | A fictional example was used or a practice stage selected. |
| fee_calculator, fee_estimate_copy | Calculator input changed or copying succeeded. |
| roi_calculator, renewal_example, practice_scenario_changed | Illustrative inputs changed. No names or financial inputs are reported. |
| contact_submit | Form service success or error only. No message content is reported to analytics. |

The fixed allowlist in landing.js accepts campaign labels such as `?utm_source=facebook&utm_medium=dm&utm_campaign=find_clients`. After consent they can continue to registration. Arbitrary URL values, names, message content and click IDs are excluded. Never put personal information in a link. The application has separate instrumentation. There is no verified join from marketing GA4 to an account, payment or renewal. A click is neither an arrival nor a completed signup. No claim of a measured lift follows from these checks.

When sufficient consented volume and application instrumentation exist, compare retained paying accounts per qualified visitor by entry intent, with registration, first preview, first sent document and paid activation as intermediate measures. Define qualification and retention periods before an experiment. Verify the analytics property settings, event delivery and attribution in the respective dashboards before using counts for business decisions.
