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
    "Europa",
    "Asien",
    "Nordamerika",
    "Südamerika",
    "Australien",
    "Afrika",
    "Antarktika"
];

export async function get(
    countryUuid: ResourceUUID
): Promise<CountryRaw | null> {
    const [rows] = await connection.query<CountryRaw[]>(
        "SELECT * FROM country WHERE uuid=?",
        [countryUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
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

export async function remove(countryUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM country WHERE uuid=?", [countryUuid]);
}
