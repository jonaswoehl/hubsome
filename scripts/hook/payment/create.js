import {
    getResourceByKey,
    addResource,
    initializeResource
} from "../../core/cache/core.js";
import { create } from "../../database/payment/data.js";
import { add } from "../../database/resource_has_resource/data.js";
const database = {
    payment: {
        data: {
            create
        }
    },
    resource_has_resource: {
        data: {
            add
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
 * @param {import("@hubsome/types").ResourceUUID} orderUuid
 * @param {import("@hubsome/types").Payment} paymentData
 * @returns {Promise<import("@hubsome/types").Payment>}
 */
export default async function (orderUuid, paymentData) {
    try {
        if (!paymentData.uuid) {
            paymentData.uuid = createUuid();
        }
        await database.payment.data.create(paymentData);
        await database.resource_has_resource.data.add(
            orderUuid,
            "order",
            paymentData.uuid,
            "payment",
            "payment"
        );
        await addResource("payment", paymentData.uuid);
        await initializeResource("order");
        await core.cache.session.rebuild("backend");
        return getResourceByKey("payment", "uuid", paymentData.uuid);
    } catch (error) {
        throw error;
    }
}
