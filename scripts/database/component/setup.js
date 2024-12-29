import { create } from "../../shared/uuid.js";
const uuidSet = new Set();
import { typeValid } from "./shared.js";

class Insert {
    constructor(code, name, kind) {
        let type = null;
        if (kind === "site") {
            switch (code) {
                case "user":
                case "member":
                case "advisor":
                case "business":
                    type = "profile";
                    break;
                case "page":
                case "post":
                    type = "content";
                    break;
                case "article":
                case "order":
                case "cart":
                case "promotion":
                    type = "sales";
                    break;
            }
            if (type && !typeValid.includes(type)) {
                throw `invalid component type ${type}`
            }
        }
        const uuid = create();
        uuidSet.add(uuid);
        this.uuid = uuid;
        this.code = code;
        this.name = name;
        this.kind = kind;
        this.type = type;
        this.created_by = "setup";
    }
}

/** @type {import("@hubsome/types").DatabaseTableDefinition} */
export default {
    column: {
        id: {
            type: "SMALLINT(2)",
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
        kind: {
            type: "VARCHAR(50)",
            required: true
        },
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        code: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        created_by: {
            type: "VARCHAR(36)",
            required: true
        },
        updated_at: {
            type: "DATETIME",
            default: null,
            on_update: "CURRENT_TIMESTAMP"
        },
        updated_by: {
            type: "VARCHAR(36)",
            default: null
        }
    },
    insert: [
        new Insert("dashboard", "Dashboard", "site"),
        //
        new Insert("content", "Inhalte", "group"),
        //
        new Insert("profile", "group"),
        new Insert("user", "Benutzer", "site"),
        new Insert("member", "Mitglieder", "site"),
        new Insert("advisor", "Mitarbeiter", "site"),
        new Insert("business", "Unternehmen", "site"),
        //
        new Insert("content", "Seiten", "group"),
        new Insert("page", "Seiten", "site"),
        new Insert("post", "Beiträge", "site"),
        //
        new Insert("communication", "Kommunikation", "group"),
        //
        new Insert("sales", "Verkauf", "group"),
        new Insert("article", "Artikel", "site"),
        new Insert("order", "Bestellungen", "site"),
        new Insert("cart", "Warenkörbe", "site"),
        new Insert("promotion", "Verkaufsaktion", "site"),
        //
        new Insert("file", "Dateien", "site"),
        //
        new Insert("setting", "Einstellungen", "site")
    ]
}

export {
    uuidSet
}