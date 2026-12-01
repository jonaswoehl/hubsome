import type {
    PromotionInsert,
    PromotionRaw,
    PromotionUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import setup from "@src/scripts/database/promotion/setup.js";
import { toEditorColumnValue } from "@src/scripts/shared/editor.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(
    promotionUuid: ResourceUUID
): Promise<PromotionRaw | null> {
    const result = await connection.query<PromotionRaw>(
        "SELECT * FROM promotion WHERE uuid = $1",
        [promotionUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(promotionData: PromotionUpdate): Promise<void> {
    const {
        uuid,
        title,
        description = null,
        disclaimer = null,
        start_at = null,
        end_at = null,
        published_at = null,
        published = false,
    } = promotionData;
    const updated_by = getUpdatedBy(promotionData);
    for (const key of ["uuid", "title"]) {
        if (promotionData[key as keyof PromotionUpdate] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE promotion SET title = $1, description = $2, disclaimer = $3, start_at = $4, end_at = $5, published_at = $6, published = $7, updated_by = $8 WHERE uuid = $9",
        [
            title,
            toEditorColumnValue(setup.column, "description", description),
            toEditorColumnValue(setup.column, "disclaimer", disclaimer),
            start_at,
            end_at,
            published_at,
            published,
            updated_by,
            uuid
        ]
    );
}

export async function create(
    promotionData: PromotionInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        title,
        description = null,
        disclaimer = null,
        start_at = null,
        end_at = null,
        published_at = null,
        published = false,
    } = promotionData;
    const created_by = getCreatedBy(promotionData);
    for (const key of ["title", "created_by"]) {
        if (promotionData[key as keyof PromotionInsert] === undefined) {
            throw `missing key ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO promotion (uuid, title, description, disclaimer, start_at, end_at, published_at, published, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        [
            uuid,
            title,
            toEditorColumnValue(setup.column, "description", description),
            toEditorColumnValue(setup.column, "disclaimer", disclaimer),
            start_at,
            end_at,
            published_at,
            published,
            created_by
        ]
    );
    return uuid;
}

export async function remove(promotionUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM promotion WHERE uuid = $1", [
        promotionUuid
    ]);
}
