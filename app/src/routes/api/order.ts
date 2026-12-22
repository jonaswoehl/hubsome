import type { API, HTTPRequest, HTTPResponse, Order, ResourceUUID } from "@src/types/index.js";

import express from "express";
import bodyParser from "body-parser";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { assertApiResourceAccess, filterApiReachable } from "@src/scripts/api/guard.js";
import { getOpenInvoice } from "@src/scripts/invoice/automatic.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { handleApi, sendError } from "./shared.js";
import * as config from "@src/config.js";

/**
 * the checkout of an order through the api and its invoice - reading orders is the generic endpoint's
 *
 * - `POST /` an order, see hook/api/route/order/create.ts
 * - `POST /:uuid/invoice` makes the invoice of the order (`{ paid }`, optional)
 * - `GET /:uuid/invoice` the invoice as a pdf, `GET /:uuid/invoice/:invoice` a certain one, e.g. a cancellation
 */
const router = express.Router();

router.post("/", bodyParser.json({ limit: config.app.body_limit }), handleApi((apiData, req) => hook["api/route/order/create"](apiData, req.body)));

/** 
 * the order, if the key reaches it 
 */
function getOrder(apiData: API, uuid: ResourceUUID): Order {
    const order = core.cache.core.findResourceByKey<Order>("order", "uuid", uuid);
    if (!order || filterApiReachable(apiData, "order", [order as unknown as Record<string, unknown>]).length === 0) {
        throw new StatusError(404, "not_found", `order ${uuid} not found`);
    }
    return order;
}

router.post("/:uuid/invoice", bodyParser.json({ limit: config.app.body_limit }), handleApi<{ uuid: string }>(async (apiData, req) => {
    assertApiResourceAccess(apiData, "order", "create");
    const order = getOrder(apiData, req.params.uuid);
    const paid = (req.body as { paid?: unknown } | undefined)?.paid;
    if (paid !== undefined && typeof paid !== "boolean") {
        throw new StatusError(422, "invalid_body", "paid is true or false");
    }
    const { id: _id, ...invoice } = await hook["order/invoice/create"](order.uuid, { ...(paid !== undefined ? { paid } : {}), created_by: apiData.uuid });
    return invoice;
}));

router.get("/:uuid/invoice{/:invoice}", async (req: HTTPRequest<{ uuid: string; invoice?: string }>, res: HTTPResponse) => {
    try {
        const apiData = res.locals.session.api;
        if (!apiData) {
            throw new StatusError(401, "api_required", "the route is open to api requests with token only");
        }
        assertApiResourceAccess(apiData, "order", "read");
        const order = getOrder(apiData, req.params.uuid);
        const invoice = req.params.invoice
            ? order.invoice?.find(item => item.uuid === req.params.invoice)
            : getOpenInvoice(order);
        if (!invoice) {
            throw new StatusError(404, "invoice_not_found", `the order ${order.reference_number} has no such invoice`);
        }
        const { pdf, name } = await hook["order/invoice/get-pdf"](invoice.uuid);
        return res.status(200).attachment(name).type("application/pdf").send(pdf);
    } catch (error) {
        return sendError(res, error);
    }
});

export default router;
