import { NextRequest } from "next/server";

import { getConfig } from "@/lib/env";
import { getSession, rotateSession } from "@/lib/session";
import { unsealJsonPayload } from "@/lib/session/store";
import { createClients } from "@/lib/sdk";
import { getAppUrl, getCallbackUrl, withSessionRedirect } from "@/lib/route-helpers";

export const dynamic = "force-dynamic";
const OAUTH_STATE_COOKIE = "qf.oauth";

const setFlashError = (
  message: string,
  session: Awaited<ReturnType<typeof getSession>>["session"],
) => {
  session.authError = message;
  session.oauth = null;
};

export async function GET(request: NextRequest) {
  const config = getConfig();
  const sessionContext = await getSession(request);
  const params = request.nextUrl.searchParams;
  const homeUrl = getAppUrl("/");

  const error = params.get("error");
  const code = params.get("code");
  const state = params.get("state");
  const oauthCookie = unsealJsonPayload<{
    codeVerifier: string;
    nonce: string;
    state: string;
  }>(request.cookies.get(OAUTH_STATE_COOKIE)?.value, config.sessionSecret);
  const oauth = sessionContext.session.oauth ?? oauthCookie;

  if (!oauth && !error && !code) {
    return withSessionRedirect(sessionContext, homeUrl);
  }

  if (error) {
    setFlashError(
      `OAuth2 provider returned ${error}: ${params.get("error_description") ?? "Unknown error."}`,
      sessionContext.session,
    );
    const response = await withSessionRedirect(sessionContext, homeUrl);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    return response;
  }

  if (!code) {
    setFlashError("No authorization code was returned.", sessionContext.session);
    const response = await withSessionRedirect(sessionContext, homeUrl);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    return response;
  }

  if (!oauth?.state || state !== oauth.state) {
    setFlashError("OAuth2 state check failed.", sessionContext.session);
    const response = await withSessionRedirect(sessionContext, homeUrl);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    return response;
  }

  try {
    const { serverClient } = await createClients(sessionContext.session);

    await serverClient.oauth2.v1.exchangeCode({
      code,
      codeVerifier: oauth.codeVerifier,
      redirectUri: getCallbackUrl(),
    });

    sessionContext.session.oauth = null;
    rotateSession(sessionContext);
    const response = await withSessionRedirect(sessionContext, homeUrl);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    return response;
  } catch (err) {
    const httpErr = err as {
      message?: string;
      payload?: { error?: unknown; error_description?: unknown };
    };
    const oauthError =
      typeof httpErr.payload?.error === "string" ? httpErr.payload.error : null;
    const oauthDescription =
      typeof httpErr.payload?.error_description === "string"
        ? httpErr.payload.error_description
        : null;
    const detail = [httpErr.message || String(err), oauthError, oauthDescription]
      .filter(Boolean)
      .join(" · ");

    setFlashError(`Code exchange failed: ${detail}`, sessionContext.session);
    const response = await withSessionRedirect(sessionContext, homeUrl);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    return response;
  }
}
