import type { DatabaseTableDefinition } from "@types";

import { editorCardHtml } from "@src/scripts/shared/editor.js";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "SMALLINT(4)",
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
            unique: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true,
            unique: true,
            localize: true
        },
        description: {
            type: "JSONB",
            default: null,
            localize: true,
            editor: {
                card: editorCardHtml
            }
        },
        internal: {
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
    columnRenamed: {
        // `active` meant whether an item is delivered outside the backend
        active: "published"
    }
};

export default schema;
