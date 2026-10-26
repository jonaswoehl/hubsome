import type {
    EventRaw,
    Resource,
    ResourceIdentifier,
    Setting,
    WebhookEventCatalogItem
} from "@src/types/index.js";

// the cache directly rather than through the core module - this is imported by the hook that records
// the events, which the core module itself loads
import { get } from "@src/scripts/core/cache/core.js";

/**
 * the events a webhook can subscribe to.
 *
 * every event hubsome records (see hook/event) can be sent to a webhook - this catalog is what the
 * backend offers to choose from. an event is named by a key of its resource and what happened, e.g.
 * `page.update` or `recipe.media.create`. a subscription may end in a wildcard: `page.*` takes every
 * event of the pages, `*` every event. events an extension records under a type of its own (e.g.
 * `{customResource}.{customAction}`) are not listed, but are sent to a webhook that subscribed to their key or a wildcard
 */

const actionCrud = ["create", "update", "delete"];
const actionMedia = ["media.create", "media.delete"];
const actionShare = ["share.create", "share.update", "share.delete"];

/** the core resources and what is recorded for them - see the `withEvent` hooks in hook/index.ts */
const catalogCore: [ResourceIdentifier, string[]][] = [
    ["page", [...actionCrud, ...actionMedia, ...actionShare]],
    ["post", [...actionCrud, ...actionMedia, ...actionShare]],
    ["article", [...actionCrud, ...actionMedia]],
    ["collection", actionCrud],
    ["navigation", actionCrud],
    ["tag", actionCrud],
    ["field", actionCrud],
    ["template", actionCrud],
    ["section", actionCrud],
    ["global", actionCrud],
    ["script", actionCrud],
    ["member", [...actionCrud, "signin", "signup", ...actionMedia]],
    ["user", [...actionCrud, "signin"]],
    ["role", actionCrud],
    ["policy", actionCrud],
    ["business", actionCrud],
    ["order", ["create", "update"]],
    ["payment", ["create"]],
    ["payment_method", actionCrud],
    ["promotion", actionCrud],
    ["tax_rate", actionCrud],
    ["country", actionCrud],
    ["unit", actionCrud],
    ["cookie", actionCrud],
    ["mailbox", actionCrud],
    ["resource", actionCrud],
    ["api", [...actionCrud, "token.create", "token.delete"]],
    ["webhook", actionCrud],
    ["backup", ["create", "delete"]],
    ["setting", ["update"]],
    ["theme", ["update"]]
];

/** what the custom resources record - see hook/shared, file/media and share */
const actionCustomResource = [...actionCrud, ...actionMedia, ...actionShare];

const actionLabel: Record<string, string> = {
    "create": "Erstellt",
    "update": "Bearbeitet",
    "delete": "Gelöscht",
    "media.create": "Medium hinzugefügt",
    "media.delete": "Medium entfernt",
    "share.create": "Freigabe erstellt",
    "share.update": "Freigabe bearbeitet",
    "share.delete": "Freigabe gelöscht",
    "signin": "Angemeldet",
    "signup": "Registriert",
    "token.create": "Token erstellt",
    "token.delete": "Token widerrufen"
};

/** names of the resources the terminology of the settings does not know */
const resourceLabelFallback: Record<string, string> = {
    setting: "Einstellungen",
    theme: "Theme",
    section: "Abschnitt",
    global: "Global",
    mailbox: "Postfach",
    resource: "Ressource"
};

/** the key of an event, e.g. `page.update` or `recipe.media.create` */
export function getEventKey(event: Pick<EventRaw, "resource" | "event">): string {
    return `${event.resource}.${event.event.replaceAll("/", ".")}`;
}

/** the key of a subscription: `*`, a key, or a key that ends in `.*` */
export const subscriptionPattern = /^(\*|[a-z0-9_-]+(\.[a-z0-9_-]+)*(\.\*)?)$/i;

/** whether a webhook that subscribed to these keys is sent an event of this key */
export function isSubscribed(subscription: string[], eventKey: string): boolean {
    return subscription.some(function (item) {
        if (item === "*" || item === eventKey) {
            return true;
        }
        return item.endsWith(".*") && eventKey.startsWith(item.slice(0, -1));
    });
}

function getResourceLabel(resource: ResourceIdentifier, definition?: Resource): string {
    try {
        const terminology = get<Setting>("setting")?.core?.terminology?.resource as Record<string, string> | undefined;
        return terminology?.[resource] ?? definition?.name ?? resourceLabelFallback[resource] ?? resource;
    } catch (error) {
        return definition?.name ?? resourceLabelFallback[resource] ?? resource;
    }
}

function toCatalogItem(resource: ResourceIdentifier, action: string[], definition?: Resource): WebhookEventCatalogItem {
    return {
        resource,
        label: getResourceLabel(resource, definition),
        event: action.map(function (item) {
            return {
                key: `${resource}.${item}`,
                action: item,
                label: actionLabel[item] ?? item
            };
        })
    };
}

/** the catalog: the core resources, then the custom resources */
export function getEventCatalog(): WebhookEventCatalogItem[] {
    const catalog = catalogCore.map(([resource, action]) => toCatalogItem(resource, action));
    for (const definition of get<Resource>("resource") ?? []) {
        if (catalog.some(item => item.resource === definition.code)) {
            continue;
        }
        catalog.push(toCatalogItem(definition.code, actionCustomResource, definition));
    }
    return catalog;
}

/** every key of the catalog - e.g. to tell the keys of the catalog from the ones entered by hand */
export function getEventCatalogKeys(): string[] {
    return getEventCatalog().flatMap(item => item.event.map(event => event.key));
}
