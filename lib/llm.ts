import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { Output, parsePartialJson, streamText, type LanguageModel } from "ai";
import { z } from "zod";

/**
 * Three interchangeable engines:
 *  - Gemini directly, when GOOGLE_GENERATIVE_AI_API_KEY is set
 *  - a local CLI, when LOCAL_ENGINE=1 (used to build the library offline, never on Vercel)
 *  - Vercel AI Gateway, only when AI_GATEWAY_API_KEY is set, because it can cost money
 */
const googleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
export const engine = process.env.LOCAL_ENGINE === "1" && !process.env.VERCEL ? "local" : !googleKey && process.env.AI_GATEWAY_API_KEY ? "gateway" : "gemini";

const defaults = { local: "claude-sonnet-5-6", gemini: "gemini-3.5-flash-lite", gateway: "google/gemini-3.8-flash" };
export const modelName = process.env.MODEL || defaults[engine];
const fallbacks = (process.env.MODEL_FALLBACKS ?? (engine === "gemini" ? "gemini-3.1-flash-lite,gemini-3-flash-preview" : "")).split(",").filter(Boolean);

function pick(name: string): LanguageModel {
  return engine === "gemini" ? createGoogleGenerativeAI({ apiKey: googleKey })(name) : name;
}

async function local<T>(schema: z.ZodType<T>, system: string, prompt: string): Promise<T> {
  const { spawn } = await import("node:child_process");
  const { tmpdir } = await import("node:os");
  const json = JSON.stringify(z.toJSONSchema(schema, { target: "draft-7" }));
  const args = ["-p", "--model", modelName, "--output-format", "json", "--json-schema", json, "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--system-prompt", system, "--no-session-persistence"];
  const out = await new Promise<string>((ok, no) => {
    const p = spawn("claude", args, { cwd: tmpdir() });
    let o = "", e = "";
    p.stdout.on("data", (d) => (o += d));
    p.stderr.on("data", (d) => (e += d));
    p.on("error", no);
    p.on("close", (c) => (c === 0 ? ok(o) : no(new Error((e || o).slice(0, 300)))));
    p.stdin.end(prompt);
  });
  return schema.parse(JSON.parse(out).structured_output);
}

export async function ask<T>(opts: { schema: z.ZodType<T>; system: string; prompt: string; onPartial?: (p: unknown) => void }): Promise<T> {
  if (engine === "local") return local(opts.schema, opts.system, opts.prompt);
  let last: unknown;
  // Free models are often busy for a few seconds, so go round twice with a pause before giving up.
  const order = [modelName, ...fallbacks];
  for (const [n, name] of [...order, ...order].entries()) {
    if (n === order.length) await new Promise((r) => setTimeout(r, 6000));
    // Free tiers can queue a request for a minute, and small models sometimes loop.
    // Each attempt is bounded by first-token, between-token, length and total limits.
    const stop = new AbortController();
    const quit = (why: string) => stop.abort(new Error(why));
    const total = setTimeout(() => quit("attempt took too long"), 75_000);
    let stall = setTimeout(() => quit("no first token in time"), 25_000);
    try {
      let streamError: unknown;
      const r = streamText({
        model: pick(name),
        system: opts.system,
        prompt: opts.prompt,
        output: Output.object({ schema: opts.schema }),
        maxOutputTokens: 16_000,
        maxRetries: 0,
        abortSignal: stop.signal,
        onError: ({ error }) => void (streamError = error),
      });
      let text = "", at = Date.now();
      for await (const chunk of r.textStream) {
        clearTimeout(stall);
        stall = setTimeout(() => quit("stream stalled"), 20_000);
        text += chunk;
        if (text.length > 60_000) quit("reply too long");
        if (stop.signal.aborted) throw stop.signal.reason;
        if (opts.onPartial && Date.now() - at > 600) {
          const { value } = await parsePartialJson(text);
          if (value) opts.onPartial(value);
          at = Date.now();
        }
      }
      if (stop.signal.aborted) throw stop.signal.reason;
      if (streamError) throw streamError;
      return opts.schema.parse(JSON.parse(text));
    } catch (e) {
      last = e;
      console.error(`model ${name} failed:`, (e as Error).message?.slice(0, 200));
    } finally {
      clearTimeout(stall);
      clearTimeout(total);
    }
  }
  throw last;
}
