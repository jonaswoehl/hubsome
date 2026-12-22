import type { Template, TemplateUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";
import { assertUnlocked } from "./locked.js";

export default async function (
    templateData: TemplateUpdate
): Promise<Template> {
    const { uuid, code } = templateData;
    const templateDataCurrent = await database.template.data.get(uuid);
    if (!templateDataCurrent) {
        throw `template with uuid ${uuid} not found in database`;
    }
    // a default template keeps its type, kind and code - hubsome finds it by them
    assertUnlocked(templateDataCurrent, templateData);
    shared.identifier.assert("template", code, { uuid });
    await database.template.data.update(templateData);
    await database.resource_has_resource.all.updateExtendableResources(
        "template",
        templateData,
        database.template.shared.extendableResources
    );
    await core.cache.core.updateResource("template", uuid);
    const templateUpdated = core.cache.core.getResourceByKey<Template>(
        "template",
        "uuid",
        uuid
    );
    await locale.dictionary.indexSite("template", templateUpdated);
    await core.cache.core.initializeResource("locale");
    await core.cache.session.rebuild();
    if (templateData.type === "partial") {
        core.engine.initializeFrontend();
    }
    return templateUpdated;
}
