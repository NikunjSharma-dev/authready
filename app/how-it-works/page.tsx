import type { Metadata } from "next";

export const metadata: Metadata = { title: "How it works" };
const labels = [
  ["Tested", "tested", "The agent sent a request to the live service today and saw the result. These are public endpoint checks, not a completed setup."],
  ["Documented", "documented", "The provider's own site says it, and the quoted words were found on that page."],
  ["Reported", "reported", "A developer, forum or third-party site says it. It may be old or specific to one case."],
  ["Unverified", "unverified", "The agent wrote it, but no source survived checking. Confirm it yourself."],
];
const stages = [
  ["Identify the app", "If a name could mean several products, it asks you."],
  ["Read and probe", "It searches official docs and developer forums, and fetches the public OAuth metadata, including whether an app can skip console registration (CIMD, dynamic client registration and RFC 9728 documents). Code also picks out official sentences about manifests and command line tools, because small models overlook them."],
  ["Look for gaps", "The agent lists what is still unanswered, then picks the next pages and searches."],
  ["Try the endpoints", "It sends a made-up client ID to the authorize and token URLs, and opens the console to find where a person must sign in."],
  ["Write", "Every claim must carry words copied from a source."],
  ["Check", "Code confirms the words are on the page. A second pass compares each claim with its quote and corrects or downgrades it. Code also stops the agent from claiming work behind a sign-in, and keeps the provider's waiting time apart from what developers report. The guide shows what changed."],
];
export default function Page() {
  return (
    <main className="wrap band" style={{ maxWidth: 860 }}>
      <h1 style={{ fontSize: "clamp(34px, 5vw, 48px)" }}>How a guide is made</h1>
      <p style={{ fontSize: 19, margin: "16px 0 36px" }}>A provider OAuth app is the registration that lets your product ask users for access to their account. You create it once. Each user then connects through it. The slow part is often the provider&apos;s review, so that is what these guides focus on.</p>
      <h2>What the agent does</h2>
      <ol className="list">{stages.map(([a, b]) => <li key={a}><b>{a}.</b> {b}</li>)}</ol>
      <h2 style={{ marginTop: 48 }}>What the labels mean</h2>
      <ul className="list">{labels.map(([n, c, t]) => <li key={n}><span className={`ev ${c}`} style={{ marginLeft: 0, marginRight: 10 }}><b className="chip">{n}</b></span>{t}</li>)}</ul>
      <h2 style={{ marginTop: 48 }}>Where Composio fits</h2>
      <p>AuthReady covers the part before a connection exists: the provider&apos;s console, the review and the wait. Composio covers what comes after: the sign-in, the tokens and the refreshes. Each guide says whether Composio already runs a shared app you can launch on, then gives you the callback URL and the code to plug in your own. We follow Composio&apos;s published docs and type-check the TypeScript against its SDK, but have not run it with a real app. We never ask for keys.</p>
      <h2 id="cli" style={{ marginTop: 48 }}>In your terminal</h2>
      <p>The command line tool opens the same guides, runs the same live research and prints the same config and code. In a terminal it draws the timeline. When its output is piped, as it is for a coding agent, it switches to plain Markdown or JSON. It has no dependencies and never asks for a key.</p>
      <h2 style={{ marginTop: 48 }}>When you get stuck</h2>
      <p>Every guide has a box for the error or reviewer email you got. The agent researches that exact message, checks its quotes the same way, and drafts a reply if a reviewer wrote to you. We hide email addresses and likely keys first and save nothing you paste.</p>
      <h2 style={{ marginTop: 48 }}>Limits</h2>
      <ul className="list">
        <li>Difficulty and hands-on time are our estimates. Waiting times appear only when a source gives a number.</li>
        <li>The agent never signs in, creates accounts, registers clients or submits a review. Screens behind a login come from docs.</li>
        <li>A matching quote shows the words exist. It does not prove the provider still works that way.</li>
        <li>For the ready guides, key numbers were compared again with the provider&apos;s pages outside the agent run. Guides made live skip that step.</li>
      </ul>
    </main>
  );
}
