import { get, update } from "../../database/post/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
import { updateExtendableResources } from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/post/shared.js";
import { validate } from "../../shared/slug.js";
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
    }
};
import { rebuild } from "../../core/cache/session.js";
import {
    getResourceByKey,
    updateResource,
    initializeResource
} from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

import { indexSite } from "../../locale/dictionary.js";
const locale = {
    dictionary: {
        indexSite
    }
};

/**
 *
 * @param {import("@hubsome/types").Post} postData
 * @returns {Promise<import("@hubsome/types").Post>}
 */
export default async function (postData) {
    try {
        const { uuid, slug } = postData;
        const postCurrent = await database.post.data.get(uuid);
        if (postCurrent.slug !== slug) {
            validate(slug);
        }
        await database.post.data.update(postData);
        await updateExtendableResources("post", postData, extendableResources);
        if (postData?.field.length > 0) {
            for (const { code, value } of postData.field) {
                const fieldData = await database.field.data.getByCode(code, "post");
                if (!fieldData) {
                    throw `field with code ${code} not found`;
                }
                await database.field.shared.updateResourceField(
                    "post",
                    uuid,
                    value,
                    fieldData
                );
            }
        }
        await locale.dictionary.indexSite("post", postData);
        await updateResource("post", uuid);
        for (const resource of ["locale"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("post", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
