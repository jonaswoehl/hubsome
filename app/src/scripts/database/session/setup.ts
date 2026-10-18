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
        sid: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        sess: {
            type: "JSONB",
            required: true
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        expire: {
            type: "TIMESTAMP",
            required: true
        },
        updated_at: {
            type: "DATETIME",
            default: null,
            on_update: "CURRENT_TIMESTAMP"
        }
    },
    index: [
        {
            column: ["expire"]
        }
    ]
};

export default schema;
