# authready

How hard a provider's OAuth app is, how long approval takes, and what to do next.

```bash
npx -y https://authready-five.vercel.app/cli.tgz            # open the full-screen app
npx -y https://authready-five.vercel.app/cli.tgz slack      # open one guide
npm i -g https://authready-five.vercel.app/cli.tgz          # install the `authready` command
```

| Command | What it does |
|---|---|
| `authready guide <app>` | Opens the app at a guide, or researches it live if there is none |
| `authready steps <app> [number]` | Walks through the steps one at a time: Enter for the next, 1 to 9 to jump, Space to tick or untick. Your ticks are saved on your computer |
| `authready prep <app> [item]` | Prints config and code: `.env`, a coding agent task, Composio code and more |
| `authready stuck <app> "message"` | Explains an error or a review rejection |
| `authready me acme.com "Acme AI"` | Saves your domain and app name on your computer. Every URL, config and prompt then uses them. In the app, press `d` |
| `authready search <name>` | Searches Composio's OAuth catalogue, offline |
| `authready agent --install` | Adds a skill to `.claude/skills` so your coding agent can use this. Install the command first: agents are often, and rightly, stopped from running code from a URL |

In a terminal it opens full screen, and your terminal comes back untouched when you leave (Esc, or Ctrl+C twice). Piped output is plain Markdown, and `--brief` and `--json` are there for agents and scripts. No dependencies, no sign-in, no telemetry. `stuck` hides emails and likely keys on your machine before it sends anything.
