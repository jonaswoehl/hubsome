import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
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
        token_uuid: {
            type: "VARCHAR(36)",
            required: true,
            unique: true
        },
        resource: {
            type: "VARCHAR(50)",
            default: null
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        description: {
            type: "VARCHAR(255)",
            required: false
        },
        rate_limit: {
            type: "SMALLINT(5)",
            unsigned: true,
            default: null
        },
        config: {
            type: "JSONB",
            required: true
        },
        active: {
            type: "BOOLEAN",
            required: true,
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
    }
};

export default schema;
