import type { Migration } from "@src/types/index.js";

/** the german names of the continents hubsome stored before, with their english name */
const continentRenamed: Record<string, string> = {
    "Europa": "Europe",
    "Asien": "Asia",
    "Nordamerika": "North America",
    "Südamerika": "South America",
    "USA": "North America",
    "Australien": "Australia",
    "Afrika": "Africa",
    "Antarktika": "Antarctica"
};

/**
 * the default values of hubsome are english - the continents of the countries are values it checks against
 * (`country/data`), so the german ones of a database from before are renamed. a continent in english is not touched
 */
export default {
    id: "2026-12-20-continent-english",
    description: "the continents of the countries in english",
    mode: "auto",
    async run(client) {
        const result = await client.query(
            "UPDATE country SET continent = ($1::jsonb ->> continent) WHERE $1::jsonb ? continent",
            [JSON.stringify(continentRenamed)]
        );
        if (result.rowCount) {
            console.log(`renamed the continent of ${result.rowCount} countries to english`);
        }
    }
} satisfies Migration;
