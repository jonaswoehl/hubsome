import type { Locale, LocaleRaw } from "@types";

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
    const [rows] = await connection.query<LocaleRaw[]>(
        "SELECT * FROM locale WHERE ??=?",
        [locale, value]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}
