import type { Membership, MembershipUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (membershipData: MembershipUpdate): Promise<Membership> {
    if (!(await database.membership.data.get(membershipData.uuid))) {
        throw `can not find membership with uuid ${membershipData.uuid}`;
    }
    await database.membership.data.update(membershipData);
    await core.cache.core.updateResource("membership", membershipData.uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("membership", "uuid", membershipData.uuid);
}
