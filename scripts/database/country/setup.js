import { create } from "../../shared/uuid.js";

class Insert {
    constructor(name, continent, language, locale, isoCodeA2, isoCodeA3) {
        this.uuid = create();
        this.name = name;
        this.language = language;
        this.continent = continent;
        this.locale = locale;
        this.iso_code_a2 = isoCodeA2;
        this.iso_code_a3 = isoCodeA3;
    }
}

export default {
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
            unique: true
        },
        language: {
            type: "VARCHAR(50)",
            required: true
        },
        continent: {
            type: "VARCHAR(50)",
            required: true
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
        new Insert("Deutschland", "Europa", "Deutsch", "de", "de", "deu"),
        new Insert("Frankreich", "Europa", "Französisch", "fr", "fr", "fra"),
        new Insert("Italien", "Europa", "Italienisch", "it", "it", "ita"),
        new Insert("Niederlande", "Europa", "Niederländisch", "nl", "nl", "nld"),
        new Insert("Österreich", "Europa", "Deutsch", "de", "at", "aut"),
        new Insert("Schweiz", "Europa", "Deutsch", "de", "ch", "che"),
        new Insert("USA", "Nordamerika", "Englisch", "en", "us", "usa")
    ]
}