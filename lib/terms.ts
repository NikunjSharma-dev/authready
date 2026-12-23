import type { Guide } from "./schema";

type Term = { word: string; means: string; find?: RegExp };
/** Plain-English meanings. The first four apply to every guide. The others show only when a guide uses the word. */
export const TERMS: Term[] = [
  { word: "OAuth app", means: "Your product's registration with a provider. People see its name when they press Allow." },
  { word: "Client ID and client secret", means: "The username and password of your OAuth app. The ID can be public. The secret stays on your server." },
  { word: "Redirect URL", means: "Where the provider sends people after they press Allow. Also called a callback URL. It has to match what you registered exactly." },
  { word: "Scope", means: "One permission, such as reading messages. The scopes you ask for often decide whether you need a review." },
  { word: "PKCE", find: /\bPKCE\b/, means: "A one-time code that proves the app finishing a login is the one that started it. Most OAuth libraries handle it for you. Say \"pixie\"." },
  { word: "Manifest", find: /\bmanifests?\b/i, means: "A text file with all your app's settings. You paste it in once instead of filling in many screens." },
  { word: "Access token", find: /\baccess tokens?\b/i, means: "The key your server uses to call the API for one person. It usually expires." },
  { word: "Refresh token", find: /\brefresh tokens?\b/i, means: "A longer-lasting key that gets a new access token, so people do not have to connect again." },
  { word: "Consent screen", find: /\bconsent screen\b/i, means: "The page where a person sees what your app wants and presses Allow." },
  { word: "Restricted or sensitive scope", find: /\b(restricted|sensitive)\b[^.]{0,20}\bscopes?\b|\bscopes?\b[^.]{0,30}\b(restricted|sensitive)\b/i, means: "A permission to private data. Asking for one usually means more checks before launch." },
  { word: "Sandbox", find: /\bsandbox\b/i, means: "A test copy of the service with made-up data." },
  { word: "Webhook", find: /\bwebhooks?\b/i, means: "A message the provider sends to your server when something happens." },
  { word: "CASA assessment", find: /\bCASA\b/, means: "A security check by an outside company. Google can require it for apps that read private data." },
  { word: "Client metadata document (CIMD)", find: /\bCIMD\b|client metadata document/i, means: "A small public file that describes your app. Some providers read it instead of asking you to register." },
  { word: "Dynamic client registration (DCR)", find: /\bDCR\b|dynamic client registration/i, means: "Registering an OAuth app with one API call instead of a web form." },
];

/** The words a reader of this guide will meet. Quotes and sources are left out, because they are folded away. */
export function termsFor(g: Guide): Term[] {
  const text = JSON.stringify([g.headline, g.startHere, g.needOwnApp, g.wait, g.beforeApproval, g.scopeTiers, g.automation, g.prerequisites, g.steps, g.approvalChecklist, g.gotchas, g.blockers], (k, v) => (k === "evidence" ? undefined : v));
  return TERMS.filter((t) => !t.find || t.find.test(text));
}
