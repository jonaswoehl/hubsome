import type { SubscriptionPlanRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<SubscriptionPlanRaw[] | null> {
    const result = await connection.query<SubscriptionPlanRaw>("SELECT * FROM subscription_plan");
    return result.rows.length > 0 ? result.rows : null;
}
