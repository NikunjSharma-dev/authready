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
