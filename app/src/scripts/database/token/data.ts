import type {
    ResourceIdentifier,
    ResourceUUID,
    TokenInsert,
    TokenRaw,
    TokenType,
    TokenTypeHashed
} from "@types";

import crypto from "crypto";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { apiKeyPrefix } from "@src/scripts/shared/token.js";

/**
 * the types stored as the sha-256 of the token instead of the token itself: 
 * long lived secrets that never have to be shown again after they were handed out
 */
export const tokenTypeHashed: readonly TokenTypeHashed[] = ["access", "generic", "authorization", "device_authorization", "two_factor", "signin", "signup", "password_reset"];

export function isHashedType(type: TokenType): type is TokenTypeHashed {
    return (tokenTypeHashed as readonly TokenType[]).includes(type);
}

export function hashToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
}

/** converts a plain token into the form a token is stored and looked up in */
function toStored(token: string, type: TokenType): string {
    return isHashedType(type) ? hashToken(token) : token;
}

/**
 * the first and the last characters of a plain token for recognizing and telling apart - an api key keeps its prefix
 * in front, so its hint shows four characters of the secret as well (`hubsome_1a2b…9f0e`)
 */
export function getTokenHint(token: string): string {
    const prefix = token.startsWith(apiKeyPrefix) ? apiKeyPrefix : "";
    const secret = token.slice(prefix.length);
    return `${prefix}${secret.slice(0, 4)}…${secret.slice(-4)}`;
}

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

/**
 * gets a token by its plain value - only finds the types stored in plain text, a hashed one is looked up
 * through `getValid` with its type
 */
export async function getByToken(token: string): Promise<TokenRaw | null> {
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE token = $1",
        [token]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

/**
 * get a token that is still valid for the given type - `token` is the token as it was handed out,
 * a hashed type is looked up by its hash
 */
export async function getValid(
    token: string,
    type: TokenType
): Promise<TokenRaw | null> {
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE token = $1 AND type = $2 AND (expires_at IS NULL OR expires_at > NOW())",
        [toStored(token, type), type]
    );
    return result.rows.at(0) ?? null;
}

/**
 * get a token that is still valid for the given type by a value of its config - e.g. the code a member types in to
 * confirm a device, which is kept next to the hashed token
 */
export async function getValidByConfigValue(
    type: TokenType,
    key: string,
    value: string
): Promise<TokenRaw | null> {
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE type = $1 AND config->>$2 = $3 AND (expires_at IS NULL OR expires_at > NOW())",
        [type, key, value]
    );
    return result.rows.at(0) ?? null;
}

/**
 * changes the owner and the config of a token - e.g. a device signin, that belongs to no one until a member confirms
 * it. the token itself stays as it is
 */
export async function update(
    tokenUuid: ResourceUUID,
    data: { resource?: ResourceIdentifier; resource_uuid?: ResourceUUID; config?: Record<string, unknown> | null }
): Promise<void> {
    const current = await get(tokenUuid);
    if (!current) {
        throw `token ${tokenUuid} not found`;
    }
    await connection.query(
        "UPDATE token SET resource = $2, resource_uuid = $3, config = $4 WHERE uuid = $1",
        [
            tokenUuid,
            data.resource ?? current.resource,
            data.resource_uuid ?? current.resource_uuid,
            data.config === undefined ? current.config : data.config
        ]
    );
}

/** 
 * changes until when a token is valid - `null` keeps it valid until it is deleted 
 */
export async function updateExpiry(
    tokenUuid: ResourceUUID,
    expiresAt: Date | null
): Promise<void> {
    await connection.query(
        "UPDATE token SET expires_at = $2 WHERE uuid = $1",
        [tokenUuid, expiresAt]
    );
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
        name = null,
        scope = null,
        config = null,
        expires_at = null
    } = tokenData;
    // checked here as well, for callers the types do not reach
    if (type === "generic" && !scope) {
        throw "a generic token needs a scope";
    }
    if (type !== "generic" && scope) {
        throw `only a generic token can have a scope, not one of type ${type}`;
    }
    // a hashed type keeps its hash and a hint - the token itself only lives on with the caller
    await connection.query(
        "INSERT INTO token (uuid, resource, resource_uuid, type, token, hint, name, scope, config, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
        [
            uuid,
            resource,
            resource_uuid,
            type,
            toStored(token, type),
            isHashedType(type) ? getTokenHint(token) : null,
            name?.trim() ? name.trim().slice(0, 100) : null,
            scope,
            config,
            expires_at
        ]
    );
    return uuid;
}

export async function remove(tokenUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM token WHERE uuid = $1", [tokenUuid]);
}

/**
 * checks that a token exists
 */
export async function verify(
    token: string,
    type: TokenType
): Promise<void> {
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE token = $1 AND type = $2",
        [toStored(token, type), type]
    );
    if (result.rows.length === 0) {
        throw `token not found for resource`;
    }
}

/** every token of a type a resource holds, newest first */
export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    type: TokenType
): Promise<TokenRaw[]> {
    const result = await connection.query<TokenRaw>(
        "SELECT * FROM token WHERE resource = $1 AND resource_uuid = $2 AND type = $3 ORDER BY created_at DESC",
        [resource, resourceUuid, type]
    );
    return result.rows;
}

/** 
 * notes that a token was just used 
 */
export async function touch(tokenUuid: ResourceUUID): Promise<void> {
    await connection.query("UPDATE token SET last_used_at = NOW() WHERE uuid = $1", [tokenUuid]);
}
