import type { DatabaseTableDefinition } from "@types";

/** the steps of a job in the background, see `job_run` */
const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "BIGINT",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        run_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        position: {
            type: "INT(4)",
            required: true
        },
        status: {
            type: "VARCHAR(20)",
            required: true
        },
        data: {
            type: "JSONB",
            default: null
        },
        result: {
            type: "JSONB",
            default: null
        },
        error: {
            type: "TEXT",
            default: null
        },
        attempt: {
            type: "INT(4)",
            required: true,
            default: 0
        }
    },
    index: [
        {
            column: ["run_uuid", "position"],
            unique: true
        },
        {
            column: ["run_uuid", "status", "position"]
        }
    ]
};

export default schema;
