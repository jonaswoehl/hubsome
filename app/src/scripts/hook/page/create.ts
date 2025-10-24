import type { Page, PageInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (pageData: PageInsert): Promise<Page> {
    const { slug } = pageData;
    if (!slug) {
        throw "missing slug";
    }
    shared.slug.validate(slug);
    const uuid = await database.page.data.create(pageData);
    const pageCreated = await database.page.data.get(uuid);
    if (!pageCreated) {
        throw `page with uuid ${uuid} not found`;
    }
    const extended = await database.page.shared.extend(pageCreated);
    await core.cache.core.addResource("page", uuid);
    await locale.dictionary.indexSite("page", extended);
    await core.cache.core.initializeResource("locale");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("page", "uuid", uuid);
}
