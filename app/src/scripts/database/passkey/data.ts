import type {
    PasskeyInsert,
    PasskeyRaw,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

/**
 * 
 */
export async function get(uuid: ResourceUUID): Promise<PasskeyRaw | null> {
    const result = await connection.query<PasskeyRaw>(
        "SELECT * FROM passkey WHERE uuid = $1",
        [uuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

/**
 * 
 */
export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<PasskeyRaw[]> {
    const result = await connection.query<PasskeyRaw>(
        "SELECT * FROM passkey WHERE resource = $1 AND resource_uuid = $2 ORDER BY created_at ASC",
        [resource, resourceUuid]
    );
    return result.rows;
}

/**
 * 
 */
export async function getByCredentialId(
    credentialId: string
): Promise<PasskeyRaw | null> {
    const result = await connection.query<PasskeyRaw>(
        "SELECT * FROM passkey WHERE credential_id = $1",
        [credentialId]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

/**
 * 
 */
export async function create(passkeyData: PasskeyInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        resource,
        resource_uuid,
        credential_id,
        public_key,
        counter,
        device_type,
        backed_up,
        transports = null,
        name = null
    } = passkeyData;
    await connection.query(
        "INSERT INTO passkey (uuid, resource, resource_uuid, credential_id, public_key, counter, device_type, backed_up, transports, name) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
        [
            uuid,
            resource,
            resource_uuid,
            credential_id,
            public_key,
            counter,
            device_type,
            backed_up,
            // pg encodes a plain JS array as a postgres array literal instead of JSON,
            // which the JSONB column then rejects ("invalid input syntax for type json")
            transports ? JSON.stringify(transports) : null,
            name
        ]
    );
    return uuid;
}

/**
 * 
 */
export async function updateCounter(
    credentialId: string,
    counter: number
): Promise<void> {
    await connection.query(
        "UPDATE passkey SET counter = $1, last_used_at = CURRENT_TIMESTAMP WHERE credential_id = $2",
        [counter, credentialId]
    );
}

/**
 * 
 */
export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM passkey WHERE uuid = $1", [uuid]);
}

/**
 * 
 */
export async function removeByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "DELETE FROM passkey WHERE resource = $1 AND resource_uuid = $2",
        [resource, resourceUuid]
    );
}
