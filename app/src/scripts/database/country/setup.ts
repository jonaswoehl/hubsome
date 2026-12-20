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
            isoCodeA3 === "usa" ? uuidLocaleDefault : shared.uuid.create();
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
        new Insert("Argentina", "South America", "Spanish", "es", "ar", "arg"),
        new Insert("Australia", "Australia", "English", "en", "au", "aus"),
        new Insert("Austria", "Europe", "German", "de", "at", "aut"),
        new Insert("Belarus", "Asia", "Russian", "ru", "by", "blr"),
        new Insert("Brazil", "South America", "Portuguese", "pt", "br", "bra"),
        new Insert("Canada", "North America", "English", "en", "ca", "can"),
        new Insert("Chile", "South America", "Spanish", "es", "cl", "chl"),
        new Insert("China", "Asia", "Chinese", "zh", "cn", "chn"),
        new Insert("Colombia", "South America", "Spanish", "es", "co", "col"),
        new Insert("Croatia", "Europe", "Croatian", "hr", "hr", "hrv"),
        new Insert("Czechia", "Europe", "Czech", "cs", "cz", "cze"),
        new Insert("Denmark", "Europe", "Danish", "da", "dk", "dnk"),
        new Insert("Estonia", "Europe", "Estonian", "et", "ee", "est"),
        new Insert("Finland", "Europe", "Finnish", "fi", "fi", "fin"),
        new Insert("France", "Europe", "French", "fr", "fr", "fra"),
        new Insert("Germany", "Europe", "German", "de", "de", "deu"),
        new Insert("Greece", "Europe", "Greek", "el", "gr", "grc"),
        new Insert("India", "Asia", "Indian", "in", "in", "ind"),
        new Insert("Italy", "Europe", "Italian", "it", "it", "ita"),
        new Insert("Latvia", "Europe", "Latvian", "lv", "lv", "lva"),
        new Insert("Lithuania", "Europe", "Lithuanian", "lt", "lt", "ltu"),
        new Insert("Malaysia", "Asia", "Malay", "ms", "my", "mys"),
        new Insert("Malta", "Europe", "English", "en", "mt", "mlt"),
        new Insert("Mexico", "South America", "Spanish", "es", "mx", "mex"),
        new Insert("Mongolia", "Asia", "Mongolian", "mn", "mn", "mng"),
        new Insert("Netherlands", "Europe", "Dutch", "nl", "nl", "nld"),
        new Insert("Norway", "Europe", "Norwegian", "no", "no", "nor"),
        new Insert("Poland", "Europe", "Polish", "pl", "pl", "pol"),
        new Insert("Portugal", "Europe", "Portuguese", "pt", "pt", "prt"),
        new Insert("Romania", "Europe", "Romanian", "rm", "ro", "rou"),
        new Insert("Russia", "Asia", "Russian", "ru", "ru", "rus"),
        new Insert("Serbia", "Asia", "Serbian", "sr", "rs", "srb"),
        new Insert("Singapore", "Asia", "Malay", "ms", "sg", "sgp"),
        new Insert("Slovakia", "Europe", "Slovak", "sk", "sk", "svk"),
        new Insert("Slovenia", "Europe", "Slovenian", "sl", "si", "svn"),
        new Insert("South Africa", "Africa", "Zulu", "zu", "za", "zaf"),
        new Insert("South Korea", "Asia", "Korean", "ko", "kr", "kor"),
        new Insert("Spain", "Europe", "Spanish", "es", "es", "esp"),
        new Insert("Sweden", "Europe", "Swedish", "sv", "se", "swe"),
        new Insert("Switzerland", "Europe", "German", "de", "ch", "che"),
        new Insert("Turkey", "Europe", "Turkish", "tr", "tr", "tur"),
        new Insert("United Arab Emirates", "Asia", "Arabic", "ar", "ae", "are"),
        new Insert("United Kingdom", "Europe", "English", "gb", "gb", "gbr"),
        new Insert("USA", "North America", "English", "en", "us", "usa"),
        new Insert("Vietnam", "Asia", "Vietnamese", "vi", "vn", "vnm")
    ]
};

export default schema;
