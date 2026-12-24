# How the code fits together

`lib/agent.ts` runs one research job from start to finish:

1. Work out which app was asked for.
2. Fetch its OAuth metadata and search for official docs and developer reports.
3. Read the pages, list what is still missing, and look again.
4. Test the endpoints with a made-up client ID.
5. Write the guide.
6. Check every quote against its page, then ask a second model pass whether the quote supports the claim.

Code makes the decisions a model should not: whether a quote exists, whose word a number is, which steps need a person, and whether a review is really about your OAuth app.

| Part | File |
|---|---|
| Research loop and prompts | `lib/agent.ts` |
| Help with a pasted error or rejection | `lib/unstick.ts` |
| Quote checks, labels and shortening long pages | `lib/evidence.ts` |
| Telling OAuth approval from other reviews | `lib/review.ts` |
| Finding manifests, APIs and command lines | `lib/leads.ts` |
| Which steps need a person | `lib/owners.ts` |
| Reading and sorting waiting times | `lib/wait.ts` |
| Filled-in links, client metadata, server config and the coding agent task | `lib/prepare.ts` |
| Composio callback, auth config code and handoff notes | `lib/composio.ts` |
| Live endpoint tests and metadata discovery | `lib/tests.ts` |
| What the metadata proves about the main API | `lib/protocol.ts` |
| Search, page reading and blocking private hosts | `lib/net.ts` |
| "Did you mean" for mistyped apps | `lib/names.ts` |
| Model choice, fallbacks and time limits | `lib/llm.ts` |
| Guide format | `lib/schema.ts` |
| Saving guides and counting runs | `lib/store.ts` |
| Command line tool, packed as `public/cli.tgz` on each build | `cli/`, `scripts/cli.mts` |

## Scripts

```bash
npm run cli && node cli/dist/authready.mjs slack   # build and try the command line tool
npm run guides -- "Zoom" "Notion"                  # add guides to data/guides
npx tsx scripts/eval.mts data/guides               # score a folder of guides
```

Every push to `main` deploys through Vercel, and a failing test stops the deploy. GitHub Actions runs the same tests plus lint.
