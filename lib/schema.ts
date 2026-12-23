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
    documented: claim.nullable().describe("Review time in the provider's own docs, including any first-response promise"),
    notice: claim.nullable().describe("A backlog or delay notice written by the provider, even when a developer quotes it in a forum post. Null if there is none"),
    reports: z.array(claim.extend({ when: z.string().nullable().describe("Month and year of the report if visible, such as May 2026, else null") })).describe("Up to 3 separate waits that individual developers describe, the longest one first. Name the number. Never a notice from the provider"),
  }),
  beforeApproval: claim.describe("What works before approval: test users, caps, warnings, or that no approval is needed"),
  scopeTiers: z.array(
    z.object({
      tier: z.string().describe("Short name, such as Sensitive or Unlisted app"),
      lets: z.string().describe("What the agent can do on this tier, at most 10 words"),
      scopes: z.array(z.string()).describe("1 to 4 exact scope or product names. Empty if the tier is about the app type"),
      needs: z.string().describe("What this tier triggers: review, assessment, limits and the wait if a source gives one"),
      evidence: z.array(evidence),
    }),
  ).describe("0 or 2 to 4 rows, easiest first. Only when sources show that the choice of scopes or app type changes the approval, wait or limits. Otherwise empty"),
  automation: z.object({
    route: z.enum(["cimd", "dcr", "manifest", "api_cli", "console_only"]).describe("How the main API's OAuth app can be created. manifest: a config file or prefilled link is imported. api_cli: an API or command line creates it. cimd: only if live discovery proves client_id_metadata_document_supported: true on the main API, or an official source explicitly documents Client ID Metadata Documents for it. dcr: open dynamic client registration (RFC 7591) for the main API, with the same proof. Support on an MCP server never counts. console_only: nothing else is documented"),
    summary: claim.describe("One or two sentences: what can be automated and where a person still has to act"),
    docUrl: z.string().nullable().describe("Official page that documents the route"),
    starterScopes: z.array(z.string()).describe("2 to 5 exact scope names from sources that suit a first test. Empty if none are named"),
  }),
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
      values: z.array(z.object({ label: z.string(), value: z.string() })).describe("Values to paste: URLs, scopes. Write the user's own addresses on https://YOUR_DOMAIN, such as https://YOUR_DOMAIN/oauth/callback. Use YOUR_ placeholders for anything else"),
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
  /** Present when the provider's docs ask for commas between scopes. The standard is a space. */
  automation: { scopeSeparator?: "," };
  model: string;
  seconds: number;
  sources: Source[];
  tests: { id: string; name: string; result: string; pass: boolean | null }[];
  /** Evidence label per claim path, e.g. "steps.2" */
  labels: Record<string, Label>;
  checkLog: LogEntry[];
  review?: { date: string; notes: string[] };
  /** Read from live metadata and the provider's docs. The mcp fields cover the MCP server only, never the main API. */
  discoveredMeta?: {
    authorizeUrl?: string; tokenUrl?: string; pkceMethods?: string[]; scopesSupported?: string[]; protectedResourceUrl?: string;
    cimdSupported?: boolean; registrationEndpoint?: string; mcpCimdSupported?: boolean; mcpRegistrationEndpoint?: string;
    /** Date of the live metadata check. Absent on guides made before it existed, where a missing field means "not checked". */
    checkedAt?: string;
  };
  /** A person followed the guide in the real console with a timer. */
  fieldTest?: { date: string; minutes: number; estimate: string; stoppedAt: string; worked: string[]; wrong: { found: string; fixed: string }[] };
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
