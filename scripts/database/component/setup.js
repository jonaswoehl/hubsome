import { create } from "../../shared/uuid.js";
const uuidSet = new Set();

class Insert {
    constructor(code, name, kind, type) {
        const uuid = create();
        uuidSet.add(uuid);
        this.uuid = uuid;
        this.code = code;
        this.name = name;
        this.kind = kind;
        this.type = type ?? null;
        this.created_by = "setup";
    }
}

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
        new Insert("dashboard", "Dashboard"),
        //
        new Insert("content", "Inhalte", "group"),
        //
        new Insert("profile", "Profile", "group"),
        new Insert("user", "Benutzer", "site", "profile"),
        new Insert("member", "Mitglieder", "site", "profile"),
        new Insert("advisor", "Mitarbeiter", "site", "profile"),
        new Insert("business", "Unternehmen", "site", "profile"),
        //
        new Insert("content", "Seiten", "group"),
        new Insert("page", "Seiten", "site", "content"),
        new Insert("post", "Beiträge", "site", "content"),
        //
        new Insert("communication", "Kommunikation", "group"),
        new Insert("email", "E-Mail", "site", "communication"),
        new Insert("chat", "Chats", "site", "communication"),
        new Insert("inquiry", "Anfragen", "site", "communication"),
        new Insert("vacancy", "Stellenausschreibungen", "site", "communication"),
        //
        new Insert("sales", "Verkauf", "group"),
        new Insert("article", "Artikel", "site", "sales"),
        new Insert("order", "Bestellungen", "site", "sales"),
        new Insert("cart", "Warenkörbe", "site", "sales"),
        new Insert("promotion", "Verkaufsaktion", "site", "sales"),
        //
        new Insert("file", "Dateien", "site"),
        //
        new Insert("setting", "Einstellungen", "site")
    ]
}

export {
    uuidSet
}