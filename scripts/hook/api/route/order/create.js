import hookOrderCreate from "../../../order/create.js";
const hook = {
    "order/create": hookOrderCreate
};

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {object} body
 * @param {string[]} body.article
 * @returns {Promise<import("@hubsome/types").Order>}
 */
export default async function (apiData, sessionId, body) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            body = arguments[1];
        }
        const orderData = {
            resource: "api",
            resource_uuid: apiData.uuid
        };
        const orderCreated = await hook["order/create"](
            orderData,
            body.article
        );
        return orderCreated;
    } catch (error) {
        throw error;
    }
}
