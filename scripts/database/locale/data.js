import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

import * as setting from "../setting/index.js";
const database = {
    setting: setting
}

/**
 * 
 * @param {import("@hubsome/types").Locale} localeData 
 * @param {string} locale 
 * @param {string} term 
 * @returns {Promise<import("@hubsome/types").ResourceUUID>}
 */
function create(localeData, locale, term) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            resource = null,
            resource_uuid = null,
            resource_property = null
        } = localeData;
        connection.query({
            sql: "INSERT INTO locale (uuid, resource, resource_uuid, resource_property, ??) VALUES (?, ?, ?, ?, ?)",
            values: [locale, uuid, resource, resource_uuid, resource_property, term]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(localeData.uuid)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} localeUuid 
 * @returns {Promise<import("@hubsome/types").Locale | null>}
 */
function get(localeUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM locale WHERE uuid=?",
            values: [localeUuid]
        }, function (error, results, fields) {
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

/**
 * 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {string} resourceProperty 
 * @param {string} locale 
 * @param {string} term 
 * @returns {Promise<import("@hubsome/types").Locale | null>}
 */
function getByResourceAndLocale(resource, resourceUuid, resourceProperty, locale, term) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM locale WHERE resource=? AND resource_uuid=? AND resource_property=? AND ??=?",
            values: [resource, resourceUuid, resourceProperty, locale, term]
        }, function (error, results, fields) {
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

/**
 * 
 * @returns {Promise<void>}
 */
async function updateLanguageAvailable() {
    // get all languages that should be localized
    const languageAvailable = await database.setting.core.language.getAvailable();
    if (!languageAvailable) {
        return
    }
    // get the currently localized languages
    const collumCurrent = await getColumn();
    const missingLocaleLanguage = languageAvailable.filter(function (languageAvailableItem) {
        return collumCurrent.findIndex(function (collumCurrentItem) {
            return collumCurrentItem.Field === languageAvailableItem.locale
        }) === -1
    })
    for (const locale of missingLocaleLanguage) {
        await addLocaleColumn(locale.locale)
    }
}

/**
 * 
 * @param {string} locale 
 * @returns {Promise<void>}
 */
function addLocaleColumn(locale) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "ALTER TABLE locale ADD ?? TEXT",
            values: [locale]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @returns {Promise<string[]>}
 */
function getColumn() {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SHOW COLUMNS FROM locale"
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results)
            }
        })
    })
}

/**
 * 
 * @param {object} localeData 
 * @param {import("@hubsome/types").ResourceUUID} localeData.uuid
 * @param {string} localeData.locale
 * @param {string} localeData.value
 * @returns {Promise<void>}
 */
function update(localeData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid,
            locale,
            value
        } = localeData;
        connection.query({
            sql: "UPDATE locale SET ??=? WHERE uuid=?",
            values: [locale, value, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {object} localeData 
 * @param {import("@hubsome/types").ResourceUUID} localeData.uuid
 * @returns {Promise<void>}
 */
function remove(localeData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid
        } = localeData;
        if (!uuid) {
            throw "missing uuid"
        }
        connection.query({
            sql: "DELETE FROM locale WHERE uuid=?",
            values: [uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    create,
    get,
    getByResourceAndLocale,
    updateLanguageAvailable,
    update,
    remove
}