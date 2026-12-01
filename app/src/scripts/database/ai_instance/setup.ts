import type { DatabaseTableDefinition } from "@types";

/**
 * what every provider has is a column of its own - `config` holds only what one provider knows (see
 * `AiInstanceConfig`). numbers are INT(4): postgres hands BIGINT and DECIMAL out as text
 */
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
        type: {
            type: "VARCHAR(50)",
            required: true
        },
        code: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(255)",
            required: true
        },
        description: {
            type: "TEXT",
            default: null
        },
        base_url: {
            type: "VARCHAR(2048)",
            default: null
        },
        /** encrypted */
        api_key: {
            type: "TEXT",
            default: null
        },
        model: {
            type: "VARCHAR(255)",
            default: null
        },
        model_embedding: {
            type: "VARCHAR(255)",
            default: null
        },
        system_prompt: {
            type: "TEXT",
            default: null
        },
        /** in hundredths, 70 for 0.7 */
        temperature: {
            type: "SMALLINT",
            default: null
        },
        max_output_tokens: {
            type: "INT(4)",
            default: null
        },
        context_window: {
            type: "INT(4)",
            default: null
        },
        timeout: {
            type: "INT(4)",
            default: 60
        },
        capability: {
            type: "JSONB",
            default: null
        },
        purpose: {
            type: "JSONB",
            default: null
        },
        data_policy: {
            type: "VARCHAR(20)",
            default: "local"
        },
        log_content: {
            type: "BOOLEAN",
            default: 1
        },
        budget_monthly: {
            type: "INT(4)",
            default: null
        },
        budget_user_monthly: {
            type: "INT(4)",
            default: null
        },
        budget_user: {
            type: "JSONB",
            default: null
        },
        /** calls per minute */
        rate_limit: {
            type: "INT(4)",
            default: null
        },
        personal_data_allow: {
            type: "BOOLEAN",
            default: 0
        },
        config: {
            type: "JSONB",
            default: null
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
    }
};

export default schema;
