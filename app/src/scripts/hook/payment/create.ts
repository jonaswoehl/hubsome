import type { Payment, PaymentInsert, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    orderUuid: ResourceUUID,
    paymentData: PaymentInsert
): Promise<Payment> {
    const uuid = await database.payment.data.create(paymentData);
    await database.resource_has_resource.data.add(
        orderUuid,
        "order",
        uuid,
        "payment",
        "payment"
    );
    await core.cache.core.addResource("payment", uuid);
    await core.cache.core.initializeResource("order");
    await core.cache.session.rebuild("backend");
    return core.cache.core.getResourceByKey("payment", "uuid", uuid);
}
