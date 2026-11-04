import type {
    Member,
    MemberTemplate,
    MemberUpdate,
    ResourceIdentifier
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { transaction } from "@src/scripts/database/setup/connection.js";

export default async function (
    memberData: MemberUpdate,
    resourceCode?: ResourceIdentifier
): Promise<Member | MemberTemplate> {
    const { uuid } = memberData;
    // the fields are checked first (e.g. a required one left empty), then the member and its fields are written together
    const fieldExtracted = await hook["field/extract"](resourceCode ?? "member", memberData);
    await transaction(async client => {
        await database.member.data.update(memberData, resourceCode, client);
        await database.field.shared.updateResourceFields(resourceCode ?? "member", uuid, fieldExtracted, client);
    });
    if (resourceCode) {
        await core.cache.core.setCustomResourceItem(resourceCode, uuid);
    } else {
        await core.cache.core.updateResource("member", uuid);
    }
    await core.cache.core.initializeResource("business");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey(
        resourceCode ?? "member",
        "uuid",
        uuid
    );
}
