# What we checked

Checks were done on 23 December 2026. Each guide also lists its own endpoint tests and the corrections made by the automatic check.

## Key numbers compared again with the provider's page

| Guide | Claim | Result |
|---|---|---|
| Slack | Review: 10 business days, then up to 10 weeks | Matches the [review guide](https://docs.slack.dev/slack-marketplace/slack-marketplace-review-guide) |
| Slack | 10 active workspaces before listing | **Corrected.** Official rule. The agent had credited a developer report |
| Slack | No approval wait | **Corrected.** True for unlisted apps, but those get [1 history request a minute and 15 messages](https://docs.slack.dev/changelog/2025/05/29/rate-limit-changes-for-non-marketplace-apps), so the guide now leads with the review time |
| Gmail | Refresh tokens expire after 7 days in Testing | Matches [Google's OAuth page](https://developers.google.com/identity/protocols/oauth2) |
| Gmail | 100 refresh tokens per account per client | Matches the same page |
| Gmail | `gmail.send` sensitive, `gmail.readonly` restricted | Matches the [scope list](https://developers.google.com/workspace/gmail/api/auth/scopes) |
| LinkedIn | Access tokens last 60 days | Matches [LinkedIn's docs](https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow) |
| LinkedIn | Development tier: 500 requests per app, 100 per member | Matches the [overview](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview) |
| Linear | 24-hour access token, 30-day refresh token | Matches [Linear's docs](https://linear.app/developers/oauth-2-0-authentication) |
| DocuSign | Manual Go-Live review takes 24 to 48 hours | Matches [Docusign's page](https://developers.docusign.com/platform/go-live) |

## Could not verify

- Gmail security assessment prices. They come from developers and vary widely.
- How long LinkedIn Community Management approval or joining the Docusign Partner Program takes. Neither publishes a number.
- That public Linear apps need no review. We found no review step, but no statement either.
- Any screen behind a login.

## What testing the agent taught us

- A guide for Ramp showed "3 days" for approval. That was sandbox access, quoted from a third-party page. Waiting time now covers only the approval that lets any customer connect, and third-party pages can no longer speak for the provider.
- The first checker saw too little text around each quote and removed correct details. It now sees more context.
- Official docs hosted on readme.io were labelled third party. Fixed for common docs hosts.
- One live run hung while writing. We did not find the exact cause. Each model call now has time and length limits, and the page tells you when a run fails.
- The first "Stuck?" version drafted a reply telling Google that fixes were already made. Changes are now always shown as items to confirm.
- A provider's promise was filed as a developer's report, and a developer's number leaked into the provider's estimate. Code now keeps them apart.
- The model invented a report date for Pipedrive, a manifest route that does not exist, and a headline number for Notion. Code now rejects all three kinds.
- "Research it again" showed an old copy of the guide. Fixed.
- Bluesky was first reported as console only, because its login server is on `bsky.social` and the app is on `bsky.app`. The agent now also checks login hosts named on the pages it reads.

## Reviews that are not OAuth approval

A review of our own live guides found that Airtable showed a wait of 4 to 8 weeks. That number came from a forum thread about Marketplace extensions. [Airtable's OAuth page](https://airtable.com/developers/web/guides/oauth-integrations) says other users can connect once you add a privacy policy and terms of service URL, and mentions no review. The prompt already excluded directory listings, and the model ignored it.

- Pages about extensions and plugins are no longer read, and code removes any wait, step or checklist item that rests on one.
- A listing review still counts if the provider's docs limit apps without it.
- The first fix went too far. Xero and FreshBooks then said "no wait" because you can connect your own account. That is no proof that customers can, so "no wait" now needs a checked quote about other customers. Otherwise the guide says "Unclear".
- Typeform said both that no registration is needed and that you must register. Its login server advertises client metadata URLs, but [its docs](https://www.typeform.com/developers/get-started/applications/) describe a console app. Docs now win, and the shortcut is shown as untested.

## Live guides, before and after

`scripts/eval.mts` scores the same six live guides (Zoom, Dropbox, Pipedrive, Notion, Google Drive, Xero).

| | Before | After |
|---|---|---|
| Known facts found | 7 of 13 | 11 of 13 |
| Console steps wrongly given to an agent | 5 | 0 |
| Provider statements filed as developer reports | 1 | 0 |
| Claims with a source | 90% | 96% |
| Average time | 46 s | 33 s |

Read this with care. We picked part of the fact list after seeing new output, so it favours the new version. Runs also vary: an earlier rerun found 12 of 13. The latest one missed Google Drive's 7-day test tokens and a developer's wait for Pipedrive.

## Skipping registration: CIMD, client registration and RFC 9728

Read from live metadata on 23 December 2026. We did not register a client or run a login.

| App | Main API | MCP server only |
|---|---|---|
| Bluesky | Advertises CIMD | None found |
| Airtable | Advertises CIMD and client registration. Its MCP server shares the login server, so the guide says to test your scopes first | Same |
| Linear | Neither. It has prefilled links | CIMD and client registration |
| Notion | No metadata found | CIMD and client registration |
| Stripe | No metadata found | Client registration |
| Slack, Gmail, Docusign, Zoom | Neither | Neither, or no MCP server found |

Slack's main domain publishes metadata for "Sign in with Slack", which has a different authorize URL from its OAuth apps. So metadata counts for the main API only when it names the authorize URL in the docs.

Live runs that ended with the right route took 43 seconds (Bluesky) and 74 seconds (Airtable, run at the same time).
