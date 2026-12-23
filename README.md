# AuthReady

Type an app's name or website and get a guide to creating its OAuth app and getting it approved: how hard it is, how much work, how long you wait, what an agent can do and where you take over.

**Live:** https://authready-five.vercel.app

**In your terminal:**

```bash
npx -y https://authready-five.vercel.app/cli.tgz                    # search and browse
npx -y https://authready-five.vercel.app/cli.tgz guide slack        # open one guide
npm i -g https://authready-five.vercel.app/cli.tgz                  # install the `authready` command
authready agent --install                                           # then teach your coding agent to use it
```

## The problem, as we understand it

To let users connect Gmail or Slack, a developer needs an OAuth app: a registration with the provider that every user connection runs through. Creating it is usually minutes of work. Getting it approved for any customer can take weeks, and that rarely shows up until late.

Existing setup docs, including good ones, cover the clicks. They seldom say how long approval takes, what works before it, or which steps an agent can do. So each guide opens with those answers and puts the steps second.

## Key decisions

1. **Work and waiting are separate numbers.** "4 hours of work" and "up to 12 weeks of waiting" lead to different plans.
2. **Testing and launch are rated separately.** Most providers let you connect first users before approval.
3. **Every claim carries a quote.** Code checks that the quote is on the cited page. A second model pass checks that it supports the claim, then corrects or downgrades it. The guide shows those changes.
4. **Four labels:** tested, documented, reported, unverified. "Unknown" is a valid answer and has its own section.
5. **Do everything possible before the login.** Slack and Linear guides open the provider's form already filled in with your values. Every guide builds a task for your coding agent from checked facts. If a provider documents a manifest, API or command line, the guide says so. We never guess a manifest format.
6. **Three kinds of waiting time.** What the provider's docs say, any notice it posted, and what individual developers waited. They are never merged into one number.
7. **Code overrules the model.** It rejects invented quotes, dates and routes, and moves any console step the model gave to an agent back to a person.
8. **The agent stops at the login.** It checks public endpoints with a made-up client ID and finds where sign-in starts. It does not create accounts, register clients or submit anything.
9. **One pipeline.** Ready guides and live guides come from the same agent.
10. **Help with your exact blocker.** Each guide has a "Stuck?" box. Paste an error or a reviewer's email and the agent researches it, checks its quotes the same way, and drafts a reply. The draft never says work is done. Those lines come as brackets to confirm. Emails and secrets are hidden first, and nothing pasted is saved.
11. **Guides are for agents too.** Add `.md` or `.json` to any guide URL, or use `/llms.txt`.
12. **Newer OAuth standards are checked live.** The agent looks for Client ID Metadata Documents (CIMD), dynamic client registration (RFC 7591) and protected resource metadata (RFC 9728). An MCP server's support never counts for the main API. Neither does metadata on the main domain that names a different authorize URL from the docs. Slack's, for example, describes "Sign in with Slack".

13. **Ship on Composio's app, get approved in the background.** If Composio runs a shared OAuth app for the provider, the guide opens that path first and draws both clocks: users connect today, your own app goes through review, and each user reconnects once. Otherwise it shows what your app unlocks.
14. **The handoff is code.** Every guide for a catalogued app gives the callback URL, toolkit ID and auth config code for Composio. For Google apps it also writes the forwarding route, because Composio's Google guides ask for a callback on your own domain before verification.
15. **The look follows Composio's site** (type, square edges, hairlines, blue), so the guides would sit naturally beside it. No logo is used, and the footer says the project is independent.

16. **One command line tool for people and agents.** It has no engine of its own: it reads the same guides, starts the same live run and bundles the same `lib/` code for config. In a terminal it animates. Piped, it prints Markdown, and `--brief` gives an agent the answer in about 1,000 tokens. Progress goes to stderr, and exit code 3 means "ask the person which app". It strips control codes from web text and hides secrets in pasted errors before sending them.

What we learned from Composio, Nango, Arcade, WorkOS and Pipedream, and what we changed because of it, is in [docs/STUDY.md](docs/STUDY.md).

We left out all 100 guides, accounts, comparison pages and automated form filling.

## Architecture boundary: why AuthReady stops before token brokerage

Running OAuth (PKCE, token exchange, refresh, a token vault per customer) belongs in a deterministic server-side broker such as Composio, never in an LLM prompt. So AuthReady has no connect button and stores no credentials or tokens. It saves only guides and daily usage counts.

It covers what comes before the broker. It checks live whether registration can be skipped and writes the metadata file or registration request if so. Otherwise it prepares the console and review work that needs a person. Then it hands back a server config with only the values it could confirm.

## How it works

`lib/agent.ts`: identify the app → fetch OAuth metadata and search → read pages → list the gaps and follow up → test the endpoints → write → check.

| Part | File |
|---|---|
| Agent loop and prompts | `lib/agent.ts` |
| Help with a pasted error or rejection | `lib/unstick.ts` |
| Quote checks and labels | `lib/evidence.ts` |
| Finding manifests, APIs and command lines | `lib/leads.ts` |
| Which steps need a person | `lib/owners.ts` |
| Sorting and reading waiting times | `lib/wait.ts` |
| Filled-in links, client metadata, server config and the coding agent task | `lib/prepare.ts` |
| Composio callback, auth config code and handoff notes | `lib/composio.ts` |
| Command line tool, packed as `public/cli.tgz` on each build | `cli/`, `scripts/cli.mts` |
| Live endpoint tests and metadata discovery | `lib/tests.ts` |
| What the metadata proves about the main API | `lib/protocol.ts` |
| Search, page reading, blocked private hosts | `lib/net.ts` |
| Model choice, fallbacks and time limits | `lib/llm.ts` |
| Guide format | `lib/schema.ts` |

Stack: Next.js, Vercel AI SDK, Gemini, Exa search, Jina Reader, Vercel Blob. The live site uses a small, fast Gemini model. The five ready guides were built with a larger model through a local CLI, then partly rechecked. See [VERIFICATION.md](VERIFICATION.md).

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

## Limitations

- Steps behind a login come from docs, not from a completed setup. No app was taken through a real approval.
- Difficulty and hands-on time are the model's estimates, not timed.
- The Slack and Linear links follow their published formats. We have not pressed Create on them.
- The Composio code follows its docs, and the TypeScript compiles against `@composio/core`. We have not run it with a real API key and OAuth app. Which toolkits are managed was read on 23 Dec 2026.
- CIMD and registration support come from what a server advertises. We did not register a client or run a login with either.
- A matching quote proves the words are on the page, not that the provider still works that way. Reports skew slow, because people post when they are stuck.
- Live guides use a smaller model. They are thinner than the ready ones and vary between runs.
- Free model and search tiers can be slow or run out. The app retries, falls back and then says so. Live runs are capped at 50 a day and "Stuck?" answers at 60, which keeps hosting on the free plan.
- "Stuck?" answers get the quote check but not the second model pass. Hiding secrets is pattern matching, so remove them yourself too.
- Pages that block readers or need JavaScript can be missed.

## Getting to 100 guides

Run `npm run guides` over Composio's bring-your-own list (930 toolkits, in `data/composio.json`), starting with the best-known SaaS apps. Recheck key numbers per guide, rerun monthly, and flag guides whose quotes have disappeared from the source.
