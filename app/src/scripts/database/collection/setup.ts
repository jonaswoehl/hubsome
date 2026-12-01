import type { Collection, DatabaseTableDefinition, Slug } from "@types";

import { create } from "@src/scripts/shared/uuid.js";

class Insert {
    uuid: Collection["uuid"];
    slug: Collection["slug"];
    type: Collection["type"];
    default: Collection["default"];
    published: Collection["published"];
    created_by: Collection["created_by"];
    constructor(slug: Slug, type: Collection["type"]) {
        this.uuid = create();
        this.slug = slug;
        this.type = type;
        this.default = true;
        this.published = true;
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
        published: {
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
    insert: [new Insert("post", "post")],
    columnRenamed: {
        // `active` meant whether an item is delivered outside the backend
        active: "published"
    }
};

export default schema;
