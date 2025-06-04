import { create } from "../../shared/uuid.js";

class Insert {
    constructor(slug, type) {
        this.uuid = create();
        this.slug = slug;
        this.type = type;
        this.default = true;
        this.active = true;
    }
}

/** @type {import("@hubsome/types").DatabaseTableDefinition} */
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
        slug: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        default: {
            type: "BOOLEAN",
            default: 0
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
        new Insert("post", "post"),
    ]
};
