import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { getEventContext } from "@src/scripts/hook/event/context.js";

import type { Business, Setting } from "@src/types/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (uuid: Business["uuid"]): Promise<void> {
    await handleOnDelete("business", uuid);
    // the settings name no business that is gone - the cache of the settings could not be built anymore. the invoices
    // are written by the business of the brand again. first, so an error leaves no setting with a deleted business
    const { brand, invoice } = core.cache.core.get<Setting>("setting").core;
    const resources = ["business", "file"];
    if (brand.business.uuid === uuid) {
        await database.setting.core.brand.updateBusiness(null);
        resources.push("setting");
    }
    if (invoice.business?.uuid === uuid) {
        // a script or a job deletes without a user
        const updatedBy = getEventContext()?.created_by ?? "core";
        await database.setting.core.invoice.update({ ...invoice, business: { uuid: null } }, updatedBy);
        resources.push("setting");
    }
    await database.business.data.remove(uuid);
    await database.resource_has_resource.all.removeResource("business", uuid);
    await hook["file/media/delete-for-resource"]("business", uuid, null, { event: false });
    for (const resource of new Set(resources)) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
