import { get, remove } from "../../database/template/data.js";
import { rebuild } from "../../core/cache/session.js";
import { initializeResource } from "../../core/cache/core.js";
import { initializeFrontend, frontend } from "../../core/engine/index.js";

/**
 *
 * @param {import("@hubsome/types").Template["uuid"]} templateUuid
 */
export default async function (templateUuid) {
    try {
        const templateData = await get(templateUuid);
        if (templateData.default) {
            throw `not allowed to delete default template`;
        }
        await remove(templateUuid);
        await initializeResource("template");
        await rebuild("backend");
        if (templateData.type === "partial") {
            frontend.unregisterPartial(templateData.code);
            initializeFrontend();
        }
    } catch (error) {
        throw error;
    }
}
