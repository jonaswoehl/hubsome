import type { PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/server";
import type { BrowserEnvironment, Setting } from "@src/types/index.js";

import { generateAuthenticationOptions } from "@simplewebauthn/server";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";

/** time window in minutes */
export const passkeyChallengeWindow = 2;

/**
 * generates the WebAuthn authentication options (challenge) for the signin via passkey
 */
export default async function (
    /** the backend only accepts passkeys of users, the frontend those of members and of custom resources built on the member template */
    target: BrowserEnvironment
): Promise<PublicKeyCredentialRequestOptionsJSON> {
    if (
        target === "frontend" &&
        !core.cache.core.get<Setting>("setting").core.access.frontend.member.active
    ) {
        throw new shared.status.Status(403, "frontend access is disabled");
    }
    const { rpID } = session.webauthn.getRelyingParty();
    // no allowCredentials on purpose as the browser/OS resolves the matching discoverable passkey(s) for this rpID and lets the user pick one
    const options = await generateAuthenticationOptions({
        rpID,
        userVerification: "preferred"
    });
    await database.token.data.create({
        // binds the challenge to its target, so a challenge requested for the frontend can not be redeemed with a passkey of a user and vice versa
        resource: session.webauthn.getChallengeResource(target),
        /**
         * the resource_uuid a signin challenge is stored under before the actual issuer is known
         * (passkeys are registered as discoverable/resident credentials, so the browser/OS shows
         * a picker without the issuer having to type their email address first)
         */
        resource_uuid: "discoverable",
        type: "webauthn_signin",
        token: options.challenge,
        expires_at: shared.token.getExpiryDate(new Date(), passkeyChallengeWindow)
    });
    return options;
}
