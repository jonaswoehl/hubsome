import type { Business, BusinessUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import linkage from "@src/scripts/linkage/index.js";

export default async function (businessData: Business): Promise<Business> {
    const { uuid } = businessData;
    await database.business.data.update(businessData as BusinessUpdate);
    await database.resource_has_resource.all.updateExtendableResources(
        "business",
        businessData,
        database.business.shared.extendableResources
    );
    if (businessData.field && businessData?.field.length > 0) {
        for (const { code, value } of businessData.field) {
            const fieldData = await database.field.data.getByCode(
                code,
                "business"
            );
            if (!fieldData) {
                throw `field with code ${code} not found`;
            }
            await database.field.shared.updateResourceField(
                "business",
                uuid,
                value,
                fieldData
            );
        }
    }
    await core.cache.core.updateResource("business", uuid);
    await core.cache.session.rebuild();
    linkage.server.triggerUpdate("business");
    return core.cache.core.getResourceByKey<Business>("business", "uuid", uuid);
}
