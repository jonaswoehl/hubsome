import type { WebhookDeliveryRaw, WebhookDelivery } from "@types";

export function extend(deliveryItem: WebhookDeliveryRaw): WebhookDelivery {
    const item = deliveryItem as Partial<WebhookDeliveryRaw> & WebhookDelivery;
    item._resource = "webhook_delivery";
    return item;
}
