import type {
    Country,
    CountryInsert,
    CountryRaw,
    CountryUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";

const continentValid: Country["continent"][] = [
    "Europe",
    "Asia",
    "North America",
    "South America",
    "Australia",
    "Africa",
    "Antarctica"
];

export async function get(
    countryUuid: ResourceUUID
): Promise<CountryRaw | null> {
    const result = await connection.query<CountryRaw>(
        "SELECT * FROM country WHERE uuid = $1",
        [countryUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(
    countryData: CountryInsert
): Promise<ResourceUUID> {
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
        "INSERT INTO country (uuid, name, continent, language, locale, iso_code_a2, iso_code_a3, currency_uuid) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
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
    return uuid;
}

export async function update(countryData: CountryUpdate): Promise<void> {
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
        "UPDATE country SET name = $1, continent = $2, language = $3, locale = $4, iso_code_a2 = $5, iso_code_a3 = $6, currency_uuid = $7 WHERE uuid = $8",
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

export async function remove(countryUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM country WHERE uuid = $1", [countryUuid]);
}
