// NOTE: no `import "server-only"` — that package isn't installed and adding it
// would be a new dependency. This module is only ever imported by route
// handlers / server code (it reads process.env secrets), which keeps it off the
// client bundle in practice.
import { PipedreamClient } from "@pipedream/sdk";
import { getPipedreamEnv } from "./env";

/**
 * Server-side Pipedream client (the "backend" SDK client).
 *
 * We target the SDK surface (camelCase: externalUserId, configuredProps, …)
 * rather than raw REST. The SDK owns the OAuth client-credentials exchange and
 * access-token refresh, so the client secret stays on the server.
 *
 * Every consumer-facing API call in this app funnels through here, so the
 * secret never has a path to the browser.
 */
let _client: PipedreamClient | null = null;

export function getServerClient(): PipedreamClient {
  if (_client) return _client;
  const env = getPipedreamEnv();
  _client = new PipedreamClient({
    clientId: env.clientId,
    clientSecret: env.clientSecret,
    projectId: env.projectId,
    // The SDK accepts the string form for the environment.
    projectEnvironment: env.projectEnvironment,
  });
  return _client;
}
