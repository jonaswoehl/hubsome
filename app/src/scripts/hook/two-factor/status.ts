import type { ResourceIdentifier, ResourceUUID, TwoFactorStatus } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/** 
 * whether an account has a second factor, without its secret - null for none or one still being set up 
 */
export default async function (resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<TwoFactorStatus | null> {
    const item = await database.two_factor.data.getByResource(resource, resourceUuid);
    if (!item?.active) {
        return null;
    }
    return {
        active: true,
        confirmed_at: item.confirmed_at,
        last_used_at: item.last_used_at,
        recovery_count: item.recovery_code?.length ?? 0
    };
}
