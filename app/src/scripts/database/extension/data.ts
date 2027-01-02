import type {
    Extension,
    ExtensionInsert,
    ExtensionRaw,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    extensionData: ExtensionInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        code,
        name,
        version,
        author = null,
        config,
        data = null,
        active,
    } = extensionData;
    const created_by = getCreatedBy(extensionData);
    await connection.query(
        "INSERT INTO extension (uuid, code, name, version, author, config, data, active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        [uuid, code, name, version, author, JSON.stringify(config), data, active, created_by]
    );
    return uuid;
}

export async function get(
    extensionUuid: ResourceUUID
): Promise<ExtensionRaw | null> {
    const result = await connection.query<ExtensionRaw>(
        "SELECT * FROM extension WHERE uuid = $1",
        [extensionUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByCode(
    code: Extension["code"]
): Promise<ExtensionRaw | null> {
    const result = await connection.query<ExtensionRaw>(
        "SELECT * FROM extension WHERE code = $1",
        [code]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function updateData(
    extensionUuid: ResourceUUID,
    data: any
): Promise<void> {
    await connection.query("UPDATE extension SET data = $1 WHERE uuid = $2", [
        JSON.stringify(data),
        extensionUuid
    ]);
}

export async function getConfig(
    extensionUuid: ResourceUUID
): Promise<Extension["config"] | null> {
    const result = await connection.query<ExtensionRaw>(
        "SELECT * FROM extension WHERE uuid = $1",
        [extensionUuid]
    );
    return result.rows.at(0)?.config ?? null;
}

/**
 * updates the config of an extension and the columns that hold its `information`
 */
export async function updateConfig(
    extensionUuid: ResourceUUID,
    extensionData: Pick<Extension, "name" | "version" | "author" | "config">
): Promise<void> {
    const { name, version, author, config } = extensionData;
    await connection.query(
        "UPDATE extension SET name = $1, version = $2, author = $3, config = $4 WHERE uuid = $5",
        [name, version, author, JSON.stringify(config), extensionUuid]
    );
}
