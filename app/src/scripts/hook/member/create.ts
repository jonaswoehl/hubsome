import type {
    MemberInsert,
    MemberTemplate,
    ResourceIdentifier
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    memberData: MemberInsert,
    /** in case a custom resource based on the member template should be created */
    resourceCode?: ResourceIdentifier
): Promise<MemberTemplate> {
    const resource = resourceCode ?? "member";
    const fieldsExtracted = await hook["field/extract"](resource, memberData);
    const uuid = await database.member.data.create(memberData, resourceCode);
    await database.field.shared.updateResourceFields(resource, uuid, fieldsExtracted);
    if (resourceCode) {
        await core.cache.core.setCustomResourceItem(resourceCode, uuid);
    } else {
        await core.cache.core.addResource("member", uuid);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey(resource, "uuid", uuid);
}
