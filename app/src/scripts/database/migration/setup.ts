import type { DatabaseTableDefinition } from "@types";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "VARCHAR(100)",
            required: true,
            unique: true
        },
        applied_at: {
            type: "TIMESTAMP",
            required: true,
            default: "CURRENT_TIMESTAMP"
        },
        version: {
            type: "VARCHAR(50)"
        }
    }
};

export default schema;
