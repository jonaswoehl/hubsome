import type {
    InitializeAdapter,
    InitializeState,
    InitializeStateProperty,
    ResourceInitialize,
    ResourceUUID
} from "@src/types/index.js";

import * as state from "./state.js";

/** 
 * the delivered properties the adapter knows 
 */
function pick(adapter: InitializeAdapter, data: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(
        Object.keys(adapter.property)
            .filter((property) => data[property] !== undefined)
            .map((property) => [property, data[property]])
    );
}

/** 
 * the delivered value is stored as the item holds it - known without writing it 
 */
function holds(adapter: InitializeAdapter, property: string, value: unknown, current: Record<string, unknown>): boolean {
    const stored = adapter.normalize?.(property, value);
    return stored !== undefined && state.equal(stored, current[property]);
}

/** 
 * the property was changed in the backend 
 */
function isChanged(
    adapter: InitializeAdapter,
    record: ResourceInitialize,
    property: string,
    current: Record<string, unknown>
): boolean {
    if (holds(adapter, property, record.delivered[property], current)) {
        return false;
    }
    return !(property in record.base) || !state.equal(current[property], record.base[property]);
}

function snapshot(adapter: InitializeAdapter, uuid: ResourceUUID): Record<string, unknown> {
    const current = adapter.snapshot(uuid);
    if (!current) {
        throw `${adapter.resource} ${uuid} not found`;
    }
    return current;
}

/**
 * an item the extension has just created with these values - from now on its changes in the backend are kept
 */
export async function created(
    adapter: InitializeAdapter,
    uuid: ResourceUUID,
    data: Record<string, unknown>,
    source: string
): Promise<void> {
    const current = snapshot(adapter, uuid);
    const delivered = pick(adapter, data);
    await state.save({
        resource: adapter.resource,
        resource_uuid: uuid,
        source,
        delivered,
        base: Object.fromEntries(Object.keys(delivered).map((property) => [property, current[property]])),
        seen: {}
    });
}

/**
 * brings an item that exists to what the extension delivers - property by property: one changed in the backend is
 * kept (a newer version of the extension is offered there), every other one follows the extension. returns whether
 * the item was written
 */
export async function merge(
    adapter: InitializeAdapter,
    uuid: ResourceUUID,
    data: Record<string, unknown>,
    source: string
): Promise<boolean> {
    const current = snapshot(adapter, uuid);
    const record = state.get(adapter.resource, uuid);
    const delivered = { ...record?.delivered };
    const base = { ...record?.base };
    const seen = { ...record?.seen };
    // kept with `sync` before (or created without `merge`): an item no one else saved holds nothing to keep, one
    // saved in the backend keeps every property that differs from the extension
    if (!record) {
        const updatedBy = adapter.updatedBy(uuid);
        if (updatedBy === null || updatedBy === source) {
            for (const property of Object.keys(adapter.property)) {
                base[property] = current[property];
            }
        }
    }
    const next = pick(adapter, data);
    const write: Record<string, unknown> = {};
    for (const [property, value] of Object.entries(next)) {
        if (holds(adapter, property, value, current)) {
            base[property] = current[property];
            delivered[property] = value;
            delete seen[property];
            continue;
        }
        const changed = !(property in base) || !state.equal(current[property], base[property]);
        if (!changed) {
            if (!(property in delivered) || !state.equal(value, delivered[property])) {
                write[property] = value;
            }
            continue;
        }
        // changed in the backend - the version it was changed from counts as seen, so a newer one is offered
        if (!(property in seen)) {
            seen[property] = property in delivered ? delivered[property] : value;
        }
        delivered[property] = value;
    }
    // a property the extension no longer delivers is left to the backend
    for (const property of Object.keys(delivered)) {
        if (!(property in next)) {
            delete delivered[property];
            delete base[property];
            delete seen[property];
        }
    }
    const written = Object.keys(write).length > 0;
    if (written) {
        await adapter.write(uuid, write, source);
        const after = snapshot(adapter, uuid);
        for (const property of Object.keys(write)) {
            base[property] = after[property];
            delivered[property] = write[property];
            delete seen[property];
        }
    }
    const recordNext: ResourceInitialize = {
        resource: adapter.resource,
        resource_uuid: uuid,
        source,
        delivered,
        base,
        seen
    };
    if (!record || !state.equal(record, recordNext)) {
        await state.save(recordNext);
    }
    return written;
}

/** 
 * the properties of an item asked for - all of it without 
 */
function select(record: ResourceInitialize, property?: string | null): string[] {
    const all = Object.keys(record.delivered);
    if (!property) {
        return all;
    }
    if (!all.includes(property)) {
        throw `the property ${property} is not kept by an extension`;
    }
    return [property];
}

function getRecord(adapter: InitializeAdapter, uuid: ResourceUUID): ResourceInitialize {
    const record = state.get(adapter.resource, uuid);
    if (!record) {
        throw `${adapter.resource} ${uuid} is not kept by an extension`;
    }
    return record;
}

/**
 * writes the version of the extension to the item again - for one property or all of them. from then on they
 * follow the extension again
 */
export async function adopt(
    adapter: InitializeAdapter,
    uuid: ResourceUUID,
    property: string | null | undefined,
    updatedBy: string
): Promise<void> {
    const record = getRecord(adapter, uuid);
    const current = snapshot(adapter, uuid);
    const write = Object.fromEntries(
        select(record, property)
            .filter((item) => isChanged(adapter, record, item, current))
            .map((item) => [item, record.delivered[item]])
    );
    if (Object.keys(write).length === 0) {
        return;
    }
    await adapter.write(uuid, write, updatedBy);
    const after = snapshot(adapter, uuid);
    const base = { ...record.base };
    const seen = { ...record.seen };
    for (const item of Object.keys(write)) {
        base[item] = after[item];
        delete seen[item];
    }
    await state.save({ ...record, base, seen });
}

/** 
 * keeps the change of the backend and no longer offers the version the extension delivers now 
 */
export async function dismiss(adapter: InitializeAdapter, uuid: ResourceUUID, property?: string | null): Promise<void> {
    const record = getRecord(adapter, uuid);
    const current = snapshot(adapter, uuid);
    const seen = { ...record.seen };
    for (const item of select(record, property)) {
        if (isChanged(adapter, record, item, current)) {
            seen[item] = record.delivered[item];
        }
    }
    await state.save({ ...record, seen });
}

/** 
 * the delivered value as text, if it is a short one 
 */
function preview(value: unknown): string | null {
    if (typeof value === "string") {
        return value.length > 300 ? `${value.slice(0, 300)}…` : value;
    }
    if (typeof value === "number") {
        return String(value);
    }
    return null;
}

/** 
 * what the backend shows of an item an extension keeps - null for any other 
 */
export function getState(adapter: InitializeAdapter, uuid: ResourceUUID): InitializeState | null {
    const record = state.get(adapter.resource, uuid);
    const current = record ? adapter.snapshot(uuid) : null;
    if (!record || !current) {
        return null;
    }
    const property: InitializeStateProperty[] = [];
    for (const [item, label] of Object.entries(adapter.property)) {
        if (!(item in record.delivered) || !isChanged(adapter, record, item, current)) {
            continue;
        }
        const update = item in record.seen && !state.equal(record.seen[item], record.delivered[item]);
        property.push({ property: item, label, changed: true, update, preview: preview(record.delivered[item]) });
    }
    return {
        resource: adapter.resource,
        uuid,
        source: record.source,
        property,
        update_count: property.filter((item) => item.update).length
    };
}
