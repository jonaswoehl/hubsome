import { get, update } from "../../database/page/data.js";
import { getByCode } from "../../database/field/data.js";
import { updateResourceField } from "../../database/field/shared.js";
import { updateExtendableResources } from "../../database/resource_has_resource/all.js";
import { extendableResources } from "../../database/page/shared.js";
import { validate } from "../../shared/slug.js";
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
    }
};
import { rebuild } from "../../core/cache/session.js";
import {
    getResourceByKey,
    initializeResource,
    updateResource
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
 * @param {import("@hubsome/types").Page} pageData
 * @returns {Promise<import("@hubsome/types").Page>}
 */
export default async function (pageData) {
    try {
        const { uuid, slug } = pageData;
        const pageCurrent = await database.page.data.get(uuid);
        if (pageCurrent.slug !== slug) {
            validate(slug);
        }
        await database.page.data.update(pageData);
        await updateExtendableResources("page", pageData, extendableResources);
        if (pageData?.field.length > 0) {
            for (const { code, value } of pageData.field) {
                const fieldData = await database.field.data.getByCode(code, "page");
                if (!fieldData) {
                    throw `field with code ${code} not found`;
                }
                await database.field.shared.updateResourceField(
                    "page",
                    uuid,
                    value,
                    fieldData
                );
            }
        }
        await updateResource("page", pageData.uuid);
        await locale.dictionary.indexSite("page", pageData);
        for (const resource of ["locale", "navigation"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        return getResourceByKey("page", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
