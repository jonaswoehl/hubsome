import type { PaymentMethod, PaymentMethodInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (
    paymentMethodData: PaymentMethodInsert
): Promise<PaymentMethod> {
    if (
        !database.payment_method.shared.typeValid.some(function (item) {
            return item.id === paymentMethodData.type;
        })
    ) {
        throw `invalid payment_method type ${paymentMethodData.type}; valid types are ${database.payment_method.shared.typeValid
            .map((item) => item.id).join(", ")}`;
    }
    shared.identifier.assert("payment_method", paymentMethodData.code);
    const uuid = await database.payment_method.data.create(paymentMethodData);
    await core.cache.core.addResource("payment_method", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("payment_method", "uuid", uuid);
}
