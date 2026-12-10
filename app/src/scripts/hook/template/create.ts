import type { Template, TemplateInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (
    templateData: TemplateInsert
): Promise<Template> {
    shared.identifier.assert("template", templateData.code);
    const uuid = await database.template.data.create(templateData);
    await core.cache.core.addResource("template", uuid);
    await core.cache.session.rebuild("backend");
    if (templateData.type === "partial") {
        core.engine.initializeFrontend();
    }
    return core.cache.core.getResourceByKey("template", "uuid", uuid);
}
