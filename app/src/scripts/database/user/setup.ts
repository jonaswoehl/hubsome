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
        business_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        role_uuid: {
            type: "VARCHAR(36)",
            required: true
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
            type: "VARCHAR(255)",
            default: null
        },
        active: {
            type: "BOOLEAN",
            default: 0
        },
        config: {
            type: "JSONB",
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
    deleteColumnCheck: async function (name) {
        const isProperty = await fieldValidateProperty("user", name);
        return !isProperty;
    }
};

export default schema;
