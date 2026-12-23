import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import pkg from "./package.json";
import { composioLine } from "../lib/format";
import { redirectProblem, splitScopes } from "../lib/prepare";
import { redact } from "../lib/redact";
import type { Guide } from "../lib/schema";
import { callback, fill, personalise, readDomain, type Yours } from "../lib/yours";
import { BASE, bySlug, Fail, fromContract, markdown, research, saved, search, unstick, update, type Contract, close, known, notCommand } from "./api";
import { ask, menu, progress } from "./home";
import { about, edit, me, remember } from "./me";
import { items } from "./prep";
import { skill } from "./skill";
import { enter, keys, leave, quit } from "./stage";
import { amber, blue, bold, clean, dim, green, grey, guard, indent, io, pad, play, print, red, wrap } from "./term";
import { answer, brief, details, glance, next, overview, stepBody, stepList, url } from "./view";
import { begun, itemPages, outdated, sectionPages, stepPages, ticked, walk } from "./walk";

const NPX = `npx -y ${BASE}/cli.tgz`;
const viaNpx = process.env.npm_command === "exec";
const HELP = `AuthReady: how hard a provider's OAuth app is, how long approval takes, and what to do next.

Usage
  authready                          Open the full-screen app
  authready <app>                    Same as: guide <app>
  authready guide <app or website>   Open the app at a guide, or research the app live if there is none
  authready steps <app> [number]     Walk through the steps one at a time
  authready prep <app> [item]        Config and code: task, env, json, link, manifest, ts, py, ...
  authready stuck <app> "message"    Explain an error or a review rejection (use - to read stdin)
  authready me [domain] [app name]   Save your domain and app name, used in every URL and config
  authready search <name>            Search Composio's OAuth catalogue, offline
  authready agent [--install]        Print the skill for coding agents, or add it to this project

Options
  --brief, --md, --json   Output for guide. Piped output is Markdown unless you say otherwise
  --full                  Print every section of a guide instead of opening the app
  --fresh                 Research the app again, even if a guide exists
  --anyway                Research a name that looks like a typo
  --redirect <url>  --scopes "a b"  --domain <d>  --name <app name>  --out <file>   For prep
  --global, --force       For agent --install, and --out over an existing file
  --no-motion             Skip the animation. NO_COLOR also works
  --help, --version

Live research takes 30 to 90 seconds. Exit codes: 0 done, 1 failed, 2 wrong usage, 3 the name fits several apps, or looks like a typo.`;

const { values: f, positionals: args } = (() => {
  try {
    return parseArgs({ allowPositionals: true, options: {
      brief: { type: "boolean" }, md: { type: "boolean" }, json: { type: "boolean" }, full: { type: "boolean" }, fresh: { type: "boolean" }, anyway: { type: "boolean" }, redirect: { type: "string" }, scopes: { type: "string" }, name: { type: "string" }, domain: { type: "string" }, out: { type: "string" },
      install: { type: "boolean" }, global: { type: "boolean" }, force: { type: "boolean" }, "no-motion": { type: "boolean" }, help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" },
    } });
  } catch (e) { console.error(`${(e as Error).message}\nRun authready --help to see the options.`); process.exit(2); }
})();
if (f["no-motion"]) io.motion = false;
if (f.json || f.md || f.brief) io.pretty = false;
const need = (v: string, what: string) => { if (!v.trim()) throw new Fail(what, 2); return v.trim(); };

async function find(q: string, p?: ReturnType<typeof progress>, stop?: AbortSignal, sure = !!f.anyway): Promise<Contract> {
  if (!f.fresh) {
    const have = await saved(q);
    if (have) return have;
    const near = sure ? [] : close(q);
    if (near.length) { p?.end(false); throw new Fail(`We don't know an app called "${q}". Did you mean:`, 3, { typo: true, options: near.map((name) => ({ query: name, name, about: "in Composio's catalogue" })), researchAnyway: `authready guide ${JSON.stringify(q)} --anyway` }); }
  }
  p ||= progress(q);
  let slug: string;
  try { slug = await research(q, !!f.fresh, p.on, stop); p.end(true); } catch (e) { p.end(false); throw e; }
  const g = await bySlug(slug);
  if (!g) throw new Fail("The guide was written but could not be opened. Run the command again.");
  return g;
}

function save(file: string, text: string) {
  if (existsSync(file) && !f.force) throw new Fail(`${file} already exists. Add --force to replace it.`, 2);
  mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  writeFileSync(file, text.endsWith("\n") ? text : `${text}\n`);
  console.error(`Wrote ${file}`);
}

/** Saved details, with flags on top for one command. */
function yours(): Yours {
  const y = me();
  if (f.domain && !readDomain(f.domain)) throw new Fail("--domain needs a domain, such as acme.com", 2);
  return { name: f.name?.trim() || y.name, domain: f.domain ? readDomain(f.domain) : y.domain };
}
const mine = (c: Contract) => personalise(fromContract(c), yours());

async function guide(q: string) {
  if (full() && !f.full) return app(q);
  const c = await find(q), g = mine(c);
  if (f.json) return print(JSON.stringify(personalise(c, yours()), null, 2));
  if (f.brief) return print(brief(g).replaceAll("authready prep", `${viaNpx ? NPX : "authready"} prep`).replaceAll("authready guide", `${viaNpx ? NPX : "authready"} guide`));
  if (f.md || !io.pretty) return print(fill(await markdown(g.slug), yours()));
  await play((p) => overview(g, p), 750);
  if (f.full) { print([...stepList(g), ...details(g)]); print(indent([dim(`Sources: ${url(g)}`), ""])); } else print(next(g));
}
/** A person at a keyboard gets the full-screen app. Pipes and agents get text. */
const full = () => io.pretty && !!process.stdin.isTTY;

function inputs(g: Guide) {
  const redirect = f.redirect?.trim() || callback(g, yours());
  if (f.redirect) {
    const note = redirectProblem(redirect, { name: g.app.name, slug: g.slug.replace(/-live$/, "") });
    if (!URL.canParse(redirect)) throw new Fail(`--redirect: ${note}`, 2);
    if (note) console.error(`Note: ${note}`);
  }
  return { name: yours().name || "My agent", redirect, scopes: f.scopes === undefined ? g.automation.starterScopes : splitScopes(f.scopes) };
}
function prep(g: Guide, want?: string) {
  const all = items(g, inputs(g), !!f.redirect, yours()), one = all.find((x) => x.id === want);
  if (want && !one) throw new Fail(`${g.app.name} has no "${want}". Choose from: ${all.map((x) => x.id).join(", ")}`, 2);
  if (one) {
    if (f.json) return print(JSON.stringify(one, null, 2));
    if (one.note) console.error(io.pretty ? dim(one.note) : `Note: ${one.note}`);
    return f.out ? save(f.out, one.text) : print(one.text);
  }
  if (f.json) return print(JSON.stringify(all, null, 2));
  const rows = all.map((x) => `${blue(pad(x.id, 14))}${x.about}`);
  print(io.pretty ? ["", ...indent([bold(`Get ${g.app.name} ready before you sign in`), ...wrap(composioLine(g), Math.min(io.width - 4, 92)).map(dim), "", ...rows, "", dim(`Example: authready prep ${g.slug} env --redirect https://example.com/oauth/callback`)]), ""] : [`Items for ${g.app.name}. Get one with: ${viaNpx ? NPX : "authready"} prep ${g.slug} <item>`, ...rows]);
}

async function stuck(q: string, message: string) {
  // Hidden here first, then again on the server.
  const text = redact(message === "-" || (!message && !process.stdin.isTTY) ? readFileSync(0, "utf8") : message);
  if (text.trim().length < 6) throw new Fail('Add the error or the reviewer\'s message, such as: authready stuck slack "invalid_redirect_uri"', 2);
  const g = await saved(q);
  if (!g) throw new Fail(`There is no guide for "${q}" yet. ${close(q)[0] ? `Did you mean ${close(q)[0]}?` : `Run: authready guide "${q}"`}`);
  const p = io.pretty ? progress(`that ${g.app.name} problem`) : null;
  if (!p) console.error("Looking into it. This takes about 20 seconds.");
  try {
    p?.on({ t: "step", id: "s", text: "Searching docs and developer threads", state: "run" });
    const a = await unstick(g.slug, text.slice(0, 4000));
    p?.end(false);
    print(f.json ? JSON.stringify(a, null, 2) : answer(a, g.app.name));
  } catch (e) { p?.end(false); throw e; }
}

function agent() {
  const text = skill(BASE);
  if (!f.install) return print(text);
  const file = path.join(f.global ? homedir() : process.cwd(), ".claude/skills/authready/SKILL.md");
  save(file, text);
  print(`${green("✓")} Coding agents that read .claude/skills now know about AuthReady.`);
  if (viaNpx) print(`Install the command once, so they can use it without downloading code: npm i -g ${BASE}/cli.tgz`);
}

function open(link: string) {
  // The link can come from a guide that an agent wrote, so only web pages are opened.
  if (!/^https?:\/\//i.test(link)) return print(link);
  const [cmd, ...a] = process.platform === "darwin" ? ["open", link] : process.platform === "win32" ? ["explorer", link] : ["xdg-open", link];
  spawn(cmd, a, { stdio: "ignore", detached: true }).on("error", () => print(link)).unref();
}

/** The full-screen app. It can open at the search, at a guide, or at one step. */
async function app(start?: string, at?: number | "next") {
  let last: Guide | null = null, news = "", problem = "";
  const self = viaNpx ? `npx -y "${BASE}/cli.tgz?v=${pkg.version}"` : "authready";
  enter(() => {
    if (!last) return [];
    const n = ticked(last).size, all = last.steps.length;
    return ["", `  ${bold(last.app.name)}  ${n === all ? green(`all ${all} steps done`) : dim(`${n} of ${all} steps done`)}`, `  ${dim(n === all ? "Open it again:" : "Carry on:")} ${blue(`${self} ${n === all ? "guide" : "steps"} ${last.slug}`)}`, ""];
  });
  void update(pkg.version).then((v) => { if (v) news = `${amber(`Version ${v} is out.`)}\n${dim(viaNpx ? `npx -y "${BASE}/cli.tgz?v=${v}"` : `npm i -g ${BASE}/cli.tgz`)}`; });
  const load = async (q: string, sure?: boolean) => {
    const p = progress(q, true), stop = new AbortController();
    const c = await keys<Contract | null>(() => ({ id: "load", body: p.view(), foot: [dim("esc cancel")] }), (k) => { if (k.name === "escape") { stop.abort(); return null; } }, { tick: io.motion ? 80 : 1000, until: find(q, p, stop.signal, sure) });
    return c && { g: fromContract(c), note: p.live() ? p.total() : "" };
  };
  let ask1 = start;
  for (;;) {
    const q: string | null = ask1 ?? await ask(() => (problem ? [red(problem)] : news ? [news] : []), begun());
    if (!q) quit();
    ask1 = undefined; problem = "";
    let got: Awaited<ReturnType<typeof load>> = null;
    try { got = await load(q); } catch (e) {
      const options = e instanceof Fail && e.code === 3 ? (e.extra.options as { query: string; name: string; about: string }[]) : null;
      const id = options && await menu((e as Fail).extra.typo ? `We don't know "${clean(q)}". Did you mean:` : "Which one do you mean?", [...options.map((o) => ({ id: o.query, name: clean(o.name), about: o.about })), ...((e as Fail).extra.typo ? [{ id: q, name: "None of these", about: "research what I typed" }] : [])]);
      if (!options) problem = wrap((e as Error).message, Math.min(io.width - 4, 76)).join("\n");
      if (id) try { got = await load(id, true); } catch (x) { problem = (x as Error).message; }
    }
    if (!got) continue;
    const { g: raw, note } = got;
    let g = personalise(raw, yours());
    const personal = async () => { const y = await edit(yours(), (v) => callback(raw, v)); if (y) { remember(y); f.domain = f.name = undefined; g = personalise(raw, y); } };
    last = raw;
    if (typeof at === "number" && !g.steps[at]) throw new Fail(`${g.app.name} has steps 1 to ${g.steps.length}.`, 2);
    let to: string | null = at === undefined ? "" : "steps", ms = 750;
    for (;;) {
      if (!to) {
        const n = ticked(g).size, all = g.steps.length;
        to = await menu(`${g.app.name} OAuth app`, [{ id: "steps", name: n === all ? "Steps" : n ? "Carry on" : "Start the steps", about: n === all ? `all ${n} done` : n ? `${n} of ${all} done` : `${all} steps, one at a time` }, { id: "more", name: "Requirements", about: "waiting times, scopes, traps and blockers" }, { id: "prep", name: "Config and code", about: "for your server, your coding agent and Composio" }, { id: "me", name: "Your domain and name", about: about(yours()) }, { id: "web", name: "Open in browser", about: "with every source" }, { id: "back", name: "Another app", about: "" }], { above: (p, rows) => glance(g, p, rows), note: note || (outdated(raw) ? "This guide was researched again and its steps changed, so your old ticks no longer match." : ""), ms, back: "search" });
        ms = 0;
      }
      if (!to || to === "back") break;
      if (to === "steps") await walk(g, "Step", () => stepPages(g), open, { ticks: true, at: at === "next" ? undefined : at, personal });
      if (to === "more") await walk(g, "Topic", () => sectionPages(g), open, { personal });
      if (to === "prep") await walk(g, "Item", () => itemPages(g, items(g, inputs(g), false, yours())), open, { personal });
      if (to === "me") await personal();
      if (to === "web") open(url(g));
      at = undefined; to = "";
    }
    at = undefined;
  }
}

/** For people, the app at the steps. Piped, the same steps as text, or just one of them. */
async function steps(words: string[]) {
  const n = words.length > 1 && /^\d+$/.test(words.at(-1)!) ? Number(words.pop()) : undefined;
  const q = need(words.join(" "), "Add an app, such as: authready steps slack");
  if (n === undefined && words.length > 1 && !known(q) && (known(words.slice(0, -1).join(" ")) || await saved(words.slice(0, -1).join(" "))) && !(await saved(q))) throw new Fail(`"${words.at(-1)}" is not a step number. Try: authready steps ${words.slice(0, -1).join(" ")} 2`, 2);
  if (full() && !f.json) return app(q, n === undefined ? "next" : n - 1);
  const g = mine(await find(q));
  if (n !== undefined && !g.steps[n - 1]) throw new Fail(`${g.app.name} has steps 1 to ${g.steps.length}.`, 2);
  if (f.json) return print(JSON.stringify(n ? g.steps[n - 1] : g.steps, null, 2));
  if (!n) return print(stepList(g));
  const s = g.steps[n - 1];
  print([`Step ${n} of ${g.steps.length}: ${s.title}`, ...stepBody(g, n - 1), ...(s.agentPrompt ? ["", `Prompt: ${s.agentPrompt}`] : []), "", n < g.steps.length ? `Next: authready steps ${g.slug} ${n + 1}` : "This is the last step."]);
}

async function main() {
  const [cmd = "", ...rest] = args;
  if (f.version) return print(pkg.version);
  if (f.help || cmd === "help") return print(HELP);
  if (!cmd) {
    if (full()) return app();
    return print(HELP);
  }
  if (cmd === "agent") return agent();
  if (cmd === "me") {
    const [d, ...n] = rest, y = { name: n.join(" ").trim() || yours().name, domain: d ? readDomain(d) : yours().domain };
    if (d && !y.domain) throw new Fail("Add a domain, such as: authready me acme.com \"Acme AI\"", 2);
    if (d || f.domain || f.name) remember(y);
    return print(f.json ? JSON.stringify(y, null, 2) : y.domain || y.name ? `Domain: ${y.domain || "not set"}\nApp name: ${y.name || "not set"}` : "Nothing saved yet. Add it with: authready me acme.com \"Acme AI\"");
  }
  if (cmd === "search") {
    const hits = search(need(rest.join(" "), "Add a name to search for, such as: authready search notion"), f.json ? 50 : 12);
    if (f.json) return print(JSON.stringify(hits, null, 2));
    if (!hits.length) return print("Not in Composio's OAuth catalogue. You can still run: authready guide <app>");
    return print(hits.map((h) => `${pad(h.name, 34)}${h.auth === "managed" ? blue(pad("managed by Composio", 21)) : pad("bring your own app", 21)}${grey(h.toolkit)}`));
  }
  if (cmd === "prep") { const [app = "", item] = rest; return prep(mine(await find(need(app, "Add an app, such as: authready prep slack"))), item); }
  if (cmd === "steps") return steps(rest);
  if (cmd === "stuck") { const [app = "", ...msg] = rest; return stuck(need(app, 'Add an app and a message, such as: authready stuck slack "invalid_redirect_uri"'), msg.join(" ")); }
  if (cmd !== "guide") {
    const wrong = notCommand(args);
    if (wrong) throw new Fail(wrong, 2);
  }
  return guide(need((cmd === "guide" ? rest : args).join(" "), "Add an app, such as: authready guide slack"));
}

guard();
process.on("exit", leave);
main().then(() => { process.exitCode ||= 0; }, (e: Error) => {
  leave();
  const known = e instanceof Fail, code = known ? e.code : 1, options = known ? (e.extra.options as { query: string; about: string }[] | undefined) : undefined;
  if (f.json) print(JSON.stringify({ error: e.message, code, ...(known ? e.extra : {}) }, null, 2));
  else console.error([`${io.pretty ? `\n  ${red("✕")} ` : "Error: "}${e.message}`, ...(options || []).map((o) => `  ${amber(JSON.stringify(o.query))}  ${dim(o.about)}`), ...(known && e.extra.researchAnyway ? [`Or research it as typed: ${e.extra.researchAnyway}`] : [])].join("\n"));
  process.exitCode = code;
});
