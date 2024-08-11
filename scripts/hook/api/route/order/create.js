import hookOrderCreate from "../../../order/create.js"
const hook = {
    "order/create": hookOrderCreate
}

export default async function (apiData, sessionId, body, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const orderData = {
            resource: "api",
            resource_uuid: apiData.uuid
        }
        const orderCreated = await hook["order/create"](orderData, body.article);
        return orderCreated
    } catch(error) {
        throw error
    }
}