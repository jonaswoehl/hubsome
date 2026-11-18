import type {
    EventChange,
    EventInsert,
    EventOption,
    ResourceIdentifier,
    ResourceUUID
} from "@src/types/index.js";

import { createHash } from "crypto";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

import { getEventContext } from "./context.js";
import { recordMetaProperty, recordTimestampProperty } from "../utility/filter-internal-property.js";

/** the longest type and source the event table takes, see database/event/setup.ts */
export const eventColumnLength = 50;

/**
 * throws unless the type of an event can be recorded: between 1 and `eventColumnLength` characters, its
 * parts split by `/` (e.g. `token/create`), never by `.` - the key of an event joins its resource and its
 * type with `.` and turns every `/` into one (see webhook/catalog.ts), so `lock.release` would give the
 * same key as `lock/release`
 */
export function assertEventType(event: string | undefined | null): void {
    if (!event || event.length > eventColumnLength) {
        throw `an event type requires between 1 and ${eventColumnLength} characters`;
    }
    if (event.includes(".")) {
        throw `the event type ${event} must not contain a "." - split its parts by "/", e.g. "token/create"`;
    }
}

/**
 * properties every record carries, which say nothing about what changed - the bookkeeping the api leaves
 * out as well, along with the identity and the timestamps of the record
 */
const propertyIgnored = new Set([
    ...recordMetaProperty,
    ...recordTimestampProperty,
    "uuid"
]);

/**
 * properties whose values never go into the history - a change of them is recorded, the values are
 * replaced by `valueRedacted`. matched on every level, e.g. the secret in the config of a payment method
 */
const propertySensitivePart = new Set(["password", "secret", "token", "credential", "hash", "salt", "otp", "key"]);

/** whether a property name, split into its parts (`client_secret`, `apiKey`), names a secret */
export function isSensitive(key: string): boolean {
    const part = key
        .replace(/([a-z])([A-Z])/g, "$1_$2")
        .toLowerCase()
        .split(/[^a-z0-9]+/);
    // `key` alone is too common (e.g. a translation key), only together with what it is a key of
    return part.some(item => item !== "key" && propertySensitivePart.has(item))
        || /(api|private|secret|access)_?key/i.test(key);
}

export const valueRedacted = "[redacted]";

/**
 * a sensitive value is kept in a snapshot by a fingerprint, so a change of it is still noticed - the
 * history itself only ever gets `valueRedacted`, see `toChangeValue`
 */
const redactedPrefix = "\u0000redacted:";

function redact(value: unknown): string {
    return redactedPrefix + createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

/** replaces every fingerprint of a sensitive value by `valueRedacted` */
function stripRedacted(value: unknown): unknown {
    if (typeof value === "string") {
        return value.startsWith(redactedPrefix) ? valueRedacted : value;
    }
    if (Array.isArray(value)) {
        return value.map(stripRedacted);
    }
    if (typeof value === "object" && value !== null) {
        return Object.fromEntries(
            Object.entries(value).map(([key, entry]) => [key, stripRedacted(entry)])
        );
    }
    return value;
}

/** the longest string kept as a value of a change, a longer one is replaced by `EventValueTruncated` */
const valueLengthMax = 10000;

/**
 * records the event a hook triggered, adjusted by the `event` option the hook was called with and the
 * event context it runs within (see context.ts).
 *
 * the write the event is about has already happened at this point, so a failure to record it is
 * logged rather than thrown - the caller would otherwise report a write as failed that went through
 */
export async function recordEvent(
    eventData: EventInsert & {
        /** an event without data is not worth recording unless the caller adds some, e.g. an `update` that changed nothing */
        skip_without_data?: boolean;
    },
    option?: EventOption
): Promise<void> {
    const context = getEventContext();
    if (option === false || context?.disabled) {
        return;
    }
    const { skip_without_data: skipWithoutData, ...eventDefault } = eventData;
    const data = option?.data
        ? { ...(eventDefault.data ?? {}), ...option.data }
        : eventDefault.data ?? null;
    if (skipWithoutData && !option?.event && !option?.data && !eventDefault.data) {
        return;
    }
    // written as the system by a listener under the member access rules - see scripts/member-access/enforce.ts
    const dataRecorded = context?.as === "system" ? { ...(data ?? {}), as: "system" } : data;
    try {
        if (option?.event && !option.source) {
            throw `the event type ${option.event} requires the source it belongs to`;
        }
        await hook["event/create"]({
            ...eventDefault,
            event: option?.event ?? eventDefault.event,
            source: option?.event && option.source ? option.source : (eventDefault.source ?? "core"),
            created_by: option?.created_by !== undefined
                ? option.created_by
                : (eventDefault.created_by ?? context?.created_by ?? null),
            data: dataRecorded && Object.keys(dataRecorded).length > 0 ? dataRecorded : null
        });
    } catch (error) {
        console.error(`unable to record event ${option?.event ?? eventDefault.event} of ${eventDefault.resource} ${eventDefault.resource_uuid}`, error);
    }
}

/**
 * a value reduced to what tells two states of a record apart, and what the history keeps of it: a
 * linked resource is reduced to its uuid (and the data stored with the link), an empty list equals no
 * list at all, a sensitive value is redacted
 */
export function normalize(value: unknown, key?: string): unknown {
    if (value === undefined || value === null) {
        return null;
    }
    if (key && isSensitive(key)) {
        return redact(value);
    }
    if (value instanceof Date) {
        return value.toISOString();
    }
    if (value instanceof RegExp) {
        return value.toString();
    }
    if (typeof value === "function") {
        return null;
    }
    if (Array.isArray(value)) {
        return value.length > 0 ? value.map(item => normalize(item)) : null;
    }
    if (typeof value === "object") {
        const record = value as Record<string, unknown>;
        if (typeof record.uuid === "string") {
            return record.field_data
                ? { uuid: record.uuid, field_data: normalize(record.field_data) }
                : record.uuid;
        }
        return Object.fromEntries(
            Object.keys(record)
                .sort()
                .map(entry => [entry, normalize(record[entry], entry)])
        );
    }
    return value;
}

/** normalizes every property of a record */
export function toSnapshot(record: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(
        Object.keys(record).map(key => [key, normalize(record[key], key)])
    );
}

/**
 * the state of a cached record to compare against after an update - taken before the update, as
 * the cache is rebuilt by it. null if the record is not cached
 */
export function takeSnapshot(
    resource: ResourceIdentifier,
    uuid: ResourceUUID | undefined
): Record<string, unknown> | null {
    if (!uuid) {
        return null;
    }
    try {
        return toSnapshot(
            core.cache.core.getResourceByKey<Record<string, unknown>>(resource, "uuid", uuid)
        );
    } catch {
        return null;
    }
}

/** a value as the history keeps it - a very long one only by its length */
function toChangeValue(value: unknown): unknown {
    const stripped = stripRedacted(value);
    const serialized = typeof stripped === "string" ? stripped : JSON.stringify(stripped);
    if (serialized && serialized.length > valueLengthMax) {
        return { truncated: true, length: serialized.length };
    }
    return stripped;
}

/**
 * what an update changed among `keys` - the properties it was handed -, as the value before and
 * after. without a snapshot to compare with, every property is taken as changed, its value before unknown
 */
export function getChanges(
    before: Record<string, unknown> | null,
    after: Record<string, unknown> | null,
    keys: string[]
): EventChange {
    const change: EventChange = {};
    for (const key of new Set(keys)) {
        if (propertyIgnored.has(key)) {
            continue;
        }
        const from = before?.[key] ?? null;
        const to = after?.[key] ?? null;
        if (before && after && JSON.stringify(from) === JSON.stringify(to)) {
            continue;
        }
        change[key] = { from: toChangeValue(from), to: toChangeValue(to) };
    }
    return change;
}

/** a name to tell a deleted record by in a history, as it can not be looked up anymore */
export function getLabel(snapshot: Record<string, unknown> | null): string | null {
    for (const key of ["name", "title", "display_name", "code", "slug", "email"]) {
        const value = snapshot?.[key];
        if (typeof value === "string" && value.length > 0) {
            return value.slice(0, 200);
        }
    }
    return null;
}
