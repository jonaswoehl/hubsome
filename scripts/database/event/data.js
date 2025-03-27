import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

async function create(resource, resourceUuid, event) {
    await connection.query(
        "INSERT INTO event (resource, resource_uuid, event) VALUES (?, ?, ?)",
        [resource, resourceUuid, event]
    );
}

async function getByResource(resource, resourceUuid, groupBy) {
    const [rows] = await connection.query(
        "SELECT * FROM event WHERE resource=? AND resource_uuid=?",
        [resource, resourceUuid]
    );
    return rows.length > 0
        ? groupBy
            ? shared.date.group(rows, groupBy)
            : rows
        : null;
}

async function getByResourceAndDate(resource, resourceUuid, selector, groupBy) {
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
    const [rows] = await connection.query(
        `SELECT * FROM event WHERE resource=? AND resource_uuid=? AND ${timeQuery}`,
        [resource, resourceUuid]
    );
    return rows.length > 0
        ? groupBy
            ? shared.date.group(rows, groupBy)
            : rows
        : null;
}

export { create, getByResource, getByResourceAndDate };
