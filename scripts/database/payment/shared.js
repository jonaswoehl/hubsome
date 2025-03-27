class paypalPaymentConfigInit {
    constructor() {
        this.order_id = null;
        this.payer_id = null;
        this.payment_id = null;
    }
}
import * as payment_method from "../payment_method/index.js";
const database = {
    payment_method
};

/**
 *
 * @param {import("@hubsome/types").Payment} paymentItem
 * @returns {Promise<import("@hubsome/types").Payment>}
 */
async function extend(paymentItem) {
    if (paymentItem.config) {
        paymentItem.config = JSON.parse(paymentItem.config);
    }
    paymentItem.payment_method = await database.payment_method.data.get(
        paymentItem.payment_method_uuid
    );
    if (paymentItem.payment_method) {
        await database.payment_method.shared.extend(paymentItem.payment_method);
    }
    paymentItem._resource = "payment";
    return paymentItem;
}

export { paypalPaymentConfigInit, extend };
