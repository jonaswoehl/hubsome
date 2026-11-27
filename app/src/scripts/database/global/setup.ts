import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "SMALLINT(2)",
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
        name: {
            type: "VARCHAR(100)",
            required: true
        },
        value: {
            type: "TEXT",
            // translated only where the global says so (`localize`, not encrypted) - see `indexGlobal` in
            // scripts/locale/dictionary.ts
            localize: true
        },
        localize: {
            type: "BOOLEAN",
            default: 0
        },
        encrypt: {
            type: "BOOLEAN",
            default: 0
        },
        description: {
            type: "TEXT",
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
