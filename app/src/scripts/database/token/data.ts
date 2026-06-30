import type {
    ResourceIdentifier,
    ResourceUUID,
    TokenInsert,
    TokenRaw
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import type { RowDataPacket } from "@types";

export async function destroy(
    resource: ResourceIdentifier,
    token: string
): Promise<void> {
    await connection.query("DELETE FROM token WHERE resource=? AND token=?", [
        resource,
        token
    ]);
}

export async function get(tokenUuid: ResourceUUID): Promise<TokenRaw | null> {
    const [rows] = await connection.query<TokenRaw[]>(
        "SELECT * FROM token WHERE uuid=?",
        [tokenUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getByToken(token: string): Promise<TokenRaw | null> {
    const [rows] = await connection.query<TokenRaw[]>(
        "SELECT * FROM token WHERE token=?",
        [token]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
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
        "INSERT INTO token (uuid, resource, resource_uuid, type, token, config, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            resource,
            resource_uuid,
            type,
            token,
            config ? JSON.stringify(config) : null,
            expires_at
        ]
    );
    return uuid;
}

export async function remove(tokenUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM token WHERE uuid=?", [tokenUuid]);
}

export async function verify(
    token: string,
    resource?: ResourceIdentifier
): Promise<void> {
    const [rows] = await connection.query<RowDataPacket[]>(
        `SELECT * FROM token WHERE token=?${resource ? " AND resource=?" : ""}`,
        [token, resource]
    );
    if (rows.length === 0) {
        throw `token not found for resource`;
    }
}
