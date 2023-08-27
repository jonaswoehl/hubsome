import { article, articleHasResource, field } from "../../database/index.js";
const database = {
    article,
    articleHasResource,
    field
}
import { updateDatabaseArticle } from "../../core/cache/core.js";
import { rebuild, updateResourceByUuid } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}
import { getResourceByKey } from "../../core/cache/core.js";

export default async function (articleData) {
    try {
        if (!articleData) {
            throw "no article data provided"
        }
        if (articleData.tag === undefined) {
            throw "missing tag"
        }
        if (articleData.article === undefined) {
            throw "missing article"
        }
        if (articleData.membership === undefined) {
            throw "missing membership"
        }
        if (articleData.field === undefined) {
            throw "missing field"
        }
        const {
            uuid
        } = articleData;
        if (!uuid) {
            throw "missing uuid"
        }
        await database.article.data.update(articleData);
        await database.articleHasResource.tag.update(uuid, articleData.tag);
        await database.articleHasResource.article.update(uuid, articleData.article);
        await database.articleHasResource.membership.update(uuid, articleData.membership);
        if (articleData?.field.length > 0) {
            for (const { code, value } of articleData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("article", uuid, value, fieldData);
            }
        }
        await updateDatabaseArticle(uuid);
        /*
        const uuidPool = [uuid];
        const childrenUuid = await database.articleHasResource.article.getArticleChildrenUuid(uuid);
        if (childrenUuid) {
            for (const item of childrenUuid) {
                uuidPool.push(item)
            }
        }
        const parentUuid = await database.articleHasResource.article.getArticleParentUuid(uuid);
        if (parentUuid) {
            uuidPool.push(parentUuid)
        }
        for (const item of uuidPool) {
            updateResourceByUuid("article", getResourceByKey("article", "uuid", item))
        }
        */
        await core.cache.session.rebuild();
        return getResourceByKey("article", "uuid", uuid);
    } catch(error) {
        throw error
    }
}