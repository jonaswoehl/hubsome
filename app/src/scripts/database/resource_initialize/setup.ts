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
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        source: {
            type: "VARCHAR(255)",
            required: true
        },
        delivered: {
            type: "JSONB",
            default: null
        },
        base: {
            type: "JSONB",
            default: null
        },
        seen: {
            type: "JSONB",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        updated_at: {
            type: "DATETIME",
            default: null,
            on_update: "CURRENT_TIMESTAMP"
        }
    },
    index: [
        {
            column: ["resource", "resource_uuid"],
            unique: true
        }
    ]
};

export default schema;
