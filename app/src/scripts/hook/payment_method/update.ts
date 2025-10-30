import type {
    PaymentMethod,
    PaymentMethodPaypalRaw,
    PaymentMethodUpdate,
    PaypalPaymentMethodConfig
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

import { typeValid } from "@src/scripts/database/payment_method/shared.js";

export default async function (
    paymentMethodData: PaymentMethodUpdate
): Promise<PaymentMethod> {
    const { uuid } = paymentMethodData;
    if (
        !typeValid.some(function (item) {
            return item.id === paymentMethodData.type;
        })
    ) {
        throw `invalid payment_method type ${paymentMethodData.type}; valid types are ${typeValid
            .map(function (item) {
                return item.id;
            })
            .join(", ")}`;
    }
    switch (paymentMethodData.type) {
        case "paypal":
            const { validateValue, getValidValues } =
                new database.payment_method.shared.PayPalConfigInit();
            for (const [key, value] of Object.entries(
                paymentMethodData.config.button
            )) {
                if (
                    !validateValue(
                        key as keyof PaypalPaymentMethodConfig["button"],
                        value
                    )
                ) {
                    throw `invalid value ${value} for ${key}; valid options are ${getValidValues(key as keyof PaypalPaymentMethodConfig["button"]).join(", ")}`;
                }
            }
            break;
    }
    await database.payment_method.data.update(paymentMethodData);
    await core.cache.core.updateResource("payment_method", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("payment_method", "uuid", uuid);
}
