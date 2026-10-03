import type {
    ResourceIdentifier,
    ResourceUUID,
    TokenInsert,
    TokenRaw,
    TokenType
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function destroy(
    resource: ResourceIdentifier,
    token: string
): Promise<void> {
    await connection.query("DELETE FROM token WHERE resource = $1 AND token = $2", [
        resource,
        token
    ]);
}

export async function get(tokenUuid: ResourceUUID): Promise<TokenRaw | null> {
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE uuid = $1",
        [tokenUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByToken(token: string): Promise<TokenRaw | null> {
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE token = $1",
        [token]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

/**
 * get a token that is still valid for the given type
 */
export async function getValid(
    token: string,
    type: TokenType
): Promise<TokenRaw | null> {
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE token = $1 AND type = $2 AND (expires_at IS NULL OR expires_at > NOW())",
        [token, type]
    );
    return result.rows.at(0) ?? null;
}

/**
 * drops every token of a type for one resource
 */
export async function destroyByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    type: TokenType
): Promise<void> {
    await connection.query(
        "DELETE FROM token WHERE resource = $1 AND resource_uuid = $2 AND type = $3",
        [resource, resourceUuid, type]
    );
}

/**
 * drops every token of a type whose config carries a given value
 */
export async function destroyByConfigValue(
    resource: ResourceIdentifier,
    type: TokenType,
    key: string,
    value: string
): Promise<void> {
    await connection.query(
        "DELETE FROM token WHERE resource = $1 AND type = $2 AND config->>$3 = $4",
        [resource, type, key, value]
    );
}

export async function create(tokenData: TokenInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        resource,
        resource_uuid,
        type,
        token,
        config = null,
        expires_at = null
    } = tokenData;
    await connection.query(
        "INSERT INTO token (uuid, resource, resource_uuid, type, token, config, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [
            uuid,
            resource,
            resource_uuid,
            type,
            token,
            config,
            expires_at
        ]
    );
    return uuid;
}

export async function remove(tokenUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM token WHERE uuid = $1", [tokenUuid]);
}

export async function verify(
    token: string
): Promise<void> {
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE token = $1",
        [token]
    );
    if (result.rows.length === 0) {
        throw `token not found for resource`;
    }
}
