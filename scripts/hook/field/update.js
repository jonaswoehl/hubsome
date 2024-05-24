import { getResourceByKey, initializeDatabaseAdvisor, initializeDatabaseArticle, initializeDatabaseBusiness, initializeDatabaseField, initializeDatabaseMember, initializeDatabaseMembership, initializeDatabasePage, initializeDatabasePost, initializeDatabasePromotion, initializeDatabaseUser } from "../../core/cache/core.js";
import { get, update } from "../../database/field/data.js";
const database = {
    field: {
        data: {
            get,
            update
        }
    }
}
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}
import { index } from "../../locale/dictionary.js";
const locale = {
    dictionary: {
        index
    }
}

export default async function (fieldData) {
    try {
        const {
            uuid,
            resource
        } = fieldData;
        const fieldDataBefore = await database.field.data.get(uuid);
        await database.field.data.update(fieldData);
        await initializeDatabaseField();
        if (fieldDataBefore.localize !== fieldData.localize) {
            await locale.dictionary.index(fieldData.resource);
        }
        if (fieldDataBefore.code !== fieldData.code) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return getResourceByKey("field", "uuid", uuid)
    } catch(error) {
        throw error
    }
}

async function initializeResource(resource) {
    switch (resource) {
        case "article":
            await initializeDatabaseArticle();
            break;
        case "advisor":
            await initializeDatabaseAdvisor();
            break;
        case "business":
            await initializeDatabaseBusiness();
            break;
        case "member":
            await initializeDatabaseMember();
            break;
        case "membership":
            await initializeDatabaseMembership();
            break;
        case "page":
            await initializeDatabasePage();
            break;
        case "post":
            await initializeDatabasePost();
            break;
        case "promotion":
            await initializeDatabasePromotion();
            break;
        case "user":
            await initializeDatabaseUser();
            break;
    }
    return true
}

export { 
    initializeResource
}