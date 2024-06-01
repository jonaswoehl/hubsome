import connection from "../setup/connection.js";
import * as business from "../business/index.js";
import * as division from "../division/index.js";
import * as advisorShared from "./shared.js";
import * as field from "../field/index.js";
const database = {
    advisor: {
        shared: advisorShared
    },
    business,
    division,
    field
}
import * as shared from "../../shared/index.js";
import * as theme from "../../theme/index.js";
import { Init } from "./config.js";
import { encrypt } from "../../shared/password.js";

function create(advisorData) {
    return new Promise(async function (resolve, reject) {
        const themeActive = await theme.active.get();
        const config = new Init();
        config.custom = themeActive.config.setting?.advisor?.config?.init ?? null;
        const {
            uuid = shared.uuid.create(),
            gender_uuid = null,
            title = null,
            first_name = null,
            last_name = null,
            email,
            password = null,
            business_uuid = null,
            division_uuid = null,
            active = false,
            email_update = false,
            created_by
        } = advisorData;
        for (const key in advisorData) {
            if (advisorData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "INSERT INTO advisor (uuid, gender_uuid, title, first_name, last_name, email, password, business_uuid, division_uuid, email_update, active, config, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, gender_uuid, title, first_name, last_name, email, password ? encrypt(password) : password, business_uuid, division_uuid, email_update, active, JSON.stringify(config), created_by]
        }, async function (error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function remove(advisorUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DELETE FROM advisor WHERE uuid=?",
            values: [advisorUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

function get(advisorUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM advisor WHERE uuid=?",
            values: [advisorUuid]
        }, async function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

function getUuid(advisorEmail) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT uuid FROM advisor WHERE email=?",
            values: [advisorEmail]
        }, function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                resolve(results[0].uuid);
            }
        })
    })
}

function update(advisorData) {
    return new Promise(async function (resolve, reject) {
        const {
            uuid,
            gender_uuid = null,
            title = null,
            first_name = null,
            last_name = null,
            email,
            password = null,
            business_uuid = null,
            division_uuid = null,
            active = false,
            email_update = false,
            updated_by
        } = advisorData;
        if (!uuid) {
            throw "missing uuid"
        }
        if (!email) {
            throw "missing email"
        }
        if (!updated_by) {
            throw "missing updated_by"
        }
        connection.query({
            sql: "UPDATE advisor SET gender_uuid=?, title=?, first_name=?, last_name=?, email=?, password=?, business_uuid=?, division_uuid=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
            values: [gender_uuid, title, first_name, last_name, email, password ? encrypt(password) : password, business_uuid, division_uuid, email_update, active, updated_by, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function verifyEmail(email) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM advisor WHERE email=? LIMIT 1",
            values: [email]
        }, function (error, results, fields) {
            if (error) {
                reject(error);
            } else {
                // check the result of the query and return if the email address was valid
                if (typeof results !== "undefined" && results.length > 0) {
                    // return true if the results array size is at least one (it can be just one since the email is a unique key)
                    resolve(true);
                } else {
                    // return false if no matching email adress was found
                    resolve(false);
                }
            }
        })
    })
}

export { create, remove, get, getUuid, update, verifyEmail };