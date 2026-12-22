import type { DatabaseTableDefinition } from "@types";

import fieldValidateProperty from "@src/scripts/hook/field/validate-property.js";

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
        code: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(100)",
            required: true,
            unique: true
        },
        description: {
            type: "TEXT",
            default: null,
            localize: true
        },
        template: {
            type: "VARCHAR(50)",
            required: true
        },
        identifier: {
            type: "VARCHAR(255)"
        },
        backend_component_hidden: {
            type: "BOOLEAN",
            default: false
        },
        backend_component_type: {
            type: "VARCHAR(50)",
            default: null
        },
        revision: {
            type: "BOOLEAN",
            default: false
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
    deleteColumnCheck: async function (name) {
        const isProperty = await fieldValidateProperty("user", name);
        return !isProperty;
    }
};

export default schema;
