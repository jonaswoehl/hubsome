import { get, update } from "../../database/post/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
import { data } from "../../database/post_has_resource/index.js";
import { validate } from "../../route/slug.js";
const database = {
    post: {
        data: {
            get,
            update
        }
    },
    post_has_resource: {
        data
    },
    field: {
        data: {
            getByCode
        },
        shared: {
            updateResourceField
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabasePost, initializeDatabaseLocale } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabasePost,
            initializeDatabaseLocale
        },
        session: {
            rebuild
        }
    }
}

import { indexSite } from "../../locale/dictionary.js";
const locale = {
    dictionary: {
        indexSite
    }
}

export default async function(postData) {
    try {
        const {
            uuid,
            slug
        } = postData;
        const postCurrent = await database.post.data.get(uuid);
        if (postCurrent.slug !== slug) {
            validate(slug)
        }
        await database.post.data.update(postData);
        await database.post_has_resource.data.update(uuid, "tag", postData.tag);
        await database.post_has_resource.data.update(uuid, "advisor", postData.author);
        if (postData?.field.length > 0) {
            for (const { code, value } of postData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("post", uuid, value, fieldData);
            }
        }
        await locale.dictionary.indexSite("post", postData);
        await core.cache.core.initializeDatabaseLocale();
        await core.cache.core.initializeDatabasePost();
        await core.cache.session.rebuild();
        return getResourceByKey("post", "uuid", uuid)
    } catch(error) {
        throw error
    }
}