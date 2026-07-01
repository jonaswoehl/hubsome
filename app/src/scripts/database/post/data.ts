import type {
    Post,
    PostInsert,
    PostRaw,
    PostUpdate,
    ResourceUUID,
    Slug
} from "@types";

import format from "pg-format";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(postData: PostInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        slug,
        title = null,
        excerpt = null,
        html = null,
        css = null,
        js = null,
        meta_title = null,
        meta_description = null,
        published = false,
        restricted = false,
        featured = false,
        search_exclude = false,
        sitemap_exclude = false,
        param_allow = false,
        published_at = null,
        created_by
    } = postData;
    await connection.query(
        "INSERT INTO post (uuid, slug, title, html, css, js, meta_title, meta_description, excerpt, published, featured, restricted, search_exclude, sitemap_exclude, param_allow, published_at, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)",
        [
            uuid,
            slug,
            title,
            html,
            css,
            js,
            meta_title,
            meta_description,
            excerpt,
            published,
            featured,
            restricted,
            search_exclude,
            sitemap_exclude,
            param_allow,
            published_at,
            created_by
        ]
    );
    return uuid;
}

export async function get(postUuid: ResourceUUID): Promise<PostRaw | null> {
    const result = await connection.query<PostRaw>(
        "SELECT * FROM post WHERE uuid = $1",
        [postUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getBySlug(slug: Slug): Promise<PostRaw | null> {
    const result = await connection.query<PostRaw>(
        "SELECT * FROM post WHERE slug = $1",
        [slug]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(postData: PostUpdate): Promise<void> {
    const {
        uuid,
        slug,
        title = null,
        excerpt = null,
        html = null,
        css = null,
        js = null,
        meta_title = null,
        meta_description = null,
        published = false,
        restricted = false,
        featured = false,
        search_exclude = false,
        sitemap_exclude = false,
        param_allow = false,
        published_at,
        updated_by
    } = postData;
    await connection.query(
        "UPDATE post SET slug = $1, title = $2, html = $3, css = $4, js = $5, meta_title = $6, meta_description = $7, excerpt = $8, published = $9, restricted = $10, featured = $11, search_exclude = $12, sitemap_exclude = $13, param_allow = $14, published_at = $15, updated_by = $16 WHERE uuid = $17",
        [
            slug,
            title,
            html,
            css,
            js,
            meta_title,
            meta_description,
            excerpt,
            published,
            restricted,
            featured,
            search_exclude,
            sitemap_exclude,
            param_allow,
            published_at,
            updated_by,
            uuid
        ]
    );
}

export async function updateHtml(
    postUuid: ResourceUUID,
    html: Post["html"]
): Promise<void> {
    await connection.query("UPDATE post SET html = $1 WHERE uuid = $2", [
        html ?? null,
        postUuid
    ]);
}

export async function updateCss(
    postUuid: ResourceUUID,
    css: Post["css"]
): Promise<void> {
    await connection.query("UPDATE post SET css = $1 WHERE uuid = $2", [
        css ?? null,
        postUuid
    ]);
}

export async function updateJs(
    postUuid: ResourceUUID,
    js: Post["js"]
): Promise<void> {
    await connection.query("UPDATE post SET js = $1 WHERE uuid = $2", [
        js ?? null,
        postUuid
    ]);
}

export async function updateProperty(
    uuid: ResourceUUID,
    property: string,
    value: any
): Promise<void> {
    await connection.query(format("UPDATE post SET %I = $1 WHERE uuid = $2", property), [
        value,
        uuid
    ]);
}

export async function remove(postUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM post WHERE uuid = $1", [postUuid]);
}
