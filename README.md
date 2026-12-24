<p align="center"><img src="app/icon.svg" width="72" alt="AuthReady logo"></p>

<h1 align="center">AuthReady</h1>

<p align="center">Find out how long an OAuth app really takes, before you promise a launch date.<br><a href="https://authready-five.vercel.app">authready-five.vercel.app</a></p>

<p align="center"><img src="assets/demo.gif" width="860" alt="Typing slakc still finds Slack. Its guide shows 2 to 10 hours of work and up to 12 weeks of waiting. Then an agent researches Miro live and finds an 8 to 12 week review."><br><sub>Recorded on the live site. The Miro research took 55 seconds and is played at 8x.</sub></p>

To let your users connect Slack or Gmail, you need an OAuth app: a registration with the provider that every connection runs through. Creating one usually takes an afternoon. Getting it approved can take a quarter, and the setup docs rarely mention that.

Type an app's name or website and AuthReady gives you a guide with the work, the wait, what could block you, and which steps an agent can do. If there is no guide yet, an agent researches the app while you watch, usually in about a minute.

```text
$ npx -y https://authready-five.vercel.app/cli.tgz guide slack

- Difficulty: Easy to test, Hard to launch (our rating)
- Hands-on work: 2–10 hours (our estimate, not timed)
- Waiting for approval: Up to 12 weeks. From the provider's docs. Longest wait a developer reported: 4 months.
- Creating the app: You can skip most of the form
```

<sub>Four lines from the output. The full guide has the steps, sources and code.</sub>

## Try it

- **A guide that is ready:** [Slack](https://authready-five.vercel.app/g/slack), [Gmail](https://authready-five.vercel.app/g/gmail), [LinkedIn](https://authready-five.vercel.app/g/linkedin), [Linear](https://authready-five.vercel.app/g/linear) and [Docusign](https://authready-five.vercel.app/g/docusign). Each has a different kind of approval problem.
- **An app we have never seen:** type any name on the [home page](https://authready-five.vercel.app).
- **From your coding agent:** add `.md` or `.json` to a guide's URL, or install the [command line tool](cli/README.md) and run `authready agent --install`.

## Run it yourself

You need Node 22 or newer and a Gemini API key.

```bash
git clone https://github.com/NikunjSharma-dev/authready.git && cd authready
npm install
cp .env.example .env.local   # add GOOGLE_GENERATIVE_AI_API_KEY
npm run dev                  # http://localhost:3000
npm test
```

The ready guides work without any keys. To save guides made live, also add `BLOB_READ_WRITE_TOKEN`, which you get from `vercel blob create-store`.

## How it works

```text
find the app → read docs and developer reports → look for gaps → test the endpoints → write → check every quote
```

The agent stops where a person has to sign in, pay, accept terms or submit. It prepares everything up to that point, such as a prefilled Slack form, server config and a task for your coding agent. It never creates accounts, and AuthReady stores no provider credentials.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) says which file does what.

## Key decisions

1. **Work and waiting are never added together.** Four hours of work and 12 weeks of waiting need different plans. What the provider promises and what developers report also stay apart.
2. **Every claim shows where it came from.** It is labelled tested, documented, reported or unverified. Code checks that each quote is on the cited page, and "unknown" is an allowed answer.
3. **Only a review that blocks your customers counts as approval.** Plugin and directory reviews look similar. They once gave Airtable a false 4 to 8 week wait.
4. **You can launch before you are approved.** Where Composio runs a shared app, the guide shows how to start on it and move to your own later.
5. **Five checked guides, not 100 unchecked ones.** The rest of the effort went into live research, because any app can be asked for. A larger library would come from running `npm run guides` over the best-known apps in Composio's list and rechecking the key numbers by hand.

The research behind these is in [docs/STUDY.md](docs/STUDY.md).

## What we checked

We compared the key numbers in the ready guides with the providers' own pages and corrected the ones that were wrong. Then we wrote questions for apps the agent had never seen and ran them on the live site. It got 14 of 18 answers right across six apps.

[VERIFICATION.md](VERIFICATION.md) lists what matched, what was wrong, what we changed and what we could not confirm.

## Limitations

- We did not take any app through a real setup or approval. Steps behind a login come from the docs.
- Difficulty and hands-on time are estimates. Nobody has timed them.
- The Composio code follows its docs and compiles, but has not run against a real account.
- Live guides are thinner than the ready ones, change between runs and can be wrong. A matching quote proves the words are on the page, not that the page is right.
- Developer reports lean slow, because people post when they are stuck.
- Live research runs on free tiers: 50 runs a day, 15 per visitor, reset at midnight UTC. It is sometimes slow or busy. The ready guides always work.

## Licence

[MIT](LICENSE). Quotes from provider docs and all product names belong to their owners. This is an independent project, not made or endorsed by Composio.
