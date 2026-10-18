import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "BIGINT(10)",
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
        event: {
            type: "VARCHAR(50)",
            required: true
        },
        source: {
            type: "VARCHAR(50)",
            required: true,
            default: "core"
        },
        data: {
            type: "JSONB",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        created_by: {
            type: "VARCHAR(36)",
            default: null
        }
    },
    index: [
        {
            name: "event_resource",
            column: ["resource", "resource_uuid", "created_at"]
        },
        {
            name: "event_created_at",
            column: ["created_at"]
        },
        {
            column: ["resource", "event", "created_at"]
        }
    ]
};

export default schema;
