import type { Cookie, CookieUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (cookieData: CookieUpdate): Promise<Cookie> {
    if (!cookieData) {
        throw "no cookie data provided";
    }
    const { uuid } = cookieData;
    shared.identifier.assert("cookie", cookieData.code, { uuid: cookieData.uuid });
    await database.cookie.data.update(cookieData);
    await core.cache.core.updateResource("cookie", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Cookie>("cookie", "uuid", uuid);
}
