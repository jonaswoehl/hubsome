import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import type { PasskeyRaw, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import { verifyRegistrationResponse } from "@simplewebauthn/server";

import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";

/**
 * verifies the WebAuthn attestation response and stores the resulting passkey for an already
 * authenticated user, member or of a custom resource built on the member template
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    challenge: string,
    credential: RegistrationResponseJSON,
    name?: string | null
): Promise<PasskeyRaw> {
    // throws for anything that can not hold a passkey
    session.webauthn.getHolder(resource, resourceUuid);
    const tokenData = await database.token.data.getValid(challenge, "webauthn_registration");
    if (!tokenData) {
        throw new shared.status.Status(403, "invalid or expired challenge");
    }
    if (tokenData.resource !== resource || tokenData.resource_uuid !== resourceUuid) {
        throw new shared.status.Status(403, `provided passkey challenge does not match provided ${resource}`);
    }
    const { rpID, origin } = session.webauthn.getRelyingParty();
    const verification = await verifyRegistrationResponse({
        response: credential,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID
    });
    await database.token.data.destroy(resource, challenge);
    if (!verification.verified || !verification.registrationInfo) {
        throw new shared.status.Status(403, "passkey verification failed");
    }
    const { registrationInfo } = verification;
    const passkeyUuid = await database.passkey.data.create({
        resource,
        resource_uuid: resourceUuid,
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
