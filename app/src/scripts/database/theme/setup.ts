import type { DatabaseTableDefinition, Theme } from "@types";

import shared from "@src/scripts/shared/index.js";
import { defaultThemeFileUuid } from "@src/scripts/database/file/setup.js";

class Insert {
    uuid: Theme["uuid"];
    file_uuid: Theme["file_uuid"];
    name: Theme["name"];
    version: Theme["version"];
    description: Theme["description"];
    author: Theme["author"];
    license: Theme["license"];
    config: string;
    active: Theme["active"];
    default: Theme["default"];
    created_by: Theme["created_by"];
    constructor(
        file_uuid: Theme["file_uuid"],
        name: Theme["name"],
        version: Theme["version"],
        description: Theme["description"],
        author: Theme["author"],
        license: Theme["license"],
        config: Theme["config"]
    ) {
        this.uuid = shared.uuid.create();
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

const schema: DatabaseTableDefinition = {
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
            type: "JSONB",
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
            {
                information: {
                    author: "Jonas Woehl",
                    description: "",
                    license: "MIT",
                    name: "Default Theme",
                    version: "0.0.1"
                }
            }
        )
    ]
};

export default schema;
