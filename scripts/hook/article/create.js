import { article } from "../../database/index.js";
const database = {
    article
}
import * as shared from "../../shared/index.js";
import { initializeDatabaseArticle } from "../../core/cache/core.js";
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

export default async function(articleData) {
    try {
        const { reference_number, name, type, config, active, description, vendor_uuid, user_uuid } = articleData;
        if (!reference_number) {
            throw "missing reference_number"
        }
        if (!user_uuid) {
            throw "missing user_uuid"
        }
        const uuid = shared.uuid.create();
        await database.article.data.create({
            uuid,
            reference_number,
            name,
            type: type ?? null,
            config: config ?? null,
            active: active ?? false,
            description: description ?? null,
            vendor_uuid: vendor_uuid ?? null,
            user_uuid
        });
        await initializeDatabaseArticle();
        core.cache.session.clear();
        return getResourceByKey("article", "uuid", uuid)
    } catch(error) {
        throw error
    }
}