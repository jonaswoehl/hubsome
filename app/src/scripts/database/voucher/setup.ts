import type { DatabaseTableDefinition } from "@types";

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
        code: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        value: {
            type: "DECIMAL(10,2)",
            required: true
        },
        description: {
            type: "TEXT",
            default: null
        },
        active: {
            type: "BOOLEAN",
            default: 0
        },
        usage_limit: {
            type: "INT(4)",
            default: null
        },
        duration: {
            type: "VARCHAR(20)",
            default: "forever"
        },
        start_at: {
            type: "TIMESTAMP",
            default: null
        },
        end_at: {
            type: "TIMESTAMP",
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
    }
};

export default schema;
