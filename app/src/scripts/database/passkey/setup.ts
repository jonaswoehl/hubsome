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
        credential_id: {
            type: "TEXT",
            required: true
        },
        public_key: {
            type: "TEXT",
            required: true
        },
        counter: {
            type: "BIGINT",
            required: true,
            unsigned: true,
            default: 0
        },
        device_type: {
            type: "VARCHAR(20)",
            required: true
        },
        backed_up: {
            type: "BOOLEAN",
            default: 0
        },
        transports: {
            type: "JSONB",
            default: null
        },
        name: {
            type: "VARCHAR(100)",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        last_used_at: {
            type: "DATETIME",
            default: null
        }
    },
    index: [
        {
            name: "passkey_credential_id",
            column: ["credential_id"]
        },
        {
            column: ["resource", "resource_uuid"]
        }
    ],
    check: ["JSON_VALID(transports)"]
};

export default schema;
