import type { ResourceIdentifier, ResourceUUID, TwoFactorRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

/** 
 * the second factor of an account, set up or still waiting for its first code 
 */
export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<TwoFactorRaw | null> {
    const result = await connection.query<TwoFactorRaw>(
        "SELECT * FROM two_factor WHERE resource = $1 AND resource_uuid = $2 LIMIT 1",
        [resource, resourceUuid]
    );
    return result.rows.at(0) ?? null;
}

/** 
 * whether an account has a confirmed second factor
 */
export async function isActive(resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<boolean> {
    const result = await connection.query(
        "SELECT 1 FROM two_factor WHERE resource = $1 AND resource_uuid = $2 AND active = true LIMIT 1",
        [resource, resourceUuid]
    );
    return result.rows.length > 0;
}

/**
 * starts a setup anew - a former one of the account goes, confirmed or not. the secret is passed encrypted
 */
export async function create(resource: ResourceIdentifier, resourceUuid: ResourceUUID, secretEncrypted: string): Promise<ResourceUUID> {
    const uuid = shared.uuid.create();
    await removeByResource(resource, resourceUuid);
    await connection.query(
        "INSERT INTO two_factor (uuid, resource, resource_uuid, secret, active) VALUES ($1, $2, $3, $4, false)",
        [uuid, resource, resourceUuid, secretEncrypted]
    );
    return uuid;
}

/** 
 * the first code fit - the factor counts from now on, with its recovery codes 
 */
export async function activate(uuid: ResourceUUID, step: number, recoveryHash: string[]): Promise<void> {
    await connection.query(
        "UPDATE two_factor SET active = true, last_step = $2, recovery_code = $3, confirmed_at = NOW(), last_used_at = NOW() WHERE uuid = $1",
        [uuid, step, JSON.stringify(recoveryHash)]
    );
}

/**
 * takes the code of a time step - only when no later or equal step was taken before, so a code can not be used twice,
 * not even by two requests at the same time
 * @returns whether the step was taken
 */
export async function takeStep(uuid: ResourceUUID, step: number): Promise<boolean> {
    const result = await connection.query(
        "UPDATE two_factor SET last_step = $2, last_used_at = NOW() WHERE uuid = $1 AND active = true AND (last_step IS NULL OR last_step < $2)",
        [uuid, step]
    );
    return (result.rowCount ?? 0) > 0;
}

/**
 * takes a recovery code by its hash - gone afterwards, also when two requests come at the same time
 * @returns whether the code was there
 */
export async function takeRecoveryCode(uuid: ResourceUUID, hash: string): Promise<boolean> {
    const result = await connection.query(
        "UPDATE two_factor SET recovery_code = recovery_code - $2::text, last_used_at = NOW() WHERE uuid = $1 AND active = true AND recovery_code ? $2::text",
        [uuid, hash]
    );
    return (result.rowCount ?? 0) > 0;
}

/** 
 * new recovery codes - the former ones stop working 
 */
export async function updateRecoveryCode(uuid: ResourceUUID, recoveryHash: string[]): Promise<void> {
    await connection.query("UPDATE two_factor SET recovery_code = $2 WHERE uuid = $1", [uuid, JSON.stringify(recoveryHash)]);
}

/**
 *  
 */
export async function removeByResource(resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM two_factor WHERE resource = $1 AND resource_uuid = $2", [resource, resourceUuid]);
}
