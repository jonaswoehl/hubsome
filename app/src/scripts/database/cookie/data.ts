import type {
    CookieInsert,
    CookieRaw,
    CookieUpdate,
    ResourceUUID
} from "@types";

import setup from "@src/scripts/database/cookie/setup.js";
import { toEditorColumnValue } from "@src/scripts/editor/editor.js";
import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

import { typeValid } from "@src/scripts/database/cookie/shared.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(cookieUuid: ResourceUUID): Promise<CookieRaw | null> {
    const result = await connection.query<CookieRaw>(
        "SELECT * FROM cookie WHERE uuid = $1",
        [cookieUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(cookieData: CookieInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        code,
        type,
        name,
        description = null,
        business_uuid = null,
        necessary = false,
        active = false,
    } = cookieData;
    const created_by = getCreatedBy(cookieData);
    if (
        !typeValid.some(function (item) {
            return item.id === type;
        })
    ) {
        throw `invalid type ${type}`;
    }
    await connection.query(
        "INSERT INTO cookie (uuid, code, type, name, description, business_uuid, necessary, active, created_by) VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        [
            uuid,
            code,
            type,
            name,
            toEditorColumnValue(setup.column, "description", description),
            business_uuid,
            necessary,
            active,
            created_by
        ]
    );
    return uuid;
}

export async function update(cookieData: CookieUpdate): Promise<void> {
    const {
        uuid,
        code,
        type,
        name,
        description = null,
        business_uuid = null,
        necessary = false,
        active = false,
    } = cookieData;
    const updated_by = getUpdatedBy(cookieData);
    if (
        !typeValid.some(function (item) {
            return item.id === type;
        })
    ) {
        throw `invalid type ${type}`;
    }
    await connection.query(
        "UPDATE cookie SET code = $1, type = $2, name = $3, description = $4, business_uuid = $5, necessary = $6, active = $7, updated_by = $8 WHERE uuid = $9",
        [
            code,
            type,
            name,
            toEditorColumnValue(setup.column, "description", description),
            business_uuid,
            necessary,
            active,
            updated_by,
            uuid
        ]
    );
}

export async function remove(cookieUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM cookie WHERE uuid = $1", [cookieUuid]);
}
