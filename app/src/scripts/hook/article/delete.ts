import type { Article } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (articleUuid: Article["uuid"]): Promise<void> {
    await handleOnDelete("article", articleUuid);
    await database.article.data.remove(articleUuid);
    await database.shared.data.remove(articleUuid, "article");
    await hook["file/media/delete-for-resource"]("article", articleUuid, null, { event: false });
    for (const resource of ["article", "file"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
