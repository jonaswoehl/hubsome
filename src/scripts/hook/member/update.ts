import type {
    Member,
    MemberTemplate,
    MemberUpdate,
    ResourceIdentifier
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    memberData: MemberUpdate,
    resourceCode?: ResourceIdentifier
): Promise<Member | MemberTemplate> {
    const { uuid } = memberData;
    await database.member.data.update(memberData, resourceCode);
    if (memberData.field && memberData.field.length > 0) {
        for (const { code, value } of memberData.field) {
            const fieldData = await database.field.data.getByCode(
                code,
                "member"
            );
            if (!fieldData) {
                throw `field with code ${code} not found`;
            }
            await database.field.shared.updateResourceField(
                resourceCode ?? "member",
                uuid,
                value,
                fieldData
            );
        }
    }
    await core.cache.core.updateResource(
        "member",
        uuid,
        resourceCode ? { resource_alias: resourceCode } : undefined
    );
    if (resourceCode) {
        await core.cache.core.initializeResource("resource");
    }
    await core.cache.core.initializeResource("business");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey(
        resourceCode ?? "member",
        "uuid",
        uuid
    );
}
