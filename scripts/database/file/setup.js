import { create } from "../../shared/uuid.js";
const defaultThemeFileUuid = create();

class Insert {
    constructor(name, kind, type, path, size, active) {
        this.uuid = defaultThemeFileUuid;
        this.name = name;
        this.kind = kind;
        this.type = type;
        this.path = path;
        this.size = size;
        this.active = active;
        this.created_by = "setup";
    }
}

export default {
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
        version: {
            type: "VARCHAR(50)",
            default: null
        },
        config: {
            type: "TEXT",
            default: null
        },
        active: {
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
    insert: [
        new Insert("default-theme", "theme", "directory", "/", 0, true)
    ]
}

export { defaultThemeFileUuid }