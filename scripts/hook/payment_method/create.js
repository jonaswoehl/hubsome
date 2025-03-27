import { getResourceByKey, addResource } from "../../core/cache/core.js";
import { create } from "../../database/payment_method/data.js";
import { typeValid } from "../../database/payment_method/shared.js";
const database = {
    payment_method: {
        data: {
            create
        }
    }
};
import { create as createUuid } from "../../shared/uuid.js";
import { rebuild } from "../../core/cache/session.js";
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
        const uuid = createUuid();
        paymentMethodData.uuid = uuid;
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
        await database.payment_method.data.create(paymentMethodData);
        await addResource("payment_method", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("payment_method", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
