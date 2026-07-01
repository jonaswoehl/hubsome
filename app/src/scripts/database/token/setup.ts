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
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        token: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        config: {
            type: "JSONB",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        expires_at: {
            type: "DATETIME",
            default: null
        }
    },
    check: ["JSON_VALID(config)"]
};

export default schema;
