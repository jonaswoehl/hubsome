import { update } from "../../database/payment_method/data.js";
import { typeValid } from "../../database/payment_method/shared.js";
const database = {
    payment_method: {
        data: {
            update
        }
    }
};

import { rebuild } from "../../core/cache/session.js";
import {
    getResourceByKey,
    updateResource,
    initializeResource
} from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").PaymentMethod} paymentMethodData
 * @returns {Promise<import("@hubsome/types").PaymentMethod>}
 */
export default async function (paymentMethodData) {
    try {
        console.log(paymentMethodData);
        const { uuid } = paymentMethodData;
        if (
            !typeValid.some(function (item) {
                return item.id === paymentMethodData.type;
            })
        ) {
            throw `invalid payment_method type ${paymentMethodData.type}; valid types are ${typeValid.map(
                function (item) {
                    return item.id;
                }.join(", ")
            )}`;
        }
        for (const [key, value] of Object.entries(
            paymentMethodData.config.button
        )) {
            if (!paymentMethodData.config.validateValue(key, value)) {
                throw `invalid value ${value} for ${key}; valid options are ${paymentMethodData.config.getValidValues(key).join(", ")}`;
            }
        }
        await database.payment_method.data.update(paymentMethodData);
        await updateResource("payment_method", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("payment_method", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
