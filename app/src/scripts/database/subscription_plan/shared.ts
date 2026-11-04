import type { SubscriptionPlan, SubscriptionPlanRaw } from "@types";

export async function extend(planItem: SubscriptionPlanRaw): Promise<SubscriptionPlan> {
    const item = planItem as SubscriptionPlanRaw & SubscriptionPlan;
    item._resource = "subscription_plan";
    // decimal columns come as text
    item.price = Number(item.price);
    return item as SubscriptionPlan;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
