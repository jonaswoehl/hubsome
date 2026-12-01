import type {
    CollectionInsert,
    CollectionRaw,
    CollectionUpdate,
    ResourceUUID,
    Slug
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    collectionData: CollectionInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        slug,
        type,
        published = true,
    } = collectionData;
    const created_by = getCreatedBy(collectionData);
    await connection.query(
        'INSERT INTO collection (uuid, slug, type, published, "default", created_by) VALUES ($1, $2, $3, $4, $5, $6)',
        [uuid, slug, type, published, false, created_by]
    );
    return uuid;
}

export async function get(
    collectionUuid: ResourceUUID
): Promise<CollectionRaw | null> {
    const result = await connection.query<CollectionRaw>(
        "SELECT * FROM collection WHERE uuid = $1",
        [collectionUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getBySlug(slug: Slug): Promise<CollectionRaw | null> {
    const result = await connection.query<CollectionRaw>(
        "SELECT * FROM collection WHERE slug = $1",
        [slug]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(collectionData: CollectionUpdate) {
    const { uuid, slug, type, published = true } = collectionData;
    const updated_by = getUpdatedBy(collectionData);
    await connection.query(
        "UPDATE collection SET slug = $1, type = $2, published = $3, updated_by = $4 WHERE uuid = $5",
        [slug, type, published, updated_by, uuid]
    );
}

export async function remove(collectionUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM collection WHERE uuid = $1", [
        collectionUuid
    ]);
}
