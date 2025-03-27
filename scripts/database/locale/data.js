import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

import * as setting from "../setting/index.js";
const database = {
    setting: setting
};

/**
 *
 * @param {import("@hubsome/types").Locale} localeData
 * @param {string} locale
 * @param {string} term
 * @returns {Promise<import("@hubsome/types").ResourceUUID>}
 */
async function create(localeData, locale, term) {
    const {
        uuid = shared.uuid.create(),
        resource = null,
        resource_uuid = null,
        resource_property = null
    } = localeData;
    await connection.query(
        "INSERT INTO locale (uuid, resource, resource_uuid, resource_property, ??) VALUES (?, ?, ?, ?, ?)",
        [locale, uuid, resource, resource_uuid, resource_property, term]
    );
    return uuid;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} localeUuid
 * @returns {Promise<import("@hubsome/types").Locale | null>}
 */
async function get(localeUuid) {
    const [rows] = await connection.query("SELECT * FROM locale WHERE uuid=?", [
        localeUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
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
async function getByResourceAndLocale(
    resource,
    resourceUuid,
    resourceProperty,
    locale,
    term
) {
    const [rows] = await connection.query(
        "SELECT * FROM locale WHERE resource=? AND resource_uuid=? AND resource_property=? AND ??=?",
        [resource, resourceUuid, resourceProperty, locale, term]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @returns {Promise<void>}
 */
async function updateLanguageAvailable() {
    // get all languages that should be localized
    const languageAvailable =
        await database.setting.core.language.getAvailable();
    if (!languageAvailable) {
        return;
    }
    // get the currently localized languages
    const collumCurrent = await getColumn();
    const missingLocaleLanguage = languageAvailable.filter(
        function (languageAvailableItem) {
            return (
                collumCurrent.findIndex(function (collumCurrentItem) {
                    return (
                        collumCurrentItem.Field === languageAvailableItem.locale
                    );
                }) === -1
            );
        }
    );
    for (const locale of missingLocaleLanguage) {
        await addLocaleColumn(locale.locale);
    }
}

/**
 *
 * @param {string} locale
 * @returns {Promise<void>}
 */
async function addLocaleColumn(locale) {
    await connection.query("ALTER TABLE locale ADD ?? TEXT", [locale]);
}

/**
 *
 * @returns {Promise<string[]>}
 */
async function getColumn() {
    const [rows] = await connection.query("SHOW COLUMNS FROM locale");
    return rows;
}

/**
 *
 * @param {object} localeData
 * @param {import("@hubsome/types").ResourceUUID} localeData.uuid
 * @param {string} localeData.locale
 * @param {string} localeData.value
 * @returns {Promise<void>}
 */
async function update(localeData) {
    const { uuid, locale, value } = localeData;
    await connection.query("UPDATE locale SET ??=? WHERE uuid=?", [
        locale,
        value,
        uuid
    ]);
}

/**
 *
 * @param {object} localeData
 * @param {import("@hubsome/types").ResourceUUID} localeData.uuid
 * @returns {Promise<void>}
 */
async function remove(localeData) {
    const { uuid } = localeData;
    if (!uuid) {
        throw "missing uuid";
    }
    await connection.query("DELETE FROM locale WHERE uuid=?", [uuid]);
}

export {
    create,
    get,
    getByResourceAndLocale,
    updateLanguageAvailable,
    update,
    remove
};
