import type { Page, PageUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (pageData: PageUpdate) {
    const pageCurrent = await database.page.data.get(pageData.uuid);
    if (!pageCurrent) {
        throw `can not find page with uuid ${pageData.uuid}`;
    }
    const { uuid, slug } = pageData;
    if (!slug) {
        throw "no slug provided";
    }
    if (pageCurrent.slug !== slug) {
        shared.slug.validate(slug);
    }
    await database.page.data.update(pageData);
    await database.resource_has_resource.all.updateExtendableResources(
        "page",
        pageData,
        database.page.shared.extendableResources
    );
    const fieldExtracted = await hook["field/extract"]("page", pageData);
    for (const { code, value } of fieldExtracted ?? []) {
        const fieldData = await database.field.data.getByCode(code, "page");
        if (!fieldData) {
            throw `field with code ${code} not found`;
        }
        await database.field.shared.updateResourceField(
            "page",
            uuid,
            value,
            fieldData
        );
    }
    await core.cache.core.updateResource("page", pageData.uuid);
    const pageUpdated = core.cache.core.getResourceByKey<Page>(
        "page",
        "uuid",
        uuid
    );
    await locale.dictionary.indexSite("page", pageUpdated);
    for (const resource of ["locale", "navigation"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return pageUpdated;
}
