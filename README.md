# AuthReady

Type an app's name or website and get a guide to creating its OAuth app and getting it approved: how hard it is, how much work, how long you wait, what an agent can do and where you take over.

**Live:** https://authready-five.vercel.app

## The problem, as we understand it

To let users connect Gmail or Slack, a developer needs an OAuth app: a registration with the provider that every user connection runs through. Creating it is usually minutes of work. Getting it approved for any customer can take weeks, and that rarely shows up until late.

Existing setup docs, including good ones, cover the clicks. They seldom say how long approval takes, what works before it, or which steps an agent can do. So each guide opens with those answers and puts the steps second.

## Key decisions

1. **Work and waiting are separate numbers.** "4 hours of work" and "up to 12 weeks of waiting" lead to different plans.
2. **Testing and launch are rated separately.** Most providers let you connect first users before approval.
3. **Every claim carries a quote.** Code checks that the quote is on the cited page. A second model pass checks that it supports the claim, then corrects or downgrades it. The guide shows those changes.
4. **Four labels:** tested, documented, reported, unverified. "Unknown" is a valid answer and has its own section.
5. **The agent stops at the login.** It checks public endpoints with a made-up client ID and finds where sign-in starts. It does not create accounts, register clients or submit anything.
6. **One pipeline.** Ready guides and live guides come from the same agent.
7. **Help with your exact blocker.** Each guide has a "Stuck?" box. Paste an error or a reviewer's email and the agent researches it, checks its quotes the same way, and drafts a reply. The draft never says work is done. Those lines come as brackets to confirm. Emails and secrets are hidden first, and nothing pasted is saved.
8. **Guides are for agents too.** Add `.md` to any guide URL, or use `/llms.txt`.

We left out all 100 guides, accounts, comparison pages and automated form filling.

## How it works

`lib/agent.ts`: identify the app → fetch OAuth metadata and search → read pages → list the gaps and follow up → test the endpoints → write → check.

| Part | File |
|---|---|
| Agent loop and prompts | `lib/agent.ts` |
| Help with a pasted error or rejection | `lib/unstick.ts` |
| Quote checks and labels | `lib/evidence.ts` |
| Live endpoint tests | `lib/tests.ts` |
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
npm run guides -- "Zoom" "Notion"   # add guides to data/guides
```

`BLOB_READ_WRITE_TOKEN` comes from `vercel blob create-store`. Without it the ready guides work, but live guides cannot be saved.

## Limitations

- Steps behind a login come from docs, not from a completed setup. No app was taken through a real approval.
- Difficulty and hands-on time are the model's estimates.
- A matching quote proves the words are on the page, not that the provider still works that way. Reports skew slow, because people post when they are stuck.
- Live guides use a smaller model. They are thinner than the ready ones and vary between runs.
- Free model and search tiers can be slow or run out. The app retries, falls back and then says so. Live runs are capped at 80 a day, and "Stuck?" answers at 200.
- "Stuck?" answers get the quote check but not the second model pass. Hiding secrets is pattern matching, so remove them yourself too.
- Pages that block readers or need JavaScript can be missed.

## Getting to 100 guides

Run `npm run guides` over Composio's bring-your-own list (930 toolkits, in `data/composio.json`), starting with the best-known SaaS apps. Recheck key numbers per guide, rerun monthly, and flag guides whose quotes have disappeared from the source.
