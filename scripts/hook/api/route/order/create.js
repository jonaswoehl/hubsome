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
        const orderData = await hook["order/create"]("api", apiData.uuid, body.article);
        return orderData
    } catch(error) {
        throw error
    }
}