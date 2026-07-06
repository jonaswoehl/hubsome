import type {
    Country,
    Locale,
    LocaleInsert,
    LocaleUpdateData,
    LocaleRaw,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import format from "pg-format";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

import database from "@src/scripts/database/index.js";
import { getColumns } from "../setup/initialize.js";

export async function create(localeData: LocaleInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        resource = null,
        resource_uuid = null,
        resource_property = null,
        locale,
        term
    } = localeData;
    await connection.query(
        format("INSERT INTO locale (uuid, resource, resource_uuid, resource_property, %I) VALUES ($1, $2, $3, $4, $5)", locale),
        [uuid, resource, resource_uuid, resource_property, term]
    );
    return uuid;
}

export async function get(localeUuid: ResourceUUID): Promise<LocaleRaw | null> {
    const result = await connection.query<LocaleRaw>(
        "SELECT * FROM locale WHERE uuid = $1",
        [localeUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByResourceAndLocale(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    resourceProperty: string,
    locale: string,
    term: string
): Promise<LocaleRaw | null> {
    const result = await connection.query<LocaleRaw>(
        format("SELECT * FROM locale WHERE resource = $1 AND resource_uuid = $2 AND resource_property = $3 AND %I = $4", locale),
        [resource, resourceUuid, resourceProperty, term]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function updateLanguageAvailable(): Promise<void> {
    // get all languages that should be localized
    const languageAvailable =
        await database.setting.core.language.getAvailable();
    if (!languageAvailable) {
        return;
    }
    // get the currently localized languages
    const collumCurrent = await getColumns("locale");
    const missingLocaleLanguage = languageAvailable.filter((item) => {
        return collumCurrent.find((collumCurrentItem) => {
            collumCurrentItem.name === item.locale;
        })
            ? true
            : false;
    });
    for (const locale of missingLocaleLanguage) {
        await addLocaleColumn(locale.locale);
    }
}

export async function addLocaleColumn(locale: string): Promise<void> {
    await connection.query(format("ALTER TABLE locale ADD %I TEXT", locale));
}

export async function update(localeData: LocaleUpdateData): Promise<void> {
    const { uuid, locale, value } = localeData;
    await connection.query(format("UPDATE locale SET %I = $1 WHERE uuid = $2", locale), [
        value,
        uuid
    ]);
}

export async function remove(localeData: Locale): Promise<void> {
    const { uuid } = localeData;
    if (!uuid) {
        throw "missing uuid";
    }
    await connection.query("DELETE FROM locale WHERE uuid = $1", [uuid]);
}
