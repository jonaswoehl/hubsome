import { getAvailable } from "../setting/core/language.js";

/** @type {import("@hubsome/types").DatabaseTableDefinition} */
export default {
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
            type: "VARCHAR(50)",
            required: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        resource_property: {
            type: "VARCHAR(50)",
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
        },
        de: {
            type: "TEXT",
            default: null
        }
    },
    deleteColumnCheck: async function(name) {
        const languageAvailable = await getAvailable();
        const isLanguageColumn = languageAvailable?.some(function(item) {
            return item.locale === name
        });
        return !isLanguageColumn
    }
}