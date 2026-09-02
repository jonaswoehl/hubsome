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
        "INSERT INTO event (uuid, resource, resource_uuid, event) VALUES ($1, $2, $3, $4)",
        [uuid, resource, resource_uuid, event]
    );
    return uuid;
}

export async function get(uuid: ResourceUUID): Promise<EventRaw | null> {
    const result = await connection.query<EventRaw>(
        "SELECT * FROM event WHERE uuid = $1",
        [uuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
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
    const result = await connection.query<EventRaw>(
        "SELECT * FROM event WHERE resource = $1 AND resource_uuid = $2",
        [resource, resourceUuid]
    );
    return result.rows.length > 0
        ? groupBy
            ? shared.date.group<EventRaw>(result.rows, groupBy)
            : result.rows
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
                "EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM CURRENT_DATE - INTERVAL '1 month') AND EXTRACT(MONTH FROM created_at) = EXTRACT(MONTH FROM CURRENT_DATE - INTERVAL '1 month')";
            break;
        case "current_month":
            timeQuery =
                "EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM CURRENT_DATE) AND EXTRACT(MONTH FROM created_at) = EXTRACT(MONTH FROM CURRENT_DATE)";
            break;
    }
    const result = await connection.query<EventRaw>(
        `SELECT * FROM event WHERE resource = $1 AND resource_uuid = $2 AND ${timeQuery}`,
        [resource, resourceUuid]
    );
    return result.rows.length > 0
        ? groupBy
            ? shared.date.group(result.rows, groupBy)
            : result.rows
        : null;
}
