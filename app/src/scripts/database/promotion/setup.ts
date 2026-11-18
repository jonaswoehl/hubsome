import type { DatabaseTableDefinition } from "@types";

import fieldValidateProperty from "@src/scripts/hook/field/validate-property.js";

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
        title: {
            type: "VARCHAR(255)",
            required: true
        },
        description: {
            type: "JSONB",
            default: null,
            editor: {
                card: ["html", "markdown", "markdown-wysiwyg", "mermaid", "separator"]
            }
        },
        /** the blocks of the editor - served with their html as `disclaimer_html`, see scripts/shared/editor.ts */
        disclaimer: {
            type: "JSONB",
            default: null,
            editor: {
                card: ["html", "markdown", "markdown-wysiwyg", "mermaid", "separator"]
            }
        },
        start_at: {
            type: "TIMESTAMP",
            default: null
        },
        end_at: {
            type: "TIMESTAMP",
            default: null
        },
        published_at: {
            type: "TIMESTAMP",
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
    deleteColumnCheck: async function (name) {
        const isProperty = await fieldValidateProperty("promotion", name);
        return !isProperty;
    }
};

export default schema;
