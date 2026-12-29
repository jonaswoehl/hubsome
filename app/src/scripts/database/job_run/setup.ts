import type { DatabaseTableDefinition } from "@types";

/** the jobs in the background, see core/job/runner.ts - named like `schedule_run`, as `job` is a likely code of a custom resource */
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
        // the extension that registered the job - null for one of hubsome
        extension: {
            type: "VARCHAR(255)",
            default: null
        },
        code: {
            type: "VARCHAR(100)",
            required: true
        },
        lane: {
            type: "VARCHAR(255)",
            required: true
        },
        label: {
            type: "VARCHAR(255)",
            required: true
        },
        detail: {
            type: "VARCHAR(255)",
            default: null
        },
        status: {
            type: "VARCHAR(20)",
            required: true
        },
        input: {
            type: "JSONB",
            default: null
        },
        total: {
            type: "INT(4)",
            required: true
        },
        done: {
            type: "INT(4)",
            required: true,
            default: 0
        },
        failed: {
            type: "INT(4)",
            required: true,
            default: 0
        },
        // why it is paused or failed as a whole - the errors of single steps are with them
        error: {
            type: "TEXT",
            default: null
        },
        created_by: {
            type: "VARCHAR(255)",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        started_at: {
            type: "TIMESTAMP",
            default: null
        },
        finished_at: {
            type: "TIMESTAMP",
            default: null
        },
        // the instance that works on it and until when it holds it - prolonged while it does
        instance: {
            type: "VARCHAR(36)",
            default: null
        },
        lease_until: {
            type: "TIMESTAMP",
            default: null
        }
    },
    index: [
        {
            column: ["status", "id"]
        },
        {
            column: ["created_by", "id"]
        }
    ]
};

export default schema;
