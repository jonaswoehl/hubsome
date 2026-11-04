import type { Payment, PaymentRaw, PaypalPaymentConfig } from "@types";

export class PaypalPaymentConfigInit implements PaypalPaymentConfig {
    order_id: PaypalPaymentConfig["order_id"];
    payer_id: PaypalPaymentConfig["payer_id"];
    payment_id: PaypalPaymentConfig["payment_id"];
    constructor(orderId: string, payerId: string, paymentId: string) {
        this.order_id = orderId;
        this.payer_id = payerId;
        this.payment_id = paymentId;
    }
}

import database from "@src/scripts/database/index.js";

export async function extend(paymentItem: PaymentRaw): Promise<Payment> {
    paymentItem.payment_method = await database.payment_method.data.get(
        paymentItem.payment_method_uuid
    );
    if (paymentItem.payment_method) {
        await database.payment_method.shared.extend(paymentItem.payment_method);
    }
    paymentItem._resource = "payment";
    return paymentItem as unknown as Payment;
}

/** member access rules (of an admin or an extension) may open it to members - see scripts/shared/visibility.ts */
export const memberAccessAllowed = true;
