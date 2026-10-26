import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "BIGINT",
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
        webhook_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        event_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        event: {
            type: "VARCHAR(255)",
            required: true
        },
        success: {
            type: "BOOLEAN",
            required: true,
            default: 0
        },
        status: {
            type: "SMALLINT(5)",
            default: null
        },
        error: {
            type: "VARCHAR(500)",
            default: null
        },
        attempt: {
            type: "SMALLINT(5)",
            required: true,
            default: 1
        },
        duration: {
            type: "INT(4)",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        }
    },
    index: [
        {
            column: ["webhook_uuid", "created_at"]
        },
        {
            column: ["created_at"]
        }
    ]
};

export default schema;
