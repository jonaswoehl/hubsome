import type { ResourceIdentifier, ResourceInitialize, ResourceUUID } from "@src/types/index.js";

/**
 * the rows of `resource_initialize` in memory - read once on start (`load`), so the backend shows the state of an
 * item without a query (helper `initializeState`), and written through on every change
 */
const record = new Map<string, ResourceInitialize>();

/** where the rows are kept - the table, read on first use so a test can keep them elsewhere (`setStore`) */
type Store = {
    getAll(): Promise<ResourceInitialize[]>;
    save(item: ResourceInitialize): Promise<void>;
    remove(resource: ResourceIdentifier, uuid: ResourceUUID): Promise<void>;
};

let store: Store | null = null;

async function getStore(): Promise<Store> {
    store ??= (await import("@src/scripts/database/index.js")).default.resource_initialize.data;
    return store;
}

export function setStore(value: Store): void {
    store = value;
}

function key(resource: ResourceIdentifier, uuid: ResourceUUID): string {
    return `${resource}:${uuid}`;
}

export async function load(): Promise<void> {
    record.clear();
    for (const item of await (await getStore()).getAll()) {
        record.set(key(item.resource, item.resource_uuid), item);
    }
}

export function get(resource: ResourceIdentifier, uuid: ResourceUUID): ResourceInitialize | null {
    return record.get(key(resource, uuid)) ?? null;
}

/** 
 * the item of a resource an extension delivered with this value of a property - its identifier may have changed since 
 */
export function findDelivered(
    resource: ResourceIdentifier,
    source: string,
    property: string,
    value: unknown
): ResourceInitialize | null {
    for (const item of record.values()) {
        if (item.resource === resource && item.source === source && equal(item.delivered[property], value)) {
            return item;
        }
    }
    return null;
}

export async function save(item: ResourceInitialize): Promise<void> {
    await (await getStore()).save(item);
    record.set(key(item.resource, item.resource_uuid), item);
}

export async function remove(resource: ResourceIdentifier, uuid: ResourceUUID): Promise<void> {
    if (!record.has(key(resource, uuid))) {
        return;
    }
    await (await getStore()).remove(resource, uuid);
    record.delete(key(resource, uuid));
}

/** 
 * a value as text with sorted keys - `undefined` counts as `null`, and a key without a value as missing 
 */
export function canonical(value: unknown): string {
    return JSON.stringify(value ?? null, function (_key, item: unknown) {
        if (item && typeof item === "object" && !Array.isArray(item)) {
            return Object.fromEntries(
                Object.keys(item)
                    .filter((name) => (item as Record<string, unknown>)[name] != null)
                    .sort()
                    .map((name) => [name, (item as Record<string, unknown>)[name]])
            );
        }
        return item;
    });
}

export function equal(a: unknown, b: unknown): boolean {
    return canonical(a) === canonical(b);
}
