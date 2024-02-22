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
]

function get(countryUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM country WHERE uuid=?",
            values: [countryUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0])
            }
        })
    })
}

function create(countryData) {
    return new Promise(function(resolve, reject) {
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
            throw "invalid continent provided"
        }
        connection.query({
            sql: "INSERT INTO country (uuid, name, continent, language, locale, iso_code_a2, iso_code_a3, currency_uuid) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, name, continent, language, locale, iso_code_a2, iso_code_a3, currency_uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function update(countryData) {
    return new Promise(function(resolve, reject) {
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
            throw "invalid continent provided"
        }
        connection.query({
            sql: "UPDATE country SET name=?, continent=?, language=?, locale=?, iso_code_a2=?, iso_code_a3=?, currency_uuid=? WHERE uuid=?",
            values: [name, continent, language, locale, iso_code_a2, iso_code_a3, currency_uuid, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

function remove(countryUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM country WHERE uuid=?",
            values: [countryUuid]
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
    get,
    create,
    update,
    remove
}
