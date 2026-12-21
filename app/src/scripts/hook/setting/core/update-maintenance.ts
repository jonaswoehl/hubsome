import type {
    ResourceUUID,
    Setting,
    SettingCoreStatus
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

/**
 * switches the maintenance mode of the website on or off - visitors get the view `maintenance` with the status 503,
 * users signed in to the backend the website as it is
 */
export default async function (
    maintenance: SettingCoreStatus["maintenance"],
    updatedBy?: ResourceUUID | null
): Promise<SettingCoreStatus["maintenance"]> {
    if (typeof maintenance?.active !== "boolean") {
        throw "the maintenance mode needs active as true or false";
    }
    if (maintenance.message !== undefined && maintenance.message !== null && typeof maintenance.message !== "string") {
        throw "the message of the maintenance mode must be a text";
    }
    await database.setting.core.status.updateMaintenance(maintenance, updatedBy);
    await core.cache.core.initializeResource("setting");
    await core.cache.session.rebuild();
    return core.cache.core.get<Setting>("setting").core.status.maintenance;
}
