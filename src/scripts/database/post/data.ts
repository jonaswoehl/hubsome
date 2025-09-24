import type {
    Post,
    PostInsert,
    PostRaw,
    PostUpdate,
    ResourceUUID,
    Slug
} from "@types";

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
        "INSERT INTO post (uuid, slug, title, html, css, js, meta_title, meta_description, excerpt, published, featured, restricted, search_exclude, sitemap_exclude, param_allow, published_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
    const [rows] = await connection.query<PostRaw[]>(
        "SELECT * FROM post WHERE uuid=?",
        [postUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getBySlug(slug: Slug): Promise<PostRaw | null> {
    const [rows] = await connection.query<PostRaw[]>(
        "SELECT * FROM post WHERE slug=?",
        [slug]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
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
        "UPDATE post SET slug=?, title=?, html=?, css=?, js=?, meta_title=?, meta_description=?, excerpt=?, published=?, restricted=?, featured=?, search_exclude=?, sitemap_exclude=?, param_allow=?, published_at=?, updated_by=? WHERE uuid=?",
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
    await connection.query("UPDATE post SET html=? WHERE uuid=?", [
        html ? html : null,
        postUuid
    ]);
}

export async function updateCss(
    postUuid: ResourceUUID,
    css: Post["css"]
): Promise<void> {
    await connection.query("UPDATE post SET css=? WHERE uuid=?", [
        css ? css : null,
        postUuid
    ]);
}

export async function updateJs(
    postUuid: ResourceUUID,
    js: Post["js"]
): Promise<void> {
    await connection.query("UPDATE post SET js=? WHERE uuid=?", [
        js ? js : null,
        postUuid
    ]);
}

export async function updateProperty(
    uuid: ResourceUUID,
    property: string,
    value: any
): Promise<void> {
    await connection.query("UPDATE post SET ??=? WHERE uuid=?", [
        property,
        value,
        uuid
    ]);
}

export async function remove(postUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM post WHERE uuid=?", [postUuid]);
}
