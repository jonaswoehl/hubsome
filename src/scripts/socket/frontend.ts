import type {
    Article,
    Cart,
    Country,
    Member,
    MemberConfig,
    PaymentMethod,
    Session,
    SocketClient
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import hook from "@src/scripts/hook/index.js";
import core from "@src/scripts/core/index.js";

export default async function (
    socket: SocketClient,
    sessionData: SocketClient["session"]
) {
    // add the socket to a room identified by the session id to allow communication outside of this scope
    socket.join(sessionData.session_id);
    async function getSessionMember() {
        if (!sessionData.data?.member?.uuid) {
            return null;
        }
        const member = await database.member.data.get(
            sessionData.data.member.uuid
        );
        return member;
    }
    // --------------------------------------------------
    // routes
    // --------------------------------------------------
    socket.on("member/config/get", async function () {
        try {
            const member = await getSessionMember();
            if (!member) {
                throw "can not find session member";
            }
            const config = await database.member.config.getCustom(member.uuid);
            socket.emit("member/config/get", {
                status: "success",
                config: config
            });
        } catch (error) {
            socket.emit("member/config/get", {
                status: "error",
                error
            });
        }
    });
    socket.on("member/config/update", async function (data: MemberConfig) {
        try {
            const member = await getSessionMember();
            if (!member) {
                throw "can not find session member";
            }
            if (typeof data == "object") {
                await database.member.config.updateCustom(data, member.uuid);
            }
            socket.emit("member/config/update", {
                status: "success"
            });
        } catch (error) {
            socket.emit("member/config/update", {
                status: "error",
                error
            });
        }
    });

    // --------------------------------------------------
    // paypal
    // --------------------------------------------------
    const paypalOrderCartMap = new Map();
    socket.on(
        "paypal/create-order",
        async function (data: {
            type: "article" | "cart";
            uuid: Article["uuid"] | Cart["uuid"];
            /** if no specific payment method uuid is provided, the default paypal method is used */
            payment_method_uuid?: PaymentMethod["uuid"];
        }) {
            try {
                const cartData: Cart = await (async function () {
                    switch (data.type) {
                        case "article":
                            const { resource, uuid } =
                                socket.session.data?.issuer?.frontend ?? {};
                            if (!resource || !uuid) {
                                throw "can not get issuer from session data";
                            }
                            const cartData = await hook["cart/initialize"](
                                resource,
                                uuid,
                                "paypal"
                            );
                            await hook["cart/add-article"](
                                cartData.uuid,
                                data.uuid
                            );
                            return cartData;
                        case "cart":
                            return await hook["cart/get"](data.uuid);
                        default:
                            throw `invalid type ${data.type}; valid types are article and cart`;
                    }
                })();
                if (!cartData) {
                    throw "can not get cart data for session issuer";
                }
                const orderId = await hook[
                    "payment_method/paypal/create-order"
                ](cartData.uuid, data.payment_method_uuid);
                paypalOrderCartMap.set(orderId, cartData.uuid);
                socket.emit("paypal/order-id", orderId);
            } catch (error) {
                console.log(error);
            }
        }
    );

    socket.on(
        "paypal/order-status",
        async function (data: {
            status: "approved";
            paypal_order_id: string;
            paypal_payer_id: string;
            paypal_payment_id: string;
            /** if no specific payment method uuid is provided, the default paypal method is used */
            payment_method_uuid: PaymentMethod["uuid"];
        }) {
            try {
                const { resource, uuid } =
                    socket.session.data?.issuer?.frontend ?? {};
                if (!resource || !uuid) {
                    throw "can not get issuer resource from session data";
                }
                switch (data.status) {
                    case "approved":
                        const paypalOrderConfirmation = await hook[
                            "payment_method/paypal/get-order-confirmation"
                        ](data.paypal_order_id);
                        const cartData = await hook["cart/get"](
                            paypalOrderCartMap.get(data.paypal_order_id)
                        );
                        const paypalShippingData =
                            paypalOrderConfirmation.purchase_units.at(
                                0
                            ).shipping;
                        const payerCountry =
                            core.cache.core.getResourceByKey<Country>(
                                "country",
                                "iso_code_a2",
                                paypalShippingData.address.country_code.toLowerCase()
                            );
                        const orderCreatedData = await hook[
                            "order/create-from-cart"
                        ](cartData.uuid, {
                            resource,
                            resource_uuid: uuid,
                            shipment_street:
                                paypalShippingData.address.address_line_1,
                            shipment_street_number:
                                paypalShippingData.address.address_line_1,
                            shipment_city:
                                paypalShippingData.address.admin_area_1,
                            shipment_postal_code:
                                paypalShippingData.address.postal_code,
                            shipment_country_uuid: payerCountry.uuid,
                            invoice_street:
                                paypalShippingData.address.address_line_1,
                            invoice_street_number: null,
                            invoice_city:
                                paypalShippingData.address.admin_area_1,
                            invoice_postal_code:
                                paypalShippingData.address.postal_code,
                            invoice_country_uuid: payerCountry.uuid,
                            status: "confirmed",
                            source: "core"
                        });
                        const paymentData = {
                            payment_method_uuid: data.payment_method_uuid,
                            order_uuid: orderCreatedData.uuid,
                            amount: orderCreatedData.total.gross.price_sales,
                            config: new database.payment.shared.PaypalPaymentConfigInit(
                                data.paypal_order_id,
                                data.paypal_payer_id,
                                data.paypal_payment_id
                            ),
                            created_by: "core"
                        };
                        await hook["payment/create"](
                            orderCreatedData.uuid,
                            paymentData
                        );
                        paypalOrderCartMap.delete(data.paypal_order_id);
                        break;
                }
            } catch (error) {
                console.log(error);
            }
        }
    );
}
