import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

const continentValid = [
    "Europa",
    "Asien",
    "Nordamerika",
    "Südamerika",
    "Australien",
    "Afrika",
    "Antarktika"
];

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} countryUuid
 * @returns {Promise<import("@hubsome/types").Country>}
 */
async function get(countryUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM country WHERE uuid=?",
        [countryUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Country} countryData
 * @returns {Promise<void>}
 */
async function create(countryData) {
    const {
        uuid = createUuid(),
        name,
        continent,
        language,
        locale,
        iso_code_a2,
        iso_code_a3,
        currency_uuid = null
    } = countryData;
    if (!continentValid.includes(continent)) {
        throw "invalid continent provided";
    }
    await connection.query(
        "INSERT INTO country (uuid, name, continent, language, locale, iso_code_a2, iso_code_a3, currency_uuid) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            name,
            continent,
            language,
            locale,
            iso_code_a2,
            iso_code_a3,
            currency_uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").Country} countryData
 * @returns {Promise<void>}
 */
async function update(countryData) {
    const {
        uuid,
        name,
        continent,
        language,
        locale,
        iso_code_a2,
        iso_code_a3,
        currency_uuid = null
    } = countryData;
    if (!continentValid.includes(continent)) {
        throw "invalid continent provided";
    }
    await connection.query(
        "UPDATE country SET name=?, continent=?, language=?, locale=?, iso_code_a2=?, iso_code_a3=?, currency_uuid=? WHERE uuid=?",
        [
            name,
            continent,
            language,
            locale,
            iso_code_a2,
            iso_code_a3,
            currency_uuid,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} countryUuid
 * @returns {Promise<void>}
 */
async function remove(countryUuid) {
    await connection.query("DELETE FROM country WHERE uuid=?", [countryUuid]);
}

export { get, create, update, remove };
