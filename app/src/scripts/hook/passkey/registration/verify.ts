import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import type { PasskeyRaw, ResourceUUID } from "@src/types/index.js";

import { verifyRegistrationResponse } from "@simplewebauthn/server";

import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";

/**
 * verifies the WebAuthn attestation response and stores the resulting passkey for an already authenticated backend user
 */
export default async function (
    userUuid: ResourceUUID,
    challenge: string,
    credential: RegistrationResponseJSON,
    name?: string | null
): Promise<PasskeyRaw> {
    const tokenData = await database.token.data.getByToken(challenge);
    if (!tokenData || tokenData.type !== "webauthn_registration") {
        throw new shared.status.Status(403, "invalid or expired challenge");
    }
    if (tokenData.resource !== "user" || tokenData.resource_uuid !== userUuid) {
        throw new shared.status.Status(403, "provided passkey challenge does not match provided user")
    }
    const { rpID, origin } = session.webauthn.getRelyingParty();
    const verification = await verifyRegistrationResponse({
        response: credential,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID
    });
    await database.token.data.destroy("user", challenge);
    if (!verification.verified || !verification.registrationInfo) {
        throw new shared.status.Status(403, "passkey verification failed");
    }
    const { registrationInfo } = verification;
    const passkeyUuid = await database.passkey.data.create({
        resource: "user",
        resource_uuid: userUuid,
        credential_id: registrationInfo.credential.id,
        public_key: Buffer.from(registrationInfo.credential.publicKey).toString(
            "base64url"
        ),
        counter: registrationInfo.credential.counter,
        device_type: registrationInfo.credentialDeviceType,
        backed_up: registrationInfo.credentialBackedUp,
        transports: registrationInfo.credential.transports ?? null,
        name: name?.trim() || null
    });
    const passkeyData = await database.passkey.data.get(passkeyUuid);
    if (!passkeyData) {
        throw `can not find passkey with uuid ${passkeyUuid}`;
    }
    return passkeyData;
}
