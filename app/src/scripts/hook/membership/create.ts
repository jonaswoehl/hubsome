import type { Membership, MembershipInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (membershipData: MembershipInsert): Promise<Membership> {
    const uuid = await database.membership.data.create(membershipData);
    await core.cache.core.addResource("membership", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("membership", "uuid", uuid);
}
