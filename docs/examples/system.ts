// the examples of the hooks of the system for docs/hooks.md - checked by the compiler (npm run docs:examples), never
// run. what lies between `// #region <hook>` and `// #endregion` is shown with the hook, the comment `// →` is what it
// returns
import type { API, ContextShared, Event, Page, ResourceUUID } from "@hubsome/types";

declare const utility: ContextShared;
declare const orderUuid: ResourceUUID;
declare const eventUuid: ResourceUUID;
declare const memberUuid: ResourceUUID;
declare const ticketUuid: ResourceUUID;
declare const apiKey: API;

export async function eventCreate(): Promise<void> {
    // #region event/create
    // an event of the extension shipping on an order - its handlers (`utility.event.on("order.parcel.ship", …)`)
    // and the webhooks subscribed to it get it in the background. the parts of the type are split by `/`, never `.`
    const event = await utility.hook["event/create"]({
        resource: "order",
        resource_uuid: orderUuid,
        event: "parcel/ship",
        source: "shipping",
        data: { carrier: "DHL", tracking: "00340434161094042557" },
        created_by: memberUuid
    });
    // → { uuid: "3b9e…", resource: "order", resource_uuid: "a1f0…", event: "parcel/ship", source: "shipping",
    //     data: { carrier: "DHL", tracking: "0034…" }, created_at: …, created_by: "5d2c…", _resource: "event", … }
    // #endregion
    void (event satisfies Event);
}

export async function eventGetByResource(): Promise<void> {
    // #region event/get-by-resource
    // the last five parcels the extension shipping recorded on an order, the newest first - without a filter the
    // whole history of the order, the events of hubsome included
    const event = await utility.hook["event/get-by-resource"]("order", orderUuid, {
        source: "shipping",
        event: ["parcel/ship", "parcel/return"],
        limit: 5
    });
    // → [{ uuid: "3b9e…", event: "parcel/ship", source: "shipping", data: { carrier: "DHL", … }, created_at: …, … }]
    // #endregion
    void event;
}

export async function eventUpdate(): Promise<void> {
    // #region event/update
    // the tracking number was wrong - only the extension named as `source` may change its own events, a property
    // left out keeps its value and `data` is replaced as a whole. nothing is sent to webhooks or handlers again
    const event = await utility.hook["event/update"](
        eventUuid,
        { data: { carrier: "DHL", tracking: "00340434161094042564" } },
        "shipping"
    );
    // → { uuid: "3b9e…", event: "parcel/ship", source: "shipping", data: { carrier: "DHL", tracking: "…2564" }, … }
    // #endregion
    void event;
}

export async function eventDelete(): Promise<void> {
    // #region event/delete
    // an event the extension shipping recorded by mistake - the events of hubsome (source `core`) or of another
    // extension throw `event with uuid … does not belong to shipping`
    await utility.hook["event/delete"](eventUuid, "shipping");
    // → nothing
    // #endregion
}

export async function eventDeleteByResource(): Promise<void> {
    // #region event/delete-by-resource
    // hubsome keeps the history of a deleted item - an extension that deletes an item of its custom resource
    // ticket removes the history along with it. a source instead of null removes only the events of that extension
    await utility.hook["shared/delete"](ticketUuid, "ticket");
    await utility.hook["event/delete-by-resource"]("ticket", ticketUuid, null);
    // → nothing
    // #endregion
}

export function renderBarcode(): void {
    // #region render/barcode
    // the barcode of an order as a png to embed in an email - with `output: "base64"` a data url, without it a Buffer
    const barcode = utility.hook["render/barcode"]("CODE128", "A-1042", {
        format: "png",
        output: "base64",
        height: 60
    });
    // → "data:image/png;base64,iVBORw0KGgo…"

    // a QR code as svg: `width` is the size of a module in pixels, `margin` the quiet zone in modules, `level` the
    // error correction
    const qrCode = utility.hook["render/barcode"]("QR", "https://example.com/ticket/7f3a", {
        format: "svg",
        output: "buffer",
        width: 6,
        level: "Q"
    });
    // → <Buffer 3c 3f 78 6d 6c …>
    // #endregion
    void barcode;
    void qrCode;
}

export async function renderQrCode(): Promise<void> {
    // #region render/qr-code
    // this hook does nothing
    await utility.hook["render/qr-code"]();
    // → nothing

    // a QR code is drawn by render/barcode with the type QR
    const qrCode = utility.hook["render/barcode"]("QR", "https://example.com", { format: "png", output: "base64" });
    // → "data:image/png;base64,iVBORw0KGgo…"
    // #endregion
    void qrCode;
}

export function utilityFilterInternalProperty(): void {
    // #region utility/filter-internal-property
    // a custom endpoint of an extension answers with pages: without the internal properties (ids, who wrote them,
    // how their page is rendered) and filtered by the field settings of the API key for page. the pages of the
    // cache are not changed
    const page = utility.hook["cache/get-resource"]<Page>("page") ?? [];
    const result = utility.hook["utility/filter-internal-property"](page, apiKey, { resource: "page" });
    // → [{ uuid: "5c1f…", slug: "about", title: "About us", url: "/about", published: true, … }] - without id,
    //     created_by, updated_by, sitemap_exclude, …
    // #endregion
    void result;
}
