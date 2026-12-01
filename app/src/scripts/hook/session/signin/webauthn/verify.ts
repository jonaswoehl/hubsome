import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import type {
    BrowserEnvironment,
    MemberTemplate,
    ResourceIdentifier,
    SessionId,
    User
} from "@src/types/index.js";

import { verifyAuthenticationResponse } from "@simplewebauthn/server";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";
import webhook from "@src/scripts/webhook/index.js";
import { isBusinessActive } from "@src/scripts/session/member-template.js";

/**
 * validates if the WebAuthn assertion for a signin via passkey is valid and updates the session store
 */
export default async function (
    sessionId: SessionId,
    challenge: string,
    credential: AuthenticationResponseJSON
): Promise<{
    issuer: MemberTemplate | User;
    resource: ResourceIdentifier;
    target: BrowserEnvironment;
}> {
    const tokenData = await database.token.data.getValid(challenge, "webauthn_signin");
    if (!tokenData) {
        throw new shared.status.Status(403, "invalid or expired challenge");
    }
    // the target was fixed when the challenge was requested, see hook `session/signin/webauthn/options`
    const target: BrowserEnvironment = tokenData.resource === "user" ? "backend" : "frontend";
    // a passkey may be held by several accounts of one person, the target says which one signs in
    const passkeyData = await database.passkey.data.getByCredentialId(
        credential.id,
        session.webauthn.getResourceValid(target)
    );
    if (!passkeyData) {
        throw new shared.status.Status(403, "passkey not found");
    }
    const { resource, resource_uuid: uuid } = passkeyData;
    const issuer = session.webauthn.getHolder(resource, uuid);
    if (!issuer.active || !isBusinessActive(resource, issuer)) {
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
    await database.token.data.destroy(tokenData.resource, challenge);
    if (!verification.verified) {
        throw new shared.status.Status(403, "passkey verification failed");
    }
    await database.passkey.data.updateCounter(
        passkeyData.credential_id,
        verification.authenticationInfo.newCounter
    );
    const eventUuid = await database.event.data.create({
        resource,
        resource_uuid: uuid,
        event: "signin"
    });
    webhook.dispatch.dispatchEventByUuid(eventUuid);
    core.cache.session.clearBySession(sessionId);
    session.registry.register(sessionId, resource, uuid);
    return {
        issuer,
        resource,
        target
    };
}
