import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

async function get() {
    const [rows] = await connection.query("SELECT * FROM event");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {string} event
 * @param {string} [groupBy]
 * @returns
 */
async function getByResource(resource, event, groupBy) {
    const [rows] = await connection.query(
        "SELECT * FROM event WHERE resource=? AND event=?",
        [resource, event]
    );
    return rows.length > 0
        ? groupBy
            ? shared.date.group(rows, groupBy)
            : rows
        : null;
}

async function getByResourceAndDate(resource, event, selector, groupBy) {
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
        `SELECT * FROM event WHERE resource=? AND event=? AND ${timeQuery}`,
        [resource, event]
    );
    return rows.length > 0 && groupBy
        ? shared.date.group(rows, groupBy)
        : rows.length > 0
          ? rows
          : null;
}

export { get, getByResource, getByResourceAndDate };
