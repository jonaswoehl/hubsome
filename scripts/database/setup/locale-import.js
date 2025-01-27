import { promises as fs } from "fs";
import * as database from "../index.js";
import connection from "./connection.js";
const [ localeFilePath ] = process.argv.slice(2);

const fileRaw = await fs.readFile(localeFilePath, {
    encoding: "utf-8"
});
const localeObject = JSON.parse(fileRaw);
for (const key in localeObject) {
    const localeExisting = await getLocaleExisting("de", key)
    if (localeExisting) {
        for (const key2 in localeObject[key]) {
            if (key2 === "de") {
                continue
            }
            await database.locale.data.update({
                locale: key2,
                uuid: localeExisting.uuid,
                value: localeObject[key][key2] === localeObject[key].de ? null : localeObject[key][key2]
            })
        }
    } else {
        await database.locale.data.create({}, "de", key)
    }
}

/**
 * 
 * @param {string} locale 
 * @param {string} value 
 * @returns {Promise<import("@hubsome/types").Locale>}
 */
function getLocaleExisting(locale, value) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM locale WHERE ??=?",
            values: [locale, value]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results.at(0))
                } else {
                    resolve(null)
                }
            }
        })
    })
}