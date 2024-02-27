import connection from "../setup/connection.js";
import * as advisorShared from "./shared.js";
import * as division from "../division/index.js";
const database = {
    advisor: {
        shared: advisorShared
    },
    division: division
}

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM advisor"
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getActive() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM advisor WHERE active=?",
            values: [true]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    for (const item of results) {
                        await database.advisor.shared.extend(item)
                    }
                }
                resolve(results)
            }
        })
    })
}

function getByDivision(divisionUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM advisor WHERE division_uuid=?",
            values: [divisionUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

function getByDivisionCode(divisionCode) {
    return new Promise(async function (resolve, reject) {
        const divisionData = await database.division.data.getByCode(divisionCode);
        connection.query({
            sql: "SELECT * FROM advisor WHERE division_uuid=?",
            values: [divisionData.uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

// --------------------
// shared function that resolves all columns in the "article" table
// --------------------
function getColumns() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SHOW COLUMNS FROM ??",
            values: ["advisor"]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

export { get, getActive, getByDivision, getByDivisionCode };