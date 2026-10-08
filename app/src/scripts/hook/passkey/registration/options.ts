import type { PublicKeyCredentialCreationOptionsJSON } from "@simplewebauthn/server";
import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import { generateRegistrationOptions } from "@simplewebauthn/server";

import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";

import { passkeyChallengeWindow } from "../../session/signin/webauthn/options.js";

/**
 * generates the WebAuthn registration options (challenge) so an already authenticated
 * user, member or of a custom resource built on the member template can enroll an additional passkey
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<PublicKeyCredentialCreationOptionsJSON> {
    const holderData = session.webauthn.getHolder(resource, resourceUuid);
    const passkeyList = await database.passkey.data.getByResource(
        resource,
        resourceUuid
    );
    const { rpID, rpName } = session.webauthn.getRelyingParty();
    const displayName = [holderData.first_name, holderData.last_name]
        .filter(Boolean)
        .join(" ");
    const options = await generateRegistrationOptions({
        rpID,
        rpName,
        userID: Buffer.from(resourceUuid),
        userName: holderData.email,
        userDisplayName: displayName || holderData.email,
        excludeCredentials: passkeyList.map(database.passkey.shared.toDescriptor),
        // require a resident/discoverable credential so the signin can happen without
        // asking for the email address first (the browser/OS shows a passkey picker)
        authenticatorSelection: {
            residentKey: "required",
            userVerification: "preferred"
        }
    });
    await database.token.data.create({
        resource,
        resource_uuid: resourceUuid,
        type: "webauthn_registration",
        token: options.challenge,
        expires_at: shared.token.getExpiryDate(new Date(), passkeyChallengeWindow)
    });
    return options;
}
