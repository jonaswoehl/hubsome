import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM event"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getByResource(resource, event, groupBy) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM event WHERE resource=? AND event=?",
            values: [resource, event]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0 && groupBy !== undefined) {
                    resolve(shared.date.group(results, groupBy))
                } else {
                    // when no grouping method was defined
                    resolve(results)
                }
            }
        })
    })
}

function getByResourceAndDate(resource, event, selector, groupBy) {
    let timeQuery;
    switch (selector) {
        case "previous_month":
            timeQuery = "YEAR(created_at) = YEAR(CURRENT_DATE - INTERVAL 1 MONTH) AND MONTH(created_at) = MONTH(CURRENT_DATE - INTERVAL 1 MONTH)";
            break;
        case "current_month":
            timeQuery = "YEAR(created_at) = YEAR(CURRENT_DATE) AND MONTH(created_at) = MONTH(CURRENT_DATE)";
            break;
    }
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM event WHERE resource=? AND event=? AND " + timeQuery,
            values: [resource, event]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0 && groupBy !== undefined) {
                    resolve(shared.date.group(results, groupBy))
                } else {
                    // when no grouping method was defined
                    resolve(results)
                }
            }
        })
    })
}

export { get, getByResource, getByResourceAndDate };