# AuthReady

Type an app's name or website and get a guide to creating its OAuth app and getting it approved: how hard it is, how much work, how long you wait, what an agent can do and where you take over.

**Live:** https://authready-five.vercel.app

It is for a developer or agent builder who has to launch an integration and needs to know whether that means an afternoon or a quarter.

## The problem

To let users connect Gmail or Slack, a developer needs an OAuth app: a registration with the provider that every connection runs through. Creating one is usually quick. Approval can take weeks, and developers often find that out late. Setup docs seldom mention the wait, so each guide opens with it.

## Key decisions

1. **Work and waiting are separate.** Four hours of work and 12 weeks of waiting need different plans. The provider's documented time, its posted notices and developers' own reports are never merged into one number. Testing and launch are rated separately too.
2. **Every claim needs evidence.** Code checks that each quote is on the cited page, and a second model pass checks that it supports the claim. Claims are labelled tested, documented, reported or unverified, and "unknown" is a valid answer. Code overrules the model on invented quotes, dates and routes.
3. **Only a review between your OAuth app and customers counts as approval.** Extension, plugin and optional listing reviews do not. This fixed Airtable, which had wrongly shown a 4 to 8 week wait. Connecting your own account does not prove there is no review.
4. **Docs beat live metadata.** A login server may advertise client metadata documents (CIMD) or client registration while the docs describe a console app. The guide then shows it as an untested shortcut. MCP support never counts for the main API.
5. **The agent does everything before the login, then stops.** Each step says whether an agent or a person owns it. Slack and Linear guides link to prefilled forms, and every guide includes a task for your coding agent. AuthReady never creates accounts or submits anything.
6. **Ship on Composio's shared app while your own is in review, then switch.** Where a shared app exists, the guide shows both timelines, and each user reconnects once. AuthReady stops before token brokerage: exchange, refresh and storage belong in a server-side broker such as Composio, not in a prompt. It stores no credentials or tokens, and hands over setup code instead.

What we learned from Composio and similar products is in [docs/STUDY.md](docs/STUDY.md).

**Left out:** the full 100 guides, accounts, comparison pages and automated form filling.

**How we would measure success:** time from opening a guide to a working test connection, the share of apps approved on the first try, and how often a real wait falls inside the range we gave. None of these has been measured yet.

## How it works

`lib/agent.ts`: identify the app → fetch OAuth metadata and search → read pages → list the gaps and follow up → test the endpoints → write → check.

| Part | File |
|---|---|
| Agent loop and prompts | `lib/agent.ts` |
| Help with a pasted error or rejection | `lib/unstick.ts` |
| Quote checks and labels | `lib/evidence.ts` |
| Telling OAuth approval from other reviews | `lib/review.ts` |
| Finding manifests, APIs and command lines | `lib/leads.ts` |
| Which steps need a person | `lib/owners.ts` |
| Sorting and reading waiting times | `lib/wait.ts` |
| Filled-in links, client metadata, server config and the coding agent task | `lib/prepare.ts` |
| Composio callback, auth config code and handoff notes | `lib/composio.ts` |
| Command line tool, packed as `public/cli.tgz` on each build | `cli/`, `scripts/cli.mts` |
| Live endpoint tests and metadata discovery | `lib/tests.ts` |
| What the metadata proves about the main API | `lib/protocol.ts` |
| Search, page reading, blocked private hosts | `lib/net.ts` |
| "Did you mean" for mistyped apps | `lib/names.ts` |
| Model choice, fallbacks and time limits | `lib/llm.ts` |
| Guide format | `lib/schema.ts` |

Stack: Next.js, Vercel AI SDK, Gemini, Exa search, Jina Reader, Vercel Blob. The live site uses a small, fast Gemini model. The five ready guides were built with a larger model, then partly rechecked. See [VERIFICATION.md](VERIFICATION.md).

## Run it

Needs Node 22 or newer.

```bash
npm install
cp .env.example .env.local   # add GOOGLE_GENERATIVE_AI_API_KEY and BLOB_READ_WRITE_TOKEN
npm run dev
npm test
npm run cli && node cli/dist/authready.mjs slack   # build and try the command line tool
npx tsx scripts/eval.mts data/guides   # score a folder of guides
npm run guides -- "Zoom" "Notion"   # add guides to data/guides
```

`BLOB_READ_WRITE_TOKEN` comes from `vercel blob create-store`. Without it the ready guides work, but live guides cannot be saved.

Every push to `main` deploys through Vercel, and pull requests get a preview. A failing test stops the deploy. GitHub Actions runs the same tests plus lint.

## Limitations

- Steps behind a login come from docs. We took no app through setup or approval.
- Difficulty and hands-on time are model estimates, not timed.
- We have not pressed Create on the prefilled Slack and Linear forms.
- The Composio code follows its docs and compiles, but has not run with a real API key and OAuth app. The list of shared apps was read on 23 Dec 2026.
- CIMD and registration support is only what a server advertises. We did not register a client or log in with either.
- A matching quote proves the words are on the page, not that the provider still works that way. Developer reports skew slow, because people post when stuck.
- Telling OAuth approval from other reviews relies partly on wording patterns, so it can be wrong.
- Live guides are thinner than the ready ones, vary between runs and contain mistakes. On six unfamiliar apps, 14 of 18 answers were right. See [VERIFICATION.md](VERIFICATION.md).
- Free model and search tiers can be slow or run out. Live runs are capped at 50 a day, 15 per visitor, and "Stuck?" answers at 60. The count resets at midnight UTC. `DAILY_RUN_CAP` changes the 50.
- "Stuck?" answers get the quote check but not the second pass. Secrets are hidden by pattern matching, so remove them yourself too.
- Pages that block readers or need JavaScript can be missed.

## Optional: command line and coding agents

```bash
npx -y https://authready-five.vercel.app/cli.tgz guide slack   # try it once
npm i -g https://authready-five.vercel.app/cli.tgz             # install the `authready` command
authready me acme.com "Acme AI"   # fill your domain and name into every URL, config and prompt
authready agent --install                                      # teach your coding agent to use it
```

Install the command for your agent, because agents are often stopped from running code from a URL. `public/cli.json` lists the package's SHA-256, so you can check the file you downloaded. Any guide URL also works with `.md` or `.json` added.

## Getting to 100 guides

Run `npm run guides` over the best-known apps in Composio's list of 930 that need your own OAuth app (`data/composio.json`). Recheck key numbers by hand, rerun monthly, and flag guides whose quotes have disappeared.
