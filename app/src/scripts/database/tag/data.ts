import type {
    ResourceUUID,
    Slug,
    Tag,
    TagInsert,
    TagRaw,
    TagUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(tagData: TagInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        slug,
        description = null,
        internal = false,
        active = false,
        created_by
    } = tagData;
    for (const key in tagData) {
        switch (key) {
            case "slug":
                if (tagData.internal === true) {
                    continue;
                }
                break;
            default:
                if (tagData[key as keyof TagInsert] === undefined) {
                    throw `missing ${key}`;
                }
                break;
        }
    }
    await connection.query(
        "INSERT INTO tag (uuid, name, slug, description, internal, active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [uuid, name, slug, description, internal, active, created_by]
    );
    return uuid;
}

export async function get(tagUuid: ResourceUUID): Promise<TagRaw | null> {
    const result = await connection.query<TagRaw>(
        "SELECT * FROM tag WHERE uuid = $1",
        [tagUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getBySlug(slug: Slug): Promise<TagRaw | null> {
    const result = await connection.query<TagRaw>(
        "SELECT * FROM tag WHERE slug = $1",
        [slug]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(tagData: TagUpdate): Promise<void> {
    const {
        uuid,
        name,
        slug = null,
        description = null,
        internal = false,
        active = false,
        updated_by
    } = tagData;
    await connection.query(
        "UPDATE tag SET name = $1, slug = $2, description = $3, internal = $4, active = $5, updated_by = $6 WHERE uuid = $7",
        [name, slug, description, internal, active, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM tag WHERE uuid = $1", [uuid]);
}
