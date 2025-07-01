import * as database from "../../database/index.js";
import * as core from "../../core/index.js";
import * as shared from "../../shared/index.js";
import extract from "../field/extract.js";

/**
 * 
 * @param {import("@hubsome/types").SharedTemplate} sharedData 
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode 
 * @returns {Promise<import("@hubsome/types").SharedTemplate>}
 */
export default async function (sharedData, resourceCode) {
    const { uuid, slug } = sharedData;
    const dataCurrent = (uuid || slug) ? (uuid ? await database.shared.data.get(uuid, resourceCode) : await database.shared.data.getBySlug(slug, resourceCode)) : null;
    const dataUpdated = dataCurrent ?? sharedData;
    if (!dataUpdated.uuid) {
        dataUpdated.uuid = shared.uuid.create()
    }
    const fieldsExtracted = await extract(resourceCode, sharedData);
    if (dataCurrent) {
        const updated = fieldsExtracted.some(function(item) {
            return dataCurrent[item.code] !== sharedData[item.code]
        });
        if (!updated) {
            return
        }
        await database.shared.data.update({
            ...dataCurrent,
            ...sharedData
        }, resourceCode);
    } else {
        await database.shared.data.create(sharedData, resourceCode);
    }
    for (const { code, value } of fieldsExtracted ?? []) {
        const fieldData = await database.field.data.getByCode(code, resourceCode);
        if (!fieldData) {
            throw `field with code ${code} not found`;
        }
        await database.field.shared.updateResourceField(
            resourceCode,
            dataUpdated.uuid,
            value,
            fieldData
        );
    }
    await core.cache.core.initializeResource("resource");
    // await core.cache.core[dataCurrent ? "updateResource" : "addResource"]("shared", dataUpdated.uuid, {
    //     resource_alias: resourceCode
    // });
    // await core.cache.core.initializeResource("resource");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey(resourceCode, "uuid", dataUpdated.uuid);
}