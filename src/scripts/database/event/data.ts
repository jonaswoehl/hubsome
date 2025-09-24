import type {
    Event,
    EventInsert,
    EventRaw,
    ResourceIdentifier,
    ResourceUUID
} from "@types";
import type { GroupByValid } from "@src/scripts/shared/date.js";
import type { DateRangeSelector } from "./all.js";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(eventData: EventInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        resource,
        resource_uuid,
        event
    } = eventData;
    await connection.query(
        "INSERT INTO event (uuid, resource, resource_uuid, event) VALUES (?, ?, ?, ?)",
        [uuid, resource, resource_uuid, event]
    );
    return uuid;
}

export async function get(uuid: ResourceUUID): Promise<EventRaw | null> {
    const [rows] = await connection.query<EventRaw[]>(
        "SELECT * FROM event WHERE uuid=?",
        [uuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<EventRaw[] | null>;
export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    groupBy: GroupByValid
): Promise<Record<string, EventRaw[]> | null>;
export async function getByResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    groupBy?: GroupByValid
): Promise<EventRaw[] | Record<string, EventRaw[]> | null> {
    const [rows] = await connection.query<EventRaw[]>(
        "SELECT * FROM event WHERE resource=? AND resource_uuid=?",
        [resource, resourceUuid]
    );
    return rows.length > 0
        ? groupBy
            ? shared.date.group<EventRaw>(rows, groupBy)
            : rows
        : null;
}

export async function getByResourceAndDate(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    selector: DateRangeSelector,
    groupBy?: GroupByValid
): Promise<EventRaw[] | null>;
export async function getByResourceAndDate(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    selector: DateRangeSelector,
    groupBy?: GroupByValid
): Promise<Record<string, EventRaw[]> | null>;
export async function getByResourceAndDate(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    selector: DateRangeSelector,
    groupBy?: GroupByValid
): Promise<EventRaw[] | Record<string, EventRaw[]> | null> {
    let timeQuery;
    switch (selector) {
        case "previous_month":
            timeQuery =
                "YEAR(created_at) = YEAR(CURRENT_DATE - INTERVAL 1 MONTH) AND MONTH(created_at) = MONTH(CURRENT_DATE - INTERVAL 1 MONTH)";
            break;
        case "current_month":
            timeQuery =
                "YEAR(created_at) = YEAR(CURRENT_DATE) AND MONTH(created_at) = MONTH(CURRENT_DATE)";
            break;
    }
    const [rows] = await connection.query<EventRaw[]>(
        `SELECT * FROM event WHERE resource=? AND resource_uuid=? AND ${timeQuery}`,
        [resource, resourceUuid]
    );
    return rows.length > 0
        ? groupBy
            ? shared.date.group(rows, groupBy)
            : rows
        : null;
}
