import type { DatabaseTableDefinition } from "@types";

/**
 * the member access rules an admin sets in the backend, one row per resource - for the resources of hubsome and the
 * custom ones alike. they win over those of the extensions, which are declared on every boot and kept in memory only,
 * see scripts/member-access/rules.ts
 */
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
        /** the code of the resource - of hubsome (e.g. `order`) or a custom one */
        resource: {
            type: "VARCHAR(100)",
            required: true,
            unique: true
        },
        /** the rules, `false` closes the resource to members */
        rule: {
            type: "JSONB",
            required: true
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
