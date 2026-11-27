import type { DatabaseTableDefinition } from "@types";

import { editorCardHtml } from "@src/scripts/shared/editor.js";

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
        code: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true
        },
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        description: {
            type: "JSONB",
            default: null,
            editor: {
                card: editorCardHtml
            }
        },
        business_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        necessary: {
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
    }
};

export default schema;
