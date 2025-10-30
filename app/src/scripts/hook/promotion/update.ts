import type { Promotion, PromotionUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    promotionData: PromotionUpdate
): Promise<Promotion> {
    const { uuid } = promotionData;
    await database.promotion.data.update(promotionData);
    await database.resource_has_resource.all.updateExtendableResources(
        "promotion",
        promotionData,
        database.promotion.shared.extendableResources
    );
    const fieldExtracted = await hook["field/extract"]("promotion", promotionData);
    for (const { code, value } of fieldExtracted ?? []) {
        const fieldData = await database.field.data.getByCode(
            code,
            "promotion"
        );
        if (!fieldData) {
            throw `field with code ${code} not found`;
        }
        await database.field.shared.updateResourceField(
            "promotion",
            uuid,
            value,
            fieldData
        );
    }
    await core.cache.core.updateResource("promotion", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("promotion", "uuid", uuid);
}
