import type { Article, Order } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (articleUuid: Article["uuid"]): Promise<void> {
    await handleOnDelete("article", articleUuid);
    await database.article.data.remove(articleUuid);
    await database.shared.data.remove(articleUuid, "article");
    await hook["file/media/delete-for-resource"]("article", articleUuid, null, { event: false });
    for (const resource of ["article", "file"]) {
        await core.cache.core.initializeResource(resource);
    }
    // the orders keep the line with its snapshot - in the cache as they would be read from the database
    const orders = core.cache.core.get<Order>("order") ?? [];
    if (orders.some(order => order.article?.some(item => item.uuid === articleUuid))) {
        core.cache.core.set("order", orders.map(order => order.article?.some(item => item.uuid === articleUuid)
            ? {
                ...order,
                article: order.article.map(item => item.uuid === articleUuid && item.snapshot
                    ? database.order.shared.getDeletedArticle(articleUuid, item.snapshot)
                    : item)
            }
            : order));
    }
    await core.cache.session.rebuild();
}
