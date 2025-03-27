import { getResourceByKey } from "../core/cache/core.js";
import * as database from "../database/index.js";
import { paypalPaymentConfigInit } from "../database/payment/shared.js";
import hook from "../hook/index.js";

export default async function (socket, sessionData) {
    // add the socket to a room identified by the session id to allow communication outside of this scope
    socket.join(sessionData.session_id);
    /**
     *
     * @returns
     */
    function getSessionMember() {
        return new Promise(async function (resolve, reject) {
            try {
                if ("member" in sessionData.data) {
                    const member = await database.member.data.get(
                        sessionData.data.member.uuid
                    );
                    resolve(member);
                } else {
                    resolve(null);
                }
            } catch (error) {
                reject(error);
            }
        });
    }
    /**
     *
     * @returns
     */
    function getSessionAdvisor() {
        return new Promise(async function (resolve, reject) {
            try {
                if ("advisor" in sessionData.data) {
                    const advisor = await database.advisor.data.get(
                        sessionData.data.advisor.uuid
                    );
                    resolve(advisor);
                } else {
                    resolve(null);
                }
            } catch (error) {
                reject(error);
            }
        });
    }
    // --------------------------------------------------
    // routes
    // --------------------------------------------------
    socket.on("advisor/config/get", async function (callback) {
        try {
            const advisor = await getSessionAdvisor();
            const config = await database.advisor.config.getCustom(
                advisor.uuid
            );
            callback({
                status: "success",
                config: config
            });
        } catch (error) {
            callback("advisor/config/get", {
                status: "error",
                error: error
            });
        }
    });
    socket.on("advisor/config/update", async function (data, callback) {
        try {
            const advisor = await getSessionAdvisor();
            if (typeof data == "object") {
                await database.advisor.config.updateCustom(data, advisor.uuid);
            }
            callback({
                status: "success"
            });
        } catch (error) {
            callback({
                status: "error",
                error: error
            });
        }
    });
    socket.on("advisor/config/reset", async function (data, callback) {
        try {
            const advisor = await getSessionAdvisor();
            await database.advisor.config.resetCustom(advisor.uuid);
            callback({
                status: "success"
            });
        } catch (error) {
            callback({
                status: "error",
                error: error
            });
        }
    });
    socket.on("member/config/get", async function () {
        try {
            const member = await getSessionMember();
            const config = await database.member.config.getCustom(member.uuid);
            socket.emit("member/config/get", {
                status: "success",
                config: config
            });
        } catch (error) {
            socket.emit("member/config/get", {
                status: "error",
                error: error
            });
        }
    });
    socket.on("member/config/update", async function (data) {
        try {
            const member = await getSessionMember();
            if (typeof data == "object") {
                await database.member.config.updateCustom(data, member.uuid);
            }
            socket.emit("member/config/update", {
                status: "success"
            });
        } catch (error) {
            socket.emit("member/config/update", {
                status: "error",
                error: error
            });
        }
    });

    // --------------------------------------------------
    // paypal
    // --------------------------------------------------
    const paypalOrderCartMap = new Map();
    socket.on("paypal/create-order", async function (data) {
        try {
            let cartData;
            switch (data.type) {
                case "article":
                    cartData = await hook["cart/initialize"](
                        socket.session.data.issuer.frontend.resource,
                        socket.session.data.issuer.frontend.uuid,
                        "paypal"
                    );
                    await hook["cart/add-article"](cartData.uuid, data.uuid);
                    break;
                case "cart":
                    cartData = await hook["cart/get"](data.uuid);
                    break;
            }
            const orderId = await hook["payment_method/paypal/create-order"](
                cartData.uuid,
                data.payment_method_uuid
            );
            paypalOrderCartMap.set(orderId, cartData.uuid);
            socket.emit("paypal/order-id", orderId);
        } catch (error) {
            console.log(error);
        }
    });

    socket.on("paypal/order-status", async function (data) {
        try {
            const { resource, uuid } = socket.session.data.issuer.frontend;
            switch (data.status) {
                case "approved":
                    const paypalOrderConfirmation = await hook[
                        "payment_method/paypal/get-order-confirmation"
                    ](data.paypal_order_id);
                    const cartData = await hook["cart/get"](
                        paypalOrderCartMap.get(data.paypal_order_id)
                    );
                    const paypalShippingData =
                        paypalOrderConfirmation.purchase_units.at(0).shipping;
                    const payerCountry = getResourceByKey(
                        "country",
                        "iso_code_a2",
                        paypalShippingData.address.country_code.toLowerCase()
                    );
                    const orderData = {
                        resource: resource,
                        resource_uuid: uuid,
                        shipment_street:
                            paypalShippingData.address.address_line_1,
                        shipment_street_number:
                            paypalShippingData.address.address_line_1,
                        shipment_city: paypalShippingData.address.admin_area_1,
                        shipment_postal_code:
                            paypalShippingData.address.postal_code,
                        shipment_country_uuid: payerCountry.uuid,
                        invoice_street:
                            paypalShippingData.address.address_line_1,
                        invoice_street_number: null,
                        invoice_city: paypalShippingData.address.admin_area_1,
                        invoice_postal_code:
                            paypalShippingData.address.postal_code,
                        invoice_country_uuid: payerCountry.uuid,
                        status: "confirmed",
                        source: "paypal"
                    };
                    const orderCreatedData = await hook[
                        "order/create-from-cart"
                    ](cartData.uuid, orderData);
                    const paymentData = {
                        payment_method_uuid: data.payment_method_uuid,
                        order_uuid: orderCreatedData.uuid,
                        amount: orderCreatedData.total.gross.price_sales,
                        config: new paypalPaymentConfigInit(),
                        created_by: "core"
                    };
                    paymentData.config.order_id = data.paypal_order_id;
                    paymentData.config.payer_id = data.paypal_payer_id;
                    paymentData.config.payment_id = data.paypal_payment_id;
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
    });
}
