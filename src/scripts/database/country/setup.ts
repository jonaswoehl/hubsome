import type { Country, CountryInsert, DatabaseTableDefinition } from "@types";

import shared from "@src/scripts/shared/index.js";

export const uuidLocaleDefault = shared.uuid.create();

class Insert implements CountryInsert {
    uuid: Country["uuid"];
    name: CountryInsert["name"];
    language: CountryInsert["language"];
    continent: CountryInsert["continent"];
    locale: CountryInsert["locale"];
    iso_code_a2: CountryInsert["iso_code_a2"];
    iso_code_a3: CountryInsert["iso_code_a3"];
    constructor(
        name: Country["name"],
        continent: Country["continent"],
        language: Country["language"],
        locale: Country["locale"],
        isoCodeA2: Country["iso_code_a2"],
        isoCodeA3: Country["iso_code_a3"]
    ) {
        this.uuid =
            isoCodeA3 === "deu" ? uuidLocaleDefault : shared.uuid.create();
        this.name = name;
        this.language = language;
        this.continent = continent;
        this.locale = locale;
        this.iso_code_a2 = isoCodeA2;
        this.iso_code_a3 = isoCodeA3;
    }
}

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "TINYINT(2)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        uuid: {
            type: "VARCHAR(36)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(255)",
            required: true,
            unique: true,
            localize: true
        },
        language: {
            type: "VARCHAR(50)",
            required: true,
            localize: true
        },
        continent: {
            type: "VARCHAR(50)",
            required: true,
            localize: true
        },
        locale: {
            type: "VARCHAR(5)",
            required: true
        },
        iso_code_a2: {
            type: "VARCHAR(3)",
            required: true,
            unique: true
        },
        iso_code_a3: {
            type: "VARCHAR(3)",
            required: true,
            unique: true
        },
        currency_uuid: {
            type: "VARCHAR(36)",
            default: null
        }
    },
    insert: [
        new Insert("Argentinien", "Südamerika", "Spanisch", "es", "ar", "arg"),
        new Insert("Australien", "Australien", "Englisch", "en", "au", "aus"),
        new Insert("Belarus", "Asien", "Russisch", "ru", "by", "blr"),
        new Insert(
            "Brasilien",
            "Südamerika",
            "Portugiesisch",
            "pt",
            "br",
            "bra"
        ),
        new Insert("Chile", "Südamerika", "Spanisch", "es", "cl", "chl"),
        new Insert("China", "Asien", "Chinesisch", "zh", "cn", "chn"),
        new Insert("Dänemark", "Europa", "Dänisch", "da", "dk", "dnk"),
        new Insert("Deutschland", "Europa", "Deutsch", "de", "de", "deu"),
        new Insert("Estland", "Europa", "Estnisch", "et", "ee", "est"),
        new Insert("Finnland", "Europa", "Finnisch", "fi", "fi", "fin"),
        new Insert("Frankreich", "Europa", "Französisch", "fr", "fr", "fra"),
        new Insert("Griechenland", "Europa", "Griechisch", "el", "gr", "grc"),
        new Insert("Indien", "Asien", "Indisch", "in", "in", "ind"),
        new Insert("Italien", "Europa", "Italienisch", "it", "it", "ita"),
        new Insert("Kanada", "Nordamerika", "Englisch", "en", "ca", "can"),
        new Insert("Kolumbien", "Südamerika", "Spanisch", "es", "co", "col"),
        new Insert("Kroatien", "Europa", "Kroatisch", "hr", "hr", "hrv"),
        new Insert("Lettland", "Europa", "Lettisch", "lv", "lv", "lva"),
        new Insert("Litauen", "Europa", "Litauisch", "lt", "lt", "ltu"),
        new Insert("Malaysia", "Asien", "Malayisch", "ms", "my", "mys"),
        new Insert("Malta", "Europa", "Englisch", "en", "mt", "mlt"),
        new Insert("Mexiko", "Südamerika", "Spanisch", "es", "mx", "mex"),
        new Insert("Mongolei", "Asien", "Mongolisch", "mn", "mn", "mng"),
        new Insert(
            "Niederlande",
            "Europa",
            "Niederländisch",
            "nl",
            "nl",
            "nld"
        ),
        new Insert("Norwegen", "Europa", "Norwegisch", "no", "no", "nor"),
        new Insert("Österreich", "Europa", "Deutsch", "de", "at", "aut"),
        new Insert("Polen", "Europa", "Polnisch", "pl", "pl", "pol"),
        new Insert("Portugal", "Europa", "Portugiesisch", "pt", "pt", "prt"),
        new Insert("Rumänien", "Europa", "Rumänisch", "rm", "ro", "rou"),
        new Insert("Russland", "Asien", "Russisch", "ru", "ru", "rus"),
        new Insert("Schweden", "Europa", "Schwedisch", "sv", "se", "swe"),
        new Insert("Schweiz", "Europa", "Deutsch", "de", "ch", "che"),
        new Insert("Serbien", "Asien", "Serbisch", "sr", "rs", "srb"),
        new Insert("Singapur", "Asien", "Malayisch", "ms", "sg", "sgp"),
        new Insert("Slowakei", "Europa", "Slowakisch", "sk", "sk", "svk"),
        new Insert("Slowenien", "Europa", "Slowenisch", "sl", "si", "svn"),
        new Insert("Spanien", "Europa", "Spanisch", "es", "es", "esp"),
        new Insert("Südafrika", "Afrika", "Zulu", "zu", "za", "zaf"),
        new Insert("Südkorea", "Asien", "Koreanisch", "ko", "kr", "kor"),
        new Insert("Tschechien", "Europa", "Tschechisch", "cs", "cz", "cze"),
        new Insert("Türkei", "Europa", "Türkisch", "tr", "tr", "tur"),
        new Insert("USA", "Nordamerika", "Englisch", "en", "us", "usa"),
        new Insert(
            "Vereinigte Arabische Emirate",
            "Asien",
            "Arabisch",
            "ar",
            "ae",
            "are"
        ),
        new Insert(
            "Vereinigtes Königreich",
            "Europa",
            "Englisch",
            "gb",
            "gb",
            "gbr"
        ),
        new Insert("Vietnam", "Asien", "Vietnamesisch", "vi", "vn", "vnm")
    ]
};

export default schema;
