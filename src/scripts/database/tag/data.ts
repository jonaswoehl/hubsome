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
        "INSERT INTO tag (uuid, name, slug, description, internal, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [uuid, name, slug, description, internal, active, created_by]
    );
    return uuid;
}

export async function get(tagUuid: ResourceUUID): Promise<TagRaw | null> {
    const [rows] = await connection.query<TagRaw[]>(
        "SELECT * FROM tag WHERE uuid=?",
        [tagUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getBySlug(slug: Slug): Promise<TagRaw | null> {
    const [rows] = await connection.query<TagRaw[]>(
        "SELECT * FROM tag WHERE slug=?",
        [slug]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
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
        "UPDATE tag SET name=?, slug=?, description=?, internal=?, active=?, updated_by=? WHERE uuid=?",
        [name, slug, description, internal, active, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM tag WHERE uuid=?", [uuid]);
}
