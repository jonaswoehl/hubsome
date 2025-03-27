import { get, update } from "../../database/template/data.js";
import { extendableResources } from "../../database/template/shared.js";
import { updateExtendableResources } from "../../database/resource_has_resource/all.js";
import {
    updateResource,
    initializeResource,
    getResourceByKey
} from "../../core/cache/core.js";
import { indexSite } from "../../locale/dictionary.js";
import { rebuild } from "../../core/cache/session.js";

/**
 *
 * @param {import("@hubsome/types").Template} templateData
 */
export default async function (templateData) {
    try {
        const { uuid } = templateData;
        const templateDataCurrent = await get(uuid);
        if (!templateDataCurrent) {
            throw `template with uuid ${uuid} not found in database`;
        }
        await update(templateData);
        await updateExtendableResources(
            "template",
            templateData,
            extendableResources
        );
        await updateResource("template", uuid);
        await indexSite("template", templateData);
        await initializeResource("locale");
        await rebuild();
        return getResourceByKey("template", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
