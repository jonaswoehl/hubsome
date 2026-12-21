import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import type { Business, BusinessInsert } from "@src/types/index.js";

export default async function (
    businessData: BusinessInsert,
    options?: {
        /** skip rebuilding the core cache, can be helpful for performance improvements when batch creating */
        cache_rebuild?: boolean;
    }
): Promise<Business | void> {
    const uuid = shared.uuid.create();
    businessData.uuid = uuid;
    await database.business.data.create(businessData);
    // the tags and the custom fields, as `business/update` writes them
    await database.resource_has_resource.all.updateExtendableResources(
        "business",
        businessData,
        database.business.shared.extendableResources
    );
    const fieldExtracted = await hook["field/extract"]("business", businessData);
    await database.field.shared.updateResourceFields("business", uuid, fieldExtracted);
    if (options?.cache_rebuild === false) {
        return;
    }
    await core.cache.core.addResource("business", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Business>("business", "uuid", uuid);
}
