# What we learned from Composio and its competitors

Read on 23 Dec 2026 from public pages. Nothing here comes from inside a product or account.

## The gap

| | Helps you create your own app | States approval time | Says what works before approval | Splits agent and human steps |
|---|---|---|---|---|
| Composio | 99 auth guides, 48 of them titled "with your own OAuth app" | No | Partly (Google) | No |
| Nango (Slack) | Six numbered steps, callback URL, manifest snippet | No | No | No |
| Arcade (Slack) | Steps and scopes. Notes Slack's 2025 rate limits and Marketplace rule | No | No | No |
| WorkOS Pipes | Provider table only | No | No | No |
| Pipedream | API that creates an OAuth client and returns its callback URL | No | No | No |
| **AuthReady** | Guide, plus live research for any app | Yes, or says it is unpublished | Yes | Yes |

For Composio we searched the text of all 99 guides for durations. None gives a review time. Its migration page does say Google's review "can take weeks". For the others we read the pages listed below, not their whole docs.

## What Composio's docs taught us, and what we built

| Finding | What we built |
|---|---|
| 159 toolkits have a Composio-managed OAuth app and 930 need your own. | Search covers all 1,089 and shows which kind each one is before you open anything. |
| The migration page describes running both apps side by side: stay on the managed app until yours is approved, then users reconnect once. It is easy to miss, and is not shown next to the real wait. | "Ship today, switch when you're approved" on each managed guide, drawn against that provider's own work and wait. The switching code is included. |
| Two callback URLs are in use. Current docs use `/api/v3/toolkits/auth/callback`; the Slack setup page still uses `/api/v1/auth-apps/add`. They must match exactly on both sides. | Every guide sets the URL explicitly in both places and explains why. |
| 26 Google guides say to use a callback on your own domain if you will submit for verification. | Google guides use that URL and include the route that forwards to Composio. Choosing Composio's callback shows a warning. |
| Creating an auth config changes nothing until a session gets its ID. | The code always includes the session step. |
| Composio runs two shared Slack apps. Standard is approved by Slack, has higher rate limits and misses four message triggers. Legacy gets every trigger but is not approved and has lower limits. ([Source](https://docs.composio.dev/toolkits/managed-auth), read 23 Dec 2026.) | The Slack guide now shows this choice. |
| Its guides cover the clicks well. | We link to Composio's own walkthrough instead of repeating it. |

## What we took from competitors

- **Nango:** callback URL and scopes you can copy without reading a paragraph.
- **Arcade:** put provider rule changes, such as Slack's limits for unlisted apps, inside the setup guide.
- **Pipedream:** treat the callback URL as something registered on both sides, not a footnote.
- **WorkOS:** a flat, searchable provider list with the auth type on each row.

## What we took from Composio's design

Geist at regular weight for large headings, JetBrains Mono capitals for labels and buttons, square edges, two hairlines framing the page, near-black surfaces and one electric blue. We kept our own rule that amber means waiting, and our calendar of work and wait days. We did not use its logo or illustrations.

## Where this could live inside Composio

1. A line on each toolkit page: "Your own app: 4–16 hours of work, 1–6 weeks of review."
2. The same numbers beside the client ID field when someone creates an auth config.
3. A prompt to start review early when a managed app nears its rate limits.

These are proposals. We have not tested them with Composio's users.

## Pages read

- https://docs.composio.dev/toolkits/managed-auth
- https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app
- https://docs.composio.dev/docs/authentication/programmatic-auth-configs
- https://docs.composio.dev/docs/authentication/white-labeling-authentication
- https://docs.composio.dev/docs/migration-guide/managed-to-own-app
- https://docs.composio.dev/toolkits/slack
- https://composio.dev/auth and the 99 guides it links to
- https://nango.dev/docs/api-integrations/slack/how-to-register-your-own-slack-api-oauth-app
- https://docs.arcade.dev/en/references/auth-providers/slack
- https://workos.com/docs/pipes/providers
- https://pipedream.com/docs/connect/managed-auth/oauth-clients
