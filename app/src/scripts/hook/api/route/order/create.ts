import hook from "@src/scripts/hook/index.js";
import type { API, Order, SessionId } from "@src/types/index.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    body: any
): Promise<void> {
    if (arguments.length === 2) {
        apiData = null;
        sessionId = arguments[0];
        body = arguments[1];
    }
    const orderData = apiData
        ? {
              resource: "api",
              resource_uuid: apiData.uuid
          }
        : null;
    if (!orderData) {
        throw "";
    }
    // const orderCreated = await hook["order/create"](
    //     orderData,
    //     body.article
    // );
    // return orderCreated;
}
