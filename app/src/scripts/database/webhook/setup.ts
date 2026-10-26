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
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        description: {
            type: "VARCHAR(255)",
            required: false
        },
        url: {
            type: "VARCHAR(2048)",
            required: true
        },
        method: {
            type: "VARCHAR(10)",
            required: true,
            default: "post"
        },
        secret: {
            type: "VARCHAR(255)",
            required: true
        },
        event: {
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
