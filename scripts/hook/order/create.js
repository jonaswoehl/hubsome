import * as database from "../../database/index.js";
import * as shared from "../../shared/index.js";

export default async function(uuid, referenceNumber, resourceUuid, resource, status, source, article) {
    try {
        if (!article) {
            throw "invalid article property provided"
        }
        if (Array.isArray(article) === false) {
            throw "article property needs to be of type array"
        }
        if (article.length === 0) {
            throw "no article identifiers provided"
        }
        const articleArray = [];
        for (const identifier of article) {
            const articleData = shared.uuid.verify(identifier) ? await database.article.data.get(identifier) : await database.article.data.getByReferenceNumber(identifier);
            articleArray.push(articleData);
        }
        // await database.order.data.create();
        return true
    } catch(error) {
        throw error
    }
}