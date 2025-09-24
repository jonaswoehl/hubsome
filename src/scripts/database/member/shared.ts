import type { Business, Member, MemberTemplate } from "@types";

import database from "@src/scripts/database/index.js";
import { decrypt } from "@src/scripts/shared/password.js";

type ExtendOptions = {
    business?: Business;
};

export async function extend(
    memberItem: Member | MemberTemplate,
    options?: ExtendOptions
): Promise<Member | MemberTemplate> {
    if (memberItem.password) {
        memberItem.password = decrypt(memberItem.password);
    }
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
        const events = await database.event.data.getByResource(
            "member",
            memberItem.uuid
        );
        if (!events) {
            return null;
        }
        const extended = [];
        for (const item of events) {
            extended.push(database.event.shared.extend(item));
        }
        return extended;
    })();
    memberItem.gender = await (async () => {
        if (!memberItem.gender_uuid) {
            throw `no gender assigend to member`;
        }
        const gender = await database.gender.data.get(memberItem.gender_uuid);
        if (!gender) {
            throw `gender with uuid ${memberItem.gender_uuid} not found`;
        }
        return database.gender.shared.extend(gender);
    })();
    database.field.shared.markField("member", memberItem);
    await database.field.shared.extendFieldData(memberItem);
    memberItem._resource = "member";
    return memberItem;
}
