import type { DatabaseTableDefinition, Template, TemplateInsert } from "@types";

import shared from "@src/scripts/shared/index.js";
import { getDefault } from "@src/scripts/database/template/shared.js";

class Insert implements TemplateInsert {
    uuid: Template["uuid"];
    type: Template["type"];
    kind: Template["kind"];
    code: Template["code"];
    name: Template["name"];
    content: Template["content"];
    default: Template["default"];
    created_by: Template["created_by"];
    constructor(templateData: Omit<TemplateInsert, "created_by">) {
        const { 
            type, 
            kind, 
            code, 
            name, 
            content = [] 
        } = templateData;
        if (!name) {
            throw "missing name";
        }
        this.uuid = shared.uuid.create();
        this.type = type;
        this.kind = kind;
        this.code = code;
        this.name = name;
        this.content = content;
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
            required: true
        },
        kind: {
            type: "VARCHAR(50)",
            required: true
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
        content: {
            type: "JSONB",
            default: null,
            localize: true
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
        new Insert(await getDefault("view", "document", "invoice")),
        new Insert(await getDefault("view", "email", "member_welcome")),
        new Insert(await getDefault("view", "email", "member_activated")),
        new Insert(await getDefault("view", "email", "member_signup_notice")),
        new Insert(await getDefault("view", "email", "order_created")),
        new Insert(await getDefault("view", "email", "order_updated")),
        new Insert(await getDefault("view", "email", "password_reset"))
    ]
};

export default schema;
