import { get, update } from "../../database/post/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
import { file, membership, tag, user } from "../../database/post_has_resource/index.js";
import { validate } from "../../route/slug.js";
const database = {
    post: {
        data: {
            get,
            update
        }
    },
    postHasResource: {
        file,
        membership,
        tag,
        user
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
import { clear } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabasePost } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabasePost
        },
        session: {
            clear
        }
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
        if (postData?.field.length > 0) {
            for (const { code, value } of postData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("post", uuid, value, fieldData);
            }
        }
        await core.cache.core.initializeDatabasePost();
        core.cache.session.clear();
        return getResourceByKey("post", "uuid", uuid)
    } catch(error) {
        throw error
    }
}