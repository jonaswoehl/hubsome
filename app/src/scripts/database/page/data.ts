import type {
    Page,
    PageInsert,
    PageRaw,
    PageTemplate,
    PageRawTemplate,
    PageTemplateInsert,
    PageTemplateUpdate,
    PageUpdate,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import format from "pg-format";

import setup from "@src/scripts/database/page/setup.js";
import { toEditorColumnValue } from "@src/scripts/editor/editor.js";
import connection from "@src/scripts/database/setup/connection.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";
import { sanitizeEditorWrite } from "@src/scripts/shared/sanitize.js";

export async function create(
    pageData: PageInsert | PageTemplateInsert,
    resourceCode?: ResourceIdentifier
): Promise<ResourceUUID> {
    const {
        uuid = createUuid(),
        slug,
        title = null,
        description = null,
        content = null,
        meta_title = null,
        meta_description = null,
        restricted = false,
        published = false,
        search_exclude = false,
        sitemap_exclude = false,
        param_allow = false,
    } = pageData;
    const created_by = getCreatedBy(pageData);
    for (const key of ["slug", "created_by"]) {
        if (
            pageData[key as keyof (PageInsert | PageTemplateInsert)] ===
            undefined
        ) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        format("INSERT INTO %I (uuid, slug, title, content, description, meta_title, meta_description, restricted, published, search_exclude, sitemap_exclude, param_allow, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)", resourceCode ?? "page"),
        [
            uuid,
            slug,
            title,
            JSON.stringify(sanitizeEditorWrite(content)),
            toEditorColumnValue(setup.column, "description", description),
            meta_title,
            meta_description,
            restricted,
            published,
            search_exclude,
            sitemap_exclude,
            param_allow,
            created_by
        ]
    );
    return uuid;
}

export async function get(
    pageUuid: ResourceUUID,
    resourceCode?: ResourceIdentifier
): Promise<PageRaw | PageRawTemplate | null> {
    const result = await connection.query<(Page | PageTemplate)>(
        format("SELECT * FROM %I WHERE uuid = $1", resourceCode ?? "page"),
        [pageUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getBySlug(
    slug: Page["slug"]
): Promise<Page | PageTemplate | null> {
    const result = await connection.query<(Page | PageTemplate)>(
        "SELECT * FROM page WHERE slug = $1",
        [slug]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(
    pageData: PageUpdate | PageTemplateUpdate,
    resourceCode?: ResourceIdentifier
): Promise<void> {
    const {
        uuid,
        slug = null,
        title = null,
        description = null,
        content = null,
        meta_title = null,
        meta_description = null,
        restricted = false,
        published = false,
        search_exclude = false,
        sitemap_exclude = false,
        param_allow = false,
    } = pageData;
    const updated_by = getUpdatedBy(pageData);
    if ((slug === "signin" || slug === "signup") && restricted === true) {
        throw `${slug} page must not be restricted`
    }
    await connection.query(
        format("UPDATE %I SET slug = $1, title = $2, description = $3, content = $4, meta_title = $5, meta_description = $6, restricted = $7, published = $8, search_exclude = $9, sitemap_exclude = $10, param_allow = $11, updated_by = $12 WHERE uuid = $13", resourceCode ?? "page"),
        [
            slug,
            title,
            toEditorColumnValue(setup.column, "description", description),
            JSON.stringify(sanitizeEditorWrite(content)),
            meta_title,
            meta_description,
            restricted,
            published,
            search_exclude,
            sitemap_exclude,
            param_allow,
            updated_by,
            uuid
        ]
    );
}

export async function updateHtml(
    pageUuid: ResourceUUID,
    html: Page["html"] | null
): Promise<void> {
    await connection.query("UPDATE page SET html = $1 WHERE uuid = $2", [
        html ?? null,
        pageUuid
    ]);
}

export async function updateCss(
    pageUuid: ResourceUUID,
    css: Page["css"] | null
) {
    await connection.query("UPDATE page SET css = $1 WHERE uuid = $2", [
        css ?? null,
        pageUuid
    ]);
}

export async function updateJs(pageUuid: ResourceUUID, js: string | null) {
    await connection.query("UPDATE page SET js = $1 WHERE uuid = $2", [
        js ?? null,
        pageUuid
    ]);
}

export async function updateProperty(
    uuid: ResourceUUID,
    property: string,
    value: any
) {
    await connection.query(format("UPDATE page SET %I = $1 WHERE uuid = $2", property), [
        value,
        uuid
    ]);
}

export async function remove(
    pageUuid: ResourceUUID,
    resourceCode?: ResourceIdentifier
): Promise<void> {
    await connection.query(format("DELETE FROM %I WHERE uuid = $1", resourceCode ?? "page"), [pageUuid]);
}
