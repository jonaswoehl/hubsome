import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import type { ResourceBase, ResourceIdentifier, SessionId } from "@src/types/index.js";

import { verifyAuthenticationResponse } from "@simplewebauthn/server";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";

/**
 * validates if the WebAuthn assertion for a signin via passkey is valid and updates the session store
 */
export default async function (
    sessionId: SessionId,
    challenge: string,
    credential: AuthenticationResponseJSON
): Promise<{
    issuer: ResourceBase;
    resource: ResourceIdentifier;
}> {
    const tokenData = await database.token.data.getByToken(challenge);
    if (!tokenData || tokenData.type !== "webauthn_signin") {
        throw new shared.status.Status(403, "invalid or expired challenge");
    }
    const passkeyData = await database.passkey.data.getByCredentialId(credential.id);
    if (!passkeyData || passkeyData.resource !== "user") {
        throw new shared.status.Status(403, "passkey not found");
    }
    const { resource_uuid: uuid } = passkeyData;
    const userData = await database.user.data.get(uuid);
    if (!userData?.active) {
        throw new shared.status.Status(403, "resource is inactive");
    }
    const { rpID, origin } = session.webauthn.getRelyingParty();
    const verification = await verifyAuthenticationResponse({
        response: credential,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        credential: {
            ...database.passkey.shared.toDescriptor(passkeyData),
            publicKey: Buffer.from(passkeyData.public_key, "base64url"),
            counter: passkeyData.counter
        }
    });
    await database.token.data.destroy("user", challenge);
    if (!verification.verified) {
        throw new shared.status.Status(403, "passkey verification failed");
    }
    await database.passkey.data.updateCounter(
        passkeyData.credential_id,
        verification.authenticationInfo.newCounter
    );
    await database.event.data.create({
        resource: "user",
        resource_uuid: uuid,
        event: "signin"
    });
    core.cache.session.clearBySession(sessionId);
    session.registry.register(sessionId, "user", uuid);
    const issuer = core.cache.core.get<ResourceBase>("user")?.find(item => item.uuid === uuid);
    if (!issuer) {
        throw `can not find user with uuid ${uuid}`;
    }
    return {
        issuer,
        resource: "user"
    };
}
