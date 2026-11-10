import type { DatabaseTableDefinition } from "@types";

/**
 * the second factor of an account that signs in with a password - one row per account (a user, a member or a member
 * of a resource on the member template). the secret of the authenticator app is stored encrypted, the recovery codes
 * as hashes. a row stays inactive until the first code from the app confirmed it, see hook/two-factor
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
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        secret: {
            type: "TEXT",
            required: true
        },
        recovery_code: {
            type: "JSONB",
            default: null
        },
        active: {
            type: "BOOLEAN",
            default: 0
        },
        last_step: {
            type: "BIGINT",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        confirmed_at: {
            type: "DATETIME",
            default: null
        },
        last_used_at: {
            type: "DATETIME",
            default: null
        }
    },
    index: [
        {
            column: ["resource", "resource_uuid"]
        }
    ],
    check: ["JSON_VALID(recovery_code)"]
};

export default schema;
