import type { DatabaseTableDefinition } from "@types";

import fieldValidateProperty from "@src/scripts/hook/field/validate-property.js";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "INT(4)",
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
        business_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        gender_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        first_name: {
            type: "VARCHAR(50)",
            required: true
        },
        last_name: {
            type: "VARCHAR(50)",
            required: true
        },
        email: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        password: {
            type: "VARCHAR(200)",
            default: null
        },
        active: {
            type: "BOOLEAN",
            default: 0
        },
        slug: {
            type: "VARCHAR(50)",
            default: null
        },
        page_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        sitemap_exclude: {
            type: "BOOLEAN",
            default: 0
        },
        data: {
            type: "JSONB",
            default: null
        },
        mail_locale: {
            type: "VARCHAR(10)",
            default: null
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
    index: [
        {
            column: ["business_uuid"]
        }
    ],
    deleteColumnCheck: async function (name) {
        const isProperty = await fieldValidateProperty("member", name);
        return !isProperty;
    },
    columnDropped: [
        // never read, only ever written with its defaults
        "config"
    ]
};

export default schema;
