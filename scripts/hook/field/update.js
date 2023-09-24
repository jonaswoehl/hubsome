import { getResourceByKey, initializeDatabaseAdvisor, initializeDatabaseArticle, initializeDatabaseBusiness, initializeDatabaseField, initializeDatabaseMember, initializeDatabaseMembership, initializeDatabasePage, initializeDatabasePost, initializeDatabasePromotion, initializeDatabaseUser } from "../../core/cache/core.js";
import { update } from "../../database/field/data.js";
const database = {
    field: {
        data: {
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

export default async function (fieldData) {
    try {
        const {
            uuid,
            resource
        } = fieldData;
        await database.field.data.update(fieldData);
        await initializeDatabaseField();
        await initializeResource(resource);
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