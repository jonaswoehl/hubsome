// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. setup.connection
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as membership from "../membership/index.js";
import * as setup from "../setup/index.js";
const database = {
    membership: membership,
    setup: setup
}
import * as file from "../../file/index.js";

function get() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM business ORDER BY name ASC"
        }, function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                resolve(results.length > 0 ? results : null)
            }
        })
    })
}

function getActive() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM business WHERE active=?",
            values: [true]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results)
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getByMembership(membershipUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM business WHERE membership_uuid=?",
            values: [membershipUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

export { get, getActive, getByMembership };