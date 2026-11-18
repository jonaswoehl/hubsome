import hook from "@src/scripts/hook/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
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
        throw new StatusError(401, "api_required", "an order is created by an api key");
    }
    throw new StatusError(501, "not_implemented", "orders can not be created through the api yet");
    // const orderCreated = await hook["order/create"](
    //     orderData,
    //     body.article
    // );
    // return orderCreated;
}
