import { NextRequest } from "next/server";

import { getConfig } from "@/lib/env";
import { createPkcePair, createRandomToken } from "@/lib/oauth";
import { getSession } from "@/lib/session";
import { sealJsonPayload } from "@/lib/session/store";
import { createClients } from "@/lib/sdk";
import { getCallbackUrl, withSessionRedirect } from "@/lib/route-helpers";

export const dynamic = "force-dynamic";
const OAUTH_STATE_COOKIE = "qf.oauth";

export async function GET(request: NextRequest) {
  const config = getConfig();
  const sessionContext = await getSession(request);
  const { publicClient } = await createClients(sessionContext.session);

  const { challenge, verifier } = createPkcePair();
  const nonce = createRandomToken(24);
  const state = createRandomToken(24);

  const oauthState = {
    codeVerifier: verifier,
    nonce,
    state,
  };

  sessionContext.session.oauth = oauthState;

  const authorizeUrl = publicClient.oauth2.v1.authorizeUrl({
    client_id: config.clientId,
    code_challenge: challenge,
    code_challenge_method: "S256",
    nonce,
    redirect_uri: getCallbackUrl(),
    response_type: "code",
    scope: config.scopes,
    state,
  });

  const response = await withSessionRedirect(sessionContext, authorizeUrl);
  response.cookies.set({
    httpOnly: true,
    maxAge: 600,
    name: OAUTH_STATE_COOKIE,
    path: "/",
    sameSite: "lax",
    secure: config.isProduction,
    value: sealJsonPayload(oauthState, config.sessionSecret),
  });
  return response;
}
