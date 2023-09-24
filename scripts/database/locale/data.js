import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

import * as setting from "../setting/index.js";
const database = {
    setting: setting
}

function create(localeUuid, resource, resourceUuid, resourceProperty, locale, term) {
    return new Promise(function (resolve, reject) {
        if (!localeUuid) {
            localeUuid = shared.uuid.create()
        }
        connection.query({
            sql: "INSERT INTO locale (uuid, resource, resource_uuid, resource_property, ??) VALUES (?, ?, ?, ?, ?)",
            values: [locale, localeUuid, resource, resourceUuid, resourceProperty, term]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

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

function updateLanguageAvailable(columnName) {
    return new Promise(async function (resolve, reject) {
        // get all languages that should be localized
        const languageAvailable = await database.setting.core.language.getAvailable();
        // get the currently localized languages
        const collumCurrent = await getColumn();
        const missingLocaleLanguage = languageAvailable.filter(function (languageAvailableItem) {
            return collumCurrent.findIndex(function (collumCurrentItem) {
                return collumCurrentItem.Field === languageAvailableItem.language
            }) === -1
        })
        for (const locale of missingLocaleLanguage) {
            await addLocaleColumn(locale.language)
        }
        resolve()
    })
}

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