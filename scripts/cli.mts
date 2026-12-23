/** Bundles the CLI into one file and packs it as public/cli.tgz, which npx can run by URL. */
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const dir = "cli/dist";
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
mkdirSync("public", { recursive: true });
await build({ entryPoints: ["cli/index.ts"], outfile: `${dir}/authready.mjs`, bundle: true, platform: "node", format: "esm", target: "node20", charset: "utf8", banner: { js: "#!/usr/bin/env node" }, alias: { "@": "." } });
for (const f of ["package.json", "README.md"]) cpSync(`cli/${f}`, `${dir}/${f}`);
const [{ filename }] = JSON.parse(execFileSync("npm", ["pack", "--json", "--ignore-scripts"], { cwd: dir, encoding: "utf8" }));
cpSync(`${dir}/${filename}`, "public/cli.tgz");
writeFileSync("public/cli.json", JSON.stringify({ version: JSON.parse(readFileSync("cli/package.json", "utf8")).version, sha256: createHash("sha256").update(readFileSync("public/cli.tgz")).digest("hex") }));
rmSync(`${dir}/${filename}`);
