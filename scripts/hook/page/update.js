import { get, update } from "../../database/page/data.js";
import { division, membership, role, tag } from "../../database/page_has_resource/index.js";
import { validate } from "../../route/slug.js";
const database = {
    page: {
        data: {
            get,
            update
        }
    },
    pageHasResource: {
        division,
        membership,
        role,
        tag
    }
}
import { clear } from "../../core/cache/session.js";
import { initializeDatabasePage } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabasePage
        },
        session: {
            clear
        }
    }
}

export default async function(pageData) {
    try {
        const {
            uuid,
            slug,
            title,
            description,
            html,
            js,
            css,
            audience,
            restricted,
            published,
            user_uuid,
            division,
            membership,
            role,
            tag
        } = pageData;
        if (!uuid) {
            throw "missing uuid"
        }
        if (!user_uuid) {
            throw "missing user_uuid"
        }
        const pageCurrent = await database.page.data.get(uuid);
        if (!pageCurrent.slug !== slug) {
            validate(slug)
        }
        await database.page.data.update({
            uuid,
            slug,
            title: title ?? null,
            description: description ?? null,
            html: html ?? null,
            js: js ?? null,
            css: css ?? null,
            audience: (audience && Array.isArray(audience) && audience.length > 0) ?? null,
            restricted: restricted ?? false,
            published: published ?? false,
            user_uuid
        })
        await database.pageHasResource.division.update(uuid, division ?? null);
        await database.pageHasResource.membership.update(uuid, membership ?? null);
        await database.pageHasResource.role.update(uuid, role ?? null);
        await database.pageHasResource.tag.update(uuid, tag ?? null);
        await core.cache.core.initializeDatabasePage();
        core.cache.session.clear();
        return true
    } catch(error) {
        throw error
    }
}