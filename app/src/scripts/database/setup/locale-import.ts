import type { Locale, LocaleRaw } from "@types";

import format from "pg-format";

import fs from "fs/promises";
import database from "../index.js";
import connection from "./connection.js";
const [localeFilePath]: string[] = process.argv.slice(2);

if (!localeFilePath) {
    throw "no file path provided";
}

const fileRaw = await fs.readFile(localeFilePath, {
    encoding: "utf-8"
});
const localeObject = JSON.parse(fileRaw);
for (const key in localeObject) {
    const localeExisting = await getLocaleExisting("de", key);
    if (localeExisting) {
        for (const key2 in localeObject[key]) {
            if (key2 === "de") {
                continue;
            }
            await database.locale.data.update({
                locale: key2,
                uuid: localeExisting.uuid,
                value:
                    localeObject[key][key2] === localeObject[key].de
                        ? null
                        : localeObject[key][key2]
            });
        }
    } else {
        await database.locale.data.create({
            locale: "de",
            term: key
        });
    }
}

async function getLocaleExisting(
    locale: string,
    value: string
): Promise<LocaleRaw | null> {
    const result = await connection.query<LocaleRaw>(
        format("SELECT * FROM locale WHERE %I = $1", locale),
        [value]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}
