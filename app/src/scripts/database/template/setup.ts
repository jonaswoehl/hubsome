import type { DatabaseTableDefinition, Template, TemplateInsert } from "@types";

import shared from "@src/scripts/shared/index.js";
import { getDefault } from "@src/scripts/database/template/shared.js";

class Insert implements TemplateInsert {
    uuid: Template["uuid"];
    type: Template["type"];
    kind: Template["kind"];
    code: Template["code"];
    name: Template["name"];
    html: Template["html"];
    css: Template["css"];
    js: Template["js"];
    default: Template["default"];
    created_by: Template["created_by"];
    constructor(templateData: Omit<TemplateInsert, "created_by">) {
        const {
            type,
            kind,
            code,
            name,
            html = null,
            css = null,
            js = null
        } = templateData;
        if (!name) {
            throw "missing name";
        }
        this.uuid = shared.uuid.create();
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

const schema: DatabaseTableDefinition = {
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

export default schema;
