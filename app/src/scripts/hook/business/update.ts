import type { Business, BusinessUpdate, Setting } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import linkage from "@src/scripts/linkage/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (businessData: BusinessUpdate): Promise<Business> {
    const { uuid } = businessData;
    await database.business.data.update(businessData);
    await database.resource_has_resource.all.updateExtendableResources(
        "business",
        businessData,
        database.business.shared.extendableResources
    );
    const fieldExtracted = await hook["field/extract"]("business", businessData);
    await database.field.shared.updateResourceFields("business", uuid, fieldExtracted);
    await core.cache.core.updateResource("business", uuid);
    // the settings hold a copy of the business of the brand
    const { brand } = core.cache.core.get<Setting>("setting").core;
    if (brand.business.uuid === uuid) {
        await core.cache.core.initializeResource("setting");
    }
    await core.cache.session.rebuild();
    linkage.server.triggerUpdate("business");
    return core.cache.core.getResourceByKey<Business>("business", "uuid", uuid);
}
