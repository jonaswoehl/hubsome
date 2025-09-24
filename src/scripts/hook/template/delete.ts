import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (templateUuid: ResourceUUID): Promise<void> {
    const templateData = await database.template.data.get(templateUuid);
    if (!templateData) {
        throw `can not find template with uuid ${templateUuid}`;
    }
    if (templateData.default) {
        throw `not allowed to delete default template`;
    }
    await database.template.data.remove(templateUuid);
    await core.cache.core.initializeResource("template");
    await core.cache.session.rebuild("backend");
    if (templateData.type === "partial") {
        core.engine.frontend.unregisterPartial(templateData.code);
        core.engine.initializeFrontend();
    }
}
