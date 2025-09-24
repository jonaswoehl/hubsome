import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "INT(8)",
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
        gender_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        first_name: {
            type: "VARCHAR(50)",
            default: null
        },
        last_name: {
            type: "VARCHAR(50)",
            default: null
        },
        email: {
            type: "VARCHAR(255)",
            default: null
        },
        config: {
            type: "TEXT",
            default: null
        },
        session_id: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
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
    check: ["JSON_VALID(config)"]
};

export default schema;
