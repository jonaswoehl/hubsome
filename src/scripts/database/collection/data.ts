import type {
    Collection,
    CollectionInsert,
    CollectionRaw,
    CollectionUpdate,
    ResourceIdentifier,
    ResourceUUID,
    Slug
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(
    collectionData: CollectionInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        slug,
        type,
        active = true,
        created_by
    } = collectionData;
    await connection.query(
        "INSERT INTO collection (uuid, slug, type, active, `default`, created_by) VALUES (?, ?, ?, ?, ?, ?)",
        [uuid, slug, type, active, false, created_by]
    );
    return uuid;
}

export async function get(
    collectionUuid: ResourceUUID
): Promise<CollectionRaw | null> {
    const [rows] = await connection.query<CollectionRaw[]>(
        "SELECT * FROM collection WHERE uuid=?",
        [collectionUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getBySlug(slug: Slug): Promise<CollectionRaw | null> {
    const [rows] = await connection.query<CollectionRaw[]>(
        "SELECT * FROM collection WHERE slug=?",
        [slug]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function update(collectionData: CollectionUpdate) {
    const { uuid, slug, type, active = true, updated_by } = collectionData;
    await connection.query(
        "UPDATE collection SET slug=?, type=?, active=?, updated_by=? WHERE uuid=?",
        [slug, type, active, updated_by, uuid]
    );
}

export async function remove(collectionUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM collection WHERE uuid=?", [
        collectionUuid
    ]);
}
