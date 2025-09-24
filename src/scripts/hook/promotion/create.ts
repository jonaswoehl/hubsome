import type { Promotion, PromotionInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    promotionData: PromotionInsert
): Promise<Promotion> {
    const uuid = await database.promotion.data.create(promotionData);
    await core.cache.core.addResource("promotion", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("promotion", "uuid", uuid);
}
