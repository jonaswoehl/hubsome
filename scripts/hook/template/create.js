import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { create } from "../../database/template/data.js";
import { create as createUuid } from "../../shared/uuid.js";
import { rebuild } from "../../core/cache/session.js";
import { validate } from "../../shared/identifier.js";
import { initializeFrontend } from "../../core/engine/index.js";

/**
 *
 * @param {import("@hubsome/types").Template} templateData
 * @returns {Promise<import("@hubsome/types").Template>}
 */
export default async function (templateData) {
    try {
        const uuid = createUuid();
        templateData.uuid = uuid;
        validate(templateData.code);
        await create(templateData);
        await addResource("template", uuid);
        await rebuild("backend");
        if (templateData.type === "partial") {
            initializeFrontend();
        }
        return getResourceByKey("template", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
