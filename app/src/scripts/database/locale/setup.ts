import type { DatabaseTableDefinition } from "@types";

import database from "@src/scripts/database/index.js";

const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "BIGINT(4)",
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
        resource: {
            type: "VARCHAR(50)"
        },
        resource_uuid: {
            type: "VARCHAR(36)"
        },
        resource_property: {
            type: "VARCHAR(50)"
        },
        updated_at: {
            type: "DATETIME",
            default: null,
            on_update: "CURRENT_TIMESTAMP"
        },
        updated_by: {
            type: "VARCHAR(36)",
            default: null
        },
        de: {
            type: "TEXT",
            default: null
        }
    },
    index: [
        {
            column: ["resource", "resource_uuid", "resource_property"]
        }
    ],
    deleteColumnCheck: async function (name) {
        const languageAvailable =
            await database.setting.core.language.getAvailable();
        const isLanguageColumn = languageAvailable?.some(function (item) {
            return item.locale === name;
        });
        return !isLanguageColumn;
    }
};

export default schema;
