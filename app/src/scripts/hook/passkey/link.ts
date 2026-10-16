import type { PasskeyRaw, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";

/**
 * lets another account of the same person sign in with a passkey it already has, e.g. the user of the
 * backend with the passkey of the member - it is the same key pair, stored for one more holder, so the
 * person picks one passkey wherever they sign in.
 *
 * whoever holds the passkey can sign in to both accounts afterwards, so it is only to be linked to an
 * account that belongs to the same person. deleting it for one holder leaves it for the other
 */
export default async function (
    passkeyUuid: ResourceUUID,
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<Omit<PasskeyRaw, "public_key">> {
    // throws for anything that can not hold a passkey
    session.webauthn.getHolder(resource, resourceUuid);
    const passkeyData = await database.passkey.data.get(passkeyUuid);
    if (!passkeyData) {
        throw `passkey with uuid ${passkeyUuid} not found`;
    }
    if (passkeyData.resource === resource && passkeyData.resource_uuid === resourceUuid) {
        throw "a passkey can not be linked to the account that already holds it";
    }
    const uuid = await database.passkey.data.create({
        resource,
        resource_uuid: resourceUuid,
        credential_id: passkeyData.credential_id,
        public_key: passkeyData.public_key,
        counter: passkeyData.counter,
        device_type: passkeyData.device_type,
        backed_up: passkeyData.backed_up,
        transports: passkeyData.transports,
        name: passkeyData.name
    });
    const linked = await database.passkey.data.get(uuid);
    if (!linked) {
        throw `can not find passkey with uuid ${uuid}`;
    }
    const { public_key, ...passkey } = linked;
    return passkey;
}
