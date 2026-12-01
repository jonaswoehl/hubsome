import type { DatabaseTableDefinition, File, FileInsert } from "@types";

import { create } from "@src/scripts/shared/uuid.js";
export const defaultThemeFileUuid = create();

class Insert implements FileInsert {
    uuid: File["uuid"];
    name: FileInsert["name"];
    kind: FileInsert["kind"];
    type: FileInsert["type"];
    path: FileInsert["path"];
    size: FileInsert["size"];
    published: File["published"];
    created_by: FileInsert["created_by"];
    constructor(
        name: File["name"],
        kind: File["kind"],
        type: File["type"],
        path: File["path"],
        size: File["size"],
        published: File["published"]
    ) {
        this.uuid = defaultThemeFileUuid;
        this.name = name;
        this.kind = kind;
        this.type = type;
        this.path = path;
        this.size = size;
        this.published = published;
        this.created_by = "setup";
    }
}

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
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        display_name: {
            type: "VARCHAR(255)",
            localize: true
        },
        description: {
            type: "VARCHAR(255)",
            localize: true
        },
        kind: {
            type: "VARCHAR(50)",
            required: true
        },
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        path: {
            type: "VARCHAR(255)",
            required: true
        },
        extension: {
            type: "VARCHAR(50)",
            default: null
        },
        size: {
            type: "BIGINT",
            unsigned: true,
            default: null
        },
        config: {
            type: "JSONB",
            default: null
        },
        published: {
            type: "BOOLEAN",
            default: 1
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
    index: [
        {
            column: ["path"]
        },
        {
            column: ["kind"]
        }
    ],
    insert: [new Insert("default-theme", "theme", "directory", "/", 0, true)],
    columnRenamed: {
        // `active` meant whether an item is delivered outside the backend
        active: "published"
    }
};

export default schema;
