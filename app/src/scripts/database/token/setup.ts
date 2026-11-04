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
        hint: {
            type: "VARCHAR(20)",
            default: null
        },
        name: {
            type: "VARCHAR(100)",
            default: null
        },
        scope: {
            type: "VARCHAR(50)",
            default: null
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
        },
        last_used_at: {
            type: "DATETIME",
            default: null
        }
    },
    index: [
        {
            column: ["resource", "resource_uuid", "type"]
        }
    ],
    check: ["JSON_VALID(config)"]
};

export default schema;
