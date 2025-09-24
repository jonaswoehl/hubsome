import type {
    Promotion,
    PromotionInsert,
    PromotionRaw,
    PromotionUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(
    promotionUuid: ResourceUUID
): Promise<PromotionRaw | null> {
    const [rows] = await connection.query<PromotionRaw[]>(
        "SELECT * FROM promotion WHERE uuid=?",
        [promotionUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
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
        active = false,
        updated_by
    } = promotionData;
    for (const key of ["uuid", "title"]) {
        if (promotionData[key as keyof PromotionUpdate] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE promotion SET title=?, description=?, disclaimer=?, start_at=?, end_at=?, published_at=?, active=?, updated_by=? WHERE uuid=?",
        [
            title,
            description,
            disclaimer,
            start_at,
            end_at,
            published_at,
            active,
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
        active = false,
        created_by
    } = promotionData;
    for (const key of ["title", "created_by"]) {
        if (promotionData[key as keyof PromotionInsert] === undefined) {
            throw `missing key ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO promotion (uuid, title, description, disclaimer, start_at, end_at, published_at, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            title,
            description,
            disclaimer,
            start_at,
            end_at,
            published_at,
            active,
            created_by
        ]
    );
    return uuid;
}

export async function remove(promotionUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM promotion WHERE uuid=?", [
        promotionUuid
    ]);
}
