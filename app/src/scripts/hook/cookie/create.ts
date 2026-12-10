import type { Cookie, CookieInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (cookieData: CookieInsert): Promise<Cookie> {
    shared.identifier.assert("cookie", cookieData.code);
    const uuid = await database.cookie.data.create(cookieData);
    await core.cache.core.addResource("cookie", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Cookie>("cookie", "uuid", uuid);
}
