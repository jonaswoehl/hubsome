import type { PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/server";

import { generateAuthenticationOptions } from "@simplewebauthn/server";

import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";

/** time window in minutes */
export const passkeyChallengeWindow = 2;

/**
 * generates the WebAuthn authentication options (challenge) for the signin via passkey
 */
export default async function (): Promise<PublicKeyCredentialRequestOptionsJSON> {
    const { rpID } = session.webauthn.getRelyingParty();
    // no allowCredentials on purpose as the browser/OS resolves the matching discoverable passkey(s) for this rpID and lets the user pick one
    const options = await generateAuthenticationOptions({
        rpID,
        userVerification: "preferred"
    });
    await database.token.data.create({
        resource: "user",
        /**
         * the resource_uuid a signin challenge is stored under before the actual user is known
         * (passkeys are registered as discoverable/resident credentials, so the browser/OS shows
         * a picker without the user having to type their email address first)
         */
        resource_uuid: "discoverable",
        type: "webauthn_signin",
        token: options.challenge,
        expires_at: shared.token.getExpiryDate(new Date(), passkeyChallengeWindow)
    });
    return options;
}
