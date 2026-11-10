import type { Business, Member, MemberTemplate } from "@types";

import database from "@src/scripts/database/index.js";

type ExtendOptions = {
    business?: Business;
};

export async function extend(
    memberItem: Member | MemberTemplate,
    options?: ExtendOptions
): Promise<Member | MemberTemplate> {
    memberItem.has_password = typeof memberItem.password === "string" && memberItem.password.length > 0;
    // hide the password from the render context
    memberItem.password = null;
    memberItem.has_two_factor = await database.two_factor.data.isActive(memberItem._resource_alias ?? "member", memberItem.uuid);
    if (options?.business) {
        memberItem.business = { ...options.business };
    } else {
        memberItem.business = await (async () => {
            if (!memberItem.business_uuid) {
                return null;
            }
            const business = await database.business.data.get(
                memberItem.business_uuid
            );
            if (!business) {
                throw `business with uuid ${memberItem.business_uuid} not found`;
            }
            return await database.business.shared.extend(business);
        })();
    }
    memberItem.event = await (async () => {
        const events = await database.event.data.list(
            "member",
            memberItem.uuid,
            { limit: 20 }
        );
        if (events.length === 0) {
            return null;
        }
        const extended = [];
        for (const item of events) {
            extended.push(database.event.shared.extend(item));
        }
        return extended;
    })();
    memberItem.gender = await (async () => {
        // the column is nullable and nothing forces a gender on a member
        if (!memberItem.gender_uuid) {
            return null;
        }
        const gender = await database.gender.data.get(memberItem.gender_uuid);
        if (!gender) {
            throw `gender with uuid ${memberItem.gender_uuid} not found`;
        }
        return database.gender.shared.extend(gender);
    })();
    // a custom resource built on the member template has fields of its own
    database.field.shared.markField(
        (memberItem as { _resource_alias?: string })._resource_alias ?? "member",
        memberItem
    );
    await database.field.shared.extendFieldData(memberItem);
    memberItem._resource = "member";
    return memberItem;
}
