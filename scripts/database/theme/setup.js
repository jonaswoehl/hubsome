import { create } from "../../shared/uuid.js";
import { defaultThemeFileUuid } from "../file/setup.js";

class Insert {
    constructor(
        file_uuid,
        name,
        version,
        description,
        author,
        license,
        config
    ) {
        this.uuid = create();
        this.file_uuid = file_uuid;
        this.name = name;
        this.version = version;
        this.description = description;
        this.author = author;
        this.license = license;
        this.config = JSON.stringify(config);
        this.active = true;
        this.default = true;
        this.created_by = "setup";
    }
}

/** @type {import("@hubsome/types").DatabaseTableDefinition} */
export default {
    column: {
        id: {
            type: "TINYINT(2)",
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
        file_uuid: {
            type: "VARCHAR(36)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true
        },
        version: {
            type: "VARCHAR(50)",
            required: true
        },
        description: {
            type: "VARCHAR(255)",
            default: null
        },
        author: {
            type: "VARCHAR(50)",
            required: true
        },
        license: {
            type: "VARCHAR(50)",
            required: true
        },
        config: {
            type: "TEXT",
            default: null
        },
        active: {
            type: "BOOLEAN",
            default: 0
        },
        default: {
            type: "BOOLEAN",
            default: 0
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
    },
    check: ["JSON_VALID(config)"],
    insert: [
        new Insert(
            defaultThemeFileUuid,
            "Default Theme",
            "0.0.1",
            "",
            "Jonas Woehl",
            "MIT",
            {}
        )
    ]
};
