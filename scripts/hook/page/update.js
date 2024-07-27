import { get, update } from "../../database/page/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
import { update as resourceHasResourceUpdate } from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/page/shared.js";
import { validate } from "../../route/slug.js";
const database = {
    field: {
        data: {
            getByCode
        },
        shared: {
            updateResourceField
        }
    },
    page: {
        data: {
            get,
            update
        }
    },
    resource_has_resource: {
        all: {
            update: resourceHasResourceUpdate
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabasePage, initializeDatabaseNavigation, initializeDatabaseLocale } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabasePage,
            initializeDatabaseNavigation,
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

export default async function(pageData) {
    try {
        const {
            uuid,
            slug
        } = pageData;
        const pageCurrent = await database.page.data.get(uuid);
        if (pageCurrent.slug !== slug) {
            validate(slug)
        }
        await database.page.data.update(pageData);
        for (const { resource, code } of extendableResources) {
            await database.resource_has_resource.all.update("page", uuid, code, pageData[code].map(function(item) {
                return {
                    target_resource_uuid: item,
                    target_resource: resource
                }
            }))
        }
        if (pageData?.field.length > 0) {
            for (const { code, value } of pageData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("page", uuid, value, fieldData);
            }
        }
        await locale.dictionary.indexSite("page", pageData);
        await core.cache.core.initializeDatabaseLocale();
        await core.cache.core.initializeDatabasePage();
        await core.cache.core.initializeDatabaseNavigation();
        await core.cache.session.rebuild();
        return getResourceByKey("page", "uuid", uuid)
    } catch(error) {
        console.log(error)
        throw error
    }
}