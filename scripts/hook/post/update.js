import { get, update } from "../../database/post/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/post/shared.js";
import { validate } from "../../route/slug.js";
const database = {
    post: {
        data: {
            get,
            update
        }
    },
    field: {
        data: {
            getByCode
        },
        shared: {
            updateResourceField
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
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
        for (const { resource, code } of extendableResources) {
            await database.resource_has_resource.all.update("post", uuid, code, postData[code].map(function(item) {
                return {
                    target_resource_uuid: item,
                    target_resource: resource
                }
            }))
        }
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