import { z } from "zod";

/** Evidence as the model writes it: a source id plus words copied from that source. */
const evidence = z.object({
  source: z.string().describe("Source id such as S3 or T1"),
  quote: z.string().describe("Exact words copied from that source, 5 to 40 words, no edits"),
});

const claim = z.object({
  text: z.string().describe("One plain sentence a developer can act on"),
  evidence: z.array(evidence).describe("Empty if no source supports it"),
});

export const draftSchema = z.object({
  headline: z.string().describe("The answer in one sentence of at most 25 words: how hard, how long, what decides it"),
  startHere: z.string().describe("The single first action to take today, one sentence"),
  needOwnApp: claim.describe("One or two sentences: who needs their own OAuth app for this provider, and who can use an easier route such as an API key or internal app"),
  difficulty: z.object({
    testing: z.number().int().min(1).max(5).describe("1 trivial to 5 gated: getting a first test user connected"),
    launch: z.number().int().min(1).max(5).describe("1 trivial to 5 gated: letting any customer connect"),
    reasons: z.array(z.string()).describe("2 to 4 short phrases that drive the launch rating"),
  }),
  handsOn: z.object({ minMinutes: z.number(), maxMinutes: z.number() }).describe("Estimated active work to launch, excluding waiting"),
  wait: z.object({
    kind: z.enum(["none", "review", "partner", "unknown"]),
    minDays: z.number().nullable().describe("Days for the approval that lets any customer connect. Never sandbox access, support replies or directory listing. Null unless a source gives a number"),
    maxDays: z.number().nullable().describe("Same rule as minDays"),
    documented: claim.nullable().describe("What the provider says about review time"),
    reported: claim.nullable().describe("What developers report, from third-party or forum sources"),
  }),
  beforeApproval: claim.describe("What works before approval: test users, caps, warnings, or that no approval is needed"),
  consoleUrl: z.string().nullable().describe("URL where the OAuth app is created"),
  prerequisites: z.array(claim.extend({ blocker: z.boolean().describe("True if it can stop a small team outright") })),
  steps: z.array(
    z.object({
      title: z.string(),
      phase: z.enum(["create", "configure", "test", "approve", "maintain"]),
      owner: z.enum(["agent", "together", "you", "provider"]).describe(
        "agent: finishes alone. together: agent prepares, human clicks or signs in. you: human only. provider: waiting on them",
      ),
      ownerWhy: z.string().describe("Why this owner, at most 12 words"),
      minutes: z.number().describe("Active minutes, 0 for provider waits"),
      detail: z.string().describe("Exactly what to do, 1 to 4 sentences, naming real menus and fields from the sources"),
      values: z.array(z.object({ label: z.string(), value: z.string() })).describe("Values to paste: URLs, scopes. Use YOUR_ placeholders"),
      agentPrompt: z.string().nullable().describe("Prompt for a coding agent, only when owner is agent or together"),
      evidence: z.array(evidence),
    }),
  ),
  approvalChecklist: z.array(claim).describe("What reviewers ask for. Empty if there is no review"),
  gotchas: z.array(claim).describe("Token lifetime, redirect rules, rate limits, scope traps"),
  blockers: z.array(z.object({ symptom: z.string(), fix: z.string(), evidence: z.array(evidence) })),
  unknowns: z.array(z.object({ question: z.string(), howToFindOut: z.string() })),
});

export type Draft = z.infer<typeof draftSchema>;
export type Evidence = z.infer<typeof evidence>;
export type Label = "tested" | "documented" | "reported" | "unverified";

export type Source = {
  id: string;
  kind: "official" | "community" | "test";
  title: string;
  url: string;
  fetchedAt: string;
};

export type LogEntry = { kind: "corrected" | "unverified"; before: string; after?: string; why: string };

export type Guide = Draft & {
  slug: string;
  app: { name: string; domain: string; about: string };
  composio: { status: "managed" | "own" | "absent"; toolkit?: string };
  origin: "library" | "live";
  createdAt: string;
  model: string;
  seconds: number;
  sources: Source[];
  tests: { id: string; name: string; result: string; pass: boolean | null }[];
  /** Evidence label per claim path, e.g. "steps.2" */
  labels: Record<string, Label>;
  checkLog: LogEntry[];
  review?: { date: string; notes: string[] };
};

export type RunEvent =
  | { t: "step"; id: string; text: string; state: "run" | "done" | "warn" }
  | { t: "app"; name: string; domain: string; about: string }
  | { t: "source"; source: Source }
  | { t: "test"; name: string; result: string; pass: boolean | null }
  | { t: "partial"; draft: unknown }
  | { t: "done"; slug: string }
  | { t: "choose"; options: { name: string; domain: string; about: string }[] }
  | { t: "error"; text: string };
