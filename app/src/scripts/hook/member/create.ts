import type {
    MemberInsert,
    MemberTemplate,
    ResourceIdentifier
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import hook from "@src/scripts/hook/index.js";
import { getConfigInit } from "@src/scripts/theme/config-init.js";

export default async function (
    memberData: MemberInsert,
    /** in case a custom resource based on the member template should be created */
    resourceCode?: ResourceIdentifier
): Promise<MemberTemplate> {
    if (resourceCode === "member") {
        resourceCode = undefined;
    }
    const resource = resourceCode ?? "member";
    const fieldsExtracted = await hook["field/extract"](resource, memberData);
    const uuid = await database.member.data.create(memberData, resourceCode);
    const init = getConfigInit("member");
    if (init) {
        await database.member.data.setData(uuid, init, resourceCode);
    }
    await database.field.shared.updateResourceFields(resource, uuid, fieldsExtracted);
    if (resourceCode) {
        // the localized copies of the cache too, as `shared/create` does - otherwise every other language shows the old state
        const written = await core.cache.core.setCustomResourceItem(resourceCode, uuid);
        await locale.dictionary.syncResourceItem(resourceCode, uuid, written);
    } else {
        await core.cache.core.addResource("member", uuid);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey(resource, "uuid", uuid);
}
