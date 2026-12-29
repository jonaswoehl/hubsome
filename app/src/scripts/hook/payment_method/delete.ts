import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

/**
 * deletes a payment method along with the subscription plans of articles at it - only while no payment and no subscription refers to it: they are records of the shop and
 * would lose their payment method. a payment method in use can be deactivated instead, then it is no longer offered
 */
export default async function (paymentMethodUuid: ResourceUUID): Promise<void> {
    if (!(await database.payment_method.data.get(paymentMethodUuid))) {
        throw `can not find payment method with uuid ${paymentMethodUuid}`;
    }
    const payments = (await database.payment.all.get())?.filter(item => item.payment_method_uuid === paymentMethodUuid).length ?? 0;
    const subscriptions = (await database.subscription.all.get())?.filter(item => item.payment_method_uuid === paymentMethodUuid).length ?? 0;
    if (payments > 0 || subscriptions > 0) {
        throw `the payment method is used by ${payments} payment(s) and ${subscriptions} subscription(s) - deactivate it instead`;
    }
    await handleOnDelete("payment_method", paymentMethodUuid);
    // the plans of articles at this provider are of no use without it
    for (const plan of (await database.subscription_plan.all.get()) ?? []) {
        if (plan.payment_method_uuid === paymentMethodUuid) {
            await database.subscription_plan.data.remove(plan.uuid);
        }
    }
    await database.resource_has_resource.all.removeResource("payment_method", paymentMethodUuid);
    await database.payment_method.data.remove(paymentMethodUuid);
    await core.cache.core.initializeResource("payment_method");
    await core.cache.session.rebuild();
}
