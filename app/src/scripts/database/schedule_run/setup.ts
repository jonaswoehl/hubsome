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
        code: {
            type: "VARCHAR(191)",
            required: true,
            unique: true
        },
        slot: {
            type: "TIMESTAMP",
            required: true
        }
    }
};

export default schema;
