import { create } from "../../shared/uuid.js";
import { getDefault } from "./shared.js";

class Insert {
    /** @type {import("@hubsome/types").Template} */
    constructor(templateData) {
        const { type, kind, code, name, html, css, js } = templateData;
        this.uuid = create();
        this.type = type;
        this.kind = kind;
        this.code = code;
        this.name = name;
        this.html = html;
        this.css = css;
        this.js = js;
        this.default = true;
        this.created_by = "setup";
    }
}

/** @type {import("@hubsome/types").DatabaseTableDefinition} */
export default {
    column: {
        id: {
            type: "SMALLINT(4)",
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
        type: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        kind: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        code: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        html: {
            type: "LONGTEXT",
            default: null,
            localize: true
        },
        css: {
            type: "LONGTEXT",
            default: null
        },
        js: {
            type: "LONGTEXT",
            default: null
        },
        inline_css: {
            type: "BOOLEAN",
            default: 0
        },
        default: {
            type: "BOOLEAN",
            default: 0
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
        new Insert(await getDefault("layout", "email", "index")),
        new Insert(await getDefault("view", "email", "signin")),
        new Insert(await getDefault("view", "email", "signup")),
        new Insert(await getDefault("view", "email", "order_cancelled")),
        new Insert(await getDefault("view", "email", "order_created")),
        new Insert(await getDefault("view", "email", "order_updated")),
        new Insert(await getDefault("view", "email", "password_reset"))
    ]
};
