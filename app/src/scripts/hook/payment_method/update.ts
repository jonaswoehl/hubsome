import type {
    PaymentMethod,
    PaymentMethodUpdate,
    PaypalPaymentMethodConfig
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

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
        case "stripe": {
            const { publishable_key, secret_key, webhook_secret, currency } = paymentMethodData.config;
            if (publishable_key && !/^pk_(test|live)_/.test(publishable_key)) {
                throw "the publishable key of stripe starts with pk_test_ or pk_live_";
            }
            if (secret_key && !/^(sk|rk)_(test|live)_/.test(secret_key)) {
                throw "the secret key of stripe starts with sk_test_, sk_live_, rk_test_ or rk_live_";
            }
            if (webhook_secret && !/^whsec_/.test(webhook_secret)) {
                throw "the webhook signing secret of stripe starts with whsec_";
            }
            if (publishable_key && secret_key && publishable_key.includes("_test_") !== secret_key.includes("_test_")) {
                throw "the publishable and the secret key of stripe have to be both test or both live keys";
            }
            if (!/^[a-z]{3}$/.test(currency ?? "")) {
                throw `invalid currency ${currency}; a three letter iso code like eur`;
            }
            break;
        }
    }
    shared.identifier.assert("payment_method", paymentMethodData.code, { uuid: paymentMethodData.uuid });
    await database.payment_method.data.update(paymentMethodData);
    await core.cache.core.updateResource("payment_method", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("payment_method", "uuid", uuid);
}
