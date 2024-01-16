import { create } from "../../shared/uuid.js";

class Insert {
    constructor(name, continent, language, iso_code) {
        this.uuid = create();
        this.name = name;
        this.continent = continent;
        this.language = language;
        this.iso_code = iso_code;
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
        continent: {
            type: "VARCHAR(50)",
            required: true
        },
        language: {
            type: "VARCHAR(5)",
            required: true
        },
        iso_code: {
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
        new Insert("Deutschland", "Europa", "de", "deu"),
        new Insert("Frankreich", "Europa", "fr", "fra"),
        new Insert("Italien", "Europa", "it", "ita"),
        new Insert("Niederlande", "Europa", "nl", "nld"),
        new Insert("Österreich", "Europa", "de", "aut"),
        new Insert("Schweiz", "Europa", "de", "che"),
        new Insert("USA", "Nordamerika", "en", "usa")
    ]
}