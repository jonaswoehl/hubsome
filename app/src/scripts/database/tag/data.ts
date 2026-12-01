import type {
    ResourceUUID,
    Slug,
    TagInsert,
    TagRaw,
    TagUpdate
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import setup from "@src/scripts/database/tag/setup.js";
import { toEditorColumnValue } from "@src/scripts/shared/editor.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy, isIssuerColumn } from "@src/scripts/shared/issuer.js";

export async function create(tagData: TagInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        slug,
        description = null,
        internal = false,
        published = false,
    } = tagData;
    // a public tag has a page of its own, reached by its slug - an internal one only organizes the backend
    if (!internal && !slug) {
        throw "public tags need to have a slug";
    }
    const created_by = getCreatedBy(tagData);
    await connection.query(
        "INSERT INTO tag (uuid, name, slug, description, internal, published, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [uuid, name, slug, toEditorColumnValue(setup.column, "description", description), internal, published, created_by]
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
        published = false,
    } = tagData;
    if (!internal && !slug) {
        throw "public tags need to have a slug";
    }
    const updated_by = getUpdatedBy(tagData);
    await connection.query(
        "UPDATE tag SET name = $1, slug = $2, description = $3, internal = $4, published = $5, updated_by = $6 WHERE uuid = $7",
        [name, slug, toEditorColumnValue(setup.column, "description", description), internal, published, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM tag WHERE uuid = $1", [uuid]);
}
