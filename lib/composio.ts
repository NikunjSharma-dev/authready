import guides from "@/data/composio-guides.json";
import type { Guide } from "./schema";

/**
 * How a finished OAuth app plugs into Composio. The code follows these pages, read 23 Dec 2026:
 * https://docs.composio.dev/docs/authentication/programmatic-auth-configs
 * https://docs.composio.dev/docs/authentication/white-labeling-authentication
 * https://docs.composio.dev/docs/migration-guide/managed-to-own-app
 */
export const COMPOSIO_CALLBACK = "https://backend.composio.dev/api/v3/toolkits/auth/callback";
export const LEGACY_CALLBACK = "https://backend.composio.dev/api/v1/auth-apps/add";
export const FORWARD_URL = "https://YOUR_DOMAIN/oauth/provider-callback";
export const LINKS = {
  dashboard: "https://dashboard.composio.dev/~/project/auth-configs",
  code: "https://docs.composio.dev/docs/authentication/programmatic-auth-configs",
  callback: "https://docs.composio.dev/docs/authentication/white-labeling-authentication",
  move: "https://docs.composio.dev/docs/migration-guide/managed-to-own-app",
  catalogue: "https://docs.composio.dev/toolkits/managed-auth",
};

type G = Pick<Guide, "app" | "composio"> & Partial<Pick<Guide, "automation">>;
/** Composio's Google guides ask for a callback on your own domain if you will submit the app for verification. */
export const needsOwnCallback = (g: G) => /^(GMAIL|YOUTUBE|GOOGLE)/.test(g.composio.toolkit || "");

export function toolkit(g: G) {
  const id = g.composio?.status === "absent" ? undefined : g.composio?.toolkit;
  if (!id) return null;
  const slug = id.toLowerCase(), env = g.app.name.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(?=\d)/, "_").toUpperCase() || "APP";
  const guide = (guides as Record<string, string>)[id];
  return { id, slug, env, page: `https://docs.composio.dev/toolkits/${slug}`, guide: guide && `https://composio.dev/auth/${guide}` };
}
type Kit = NonNullable<ReturnType<typeof toolkit>>;
const word = (k: Kit) => (/^[a-z_]\w*$/.test(k.slug) ? k.slug : `'${k.slug}'`);

export const connectTs = (k: Kit, name: string, redirect: string) => `import { Composio } from '@composio/core';

const composio = new Composio(); // reads COMPOSIO_API_KEY

// Run once, then keep the ac_... ID.
const authConfig = await composio.authConfigs.create('${k.slug}', {
  type: 'use_custom_auth',
  authScheme: 'OAUTH2',
  name: ${JSON.stringify(name)},
  credentials: {
    client_id: process.env.${k.env}_CLIENT_ID!,
    client_secret: process.env.${k.env}_CLIENT_SECRET!,
    // Must be exactly the URL you registered with the provider.
    oauth_redirect_uri: ${JSON.stringify(redirect)},
  },
});

// Per user. Without authConfigs the session ignores your app.
const session = await composio.create('user_123', {
  authConfigs: { ${word(k)}: authConfig.id },
});
const request = await session.authorize('${k.slug}', {
  callbackUrl: 'https://YOUR_DOMAIN/connections/callback',
});
// Send the user's browser to request.redirectUrl`;

export const connectPy = (k: Kit, name: string, redirect: string) => `import os
from composio import Composio

composio = Composio()  # reads COMPOSIO_API_KEY

# Run once, then keep the ac_... ID.
auth_config = composio.auth_configs.create(
    toolkit="${k.slug}",
    options={
        "type": "use_custom_auth",
        "auth_scheme": "OAUTH2",
        "name": ${JSON.stringify(name)},
        "credentials": {
            "client_id": os.environ["${k.env}_CLIENT_ID"],
            "client_secret": os.environ["${k.env}_CLIENT_SECRET"],
            # Must be exactly the URL you registered with the provider.
            "oauth_redirect_uri": ${JSON.stringify(redirect)},
        },
    },
)

# Per user. Without auth_configs the session ignores your app.
session = composio.create(
    user_id="user_123",
    auth_configs={"${k.slug}": auth_config.id},
)
request = session.authorize(
    "${k.slug}",
    callback_url="https://YOUR_DOMAIN/connections/callback",
)
# Send the user's browser to request.redirect_url`;

/** Only for toolkits with a managed app: keeps connected users working while new ones use your app. */
export const switchTs = (k: Kit) => `import { Composio } from '@composio/core';

const composio = new Composio();
const OWN_APP = 'ac_your_own_config';
const MANAGED = 'ac_your_managed_config';

async function connected(userId: string, authConfigId: string) {
  const accounts = await composio.connectedAccounts.list({
    userIds: [userId],
    authConfigIds: [authConfigId],
    statuses: ['ACTIVE'],
  });
  return accounts.items.length > 0;
}

// Deploy once your app is approved. Nobody is cut off:
// users on the managed app stay there until they reconnect.
async function configFor(userId: string) {
  if (await connected(userId, OWN_APP)) return OWN_APP;
  if (await connected(userId, MANAGED)) return MANAGED;
  return OWN_APP;
}

const session = await composio.create('user_123', {
  authConfigs: { ${word(k)}: await configFor('user_123') },
});`;

/** The 302 Composio describes for providers that must see a callback on your domain. */
export const forwardRoute = `// app/oauth/provider-callback/route.ts (Next.js)
// Passes the provider's answer to Composio untouched. Do not log this route: the URL holds the code.
const COMPOSIO = '${COMPOSIO_CALLBACK}';

export function GET(request: Request) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: COMPOSIO + new URL(request.url).search,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}`;

/** Things that go wrong between the provider's console and Composio. */
export function handoffNotes(g: G) {
  return [
    `Set the redirect URL in both places yourself, because the two must match exactly. Some of Composio's toolkit pages, such as Slack's, still show an older callback (${LEGACY_CALLBACK}). If your auth config shows that one, register it instead.`,
    ...(needsOwnCallback(g) ? ["If you will submit this app for Google verification, register a callback on your own domain that forwards to Composio. Composio's own Google guides say so."] : []),
    ...(g.composio.toolkit === "SLACK" ? ["Composio has two shared Slack apps. Slack approved Standard, which gets higher rate limits but misses four new-message triggers. Legacy gets every trigger, but it is not approved and has lower limits. Use your own app if you need message triggers under your own name.", "Composio's Slack toolkit acts as the person who connects, so it needs user scopes. Our filled-in link adds bot scopes, which fit Composio's separate Slackbot toolkit (slackbot). To use the Slack toolkit, add your scopes under User Token Scopes too."] : []),
    ...(g.automation?.route === "cimd" ? ["Composio's documented setup takes a client ID and secret. We have not tried it with a metadata URL, so expect to register a normal app for this."] : []),
    "Creating the auth config is not enough. Your app is used only when a session gets its ID.",
    ...(g.composio.status === "managed" ? ["Until you switch, you share Composio's rate limits and can use only the scopes its app is set up for. A scope outside that set needs your own app first.", "Tokens do not move between apps. Each connected user reconnects once, and their triggers must be created again."] : []),
  ];
}
