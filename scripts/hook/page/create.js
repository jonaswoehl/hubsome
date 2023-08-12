import { event } from "../../database/index.js";
import { page } from "../../database/index.js";
const database = {
    event,
    page
}
import * as shared from "../../shared/index.js";
import { validate } from "../../route/slug.js";
import { initializeDatabasePage } from "../../core/cache/core.js";
import { clear } from "../../core/cache/session.js";
import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        },
        session: {
            clear
        }
    }
}

export default async function(pageData) {
    try {
        const {
            slug,
            title,
            html,
            css,
            js,
            restricted,
            published,
            user_uuid
        } = pageData;
        if (!slug) {
            throw "missing slug"
        }
        if (!title) {
            throw "missing title"
        }
        if (!user_uuid) {
            throw "missing user_uuid"
        }
        validate(slug);
        const uuid = shared.uuid.create();
        await database.page.data.create({
            uuid,
            slug, 
            title,
            html: html ?? null,
            css: css ?? null,
            js: js ?? null,
            restricted: restricted ?? false,
            published: published ?? false,
            user_uuid
        });
        await initializeDatabasePage();
        core.cache.session.clear();
        await database.event.data.create("page", uuid, "create");
        return getResourceByKey("page", "uuid", uuid)
    } catch(error) {
        throw error
    }
}