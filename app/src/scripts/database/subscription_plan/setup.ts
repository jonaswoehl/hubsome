import type { DatabaseTableDefinition } from "@types";

/**
 * the plan (paypal) or price (stripe) of an article at a payment provider, which a subscription of the
 * article is created with. a provider keeps the price of a plan for good, so a new price of the article
 * or a switch between test and live means a new plan - see `subscription/ensure-plan`
 */
const schema: DatabaseTableDefinition = {
    column: {
        id: {
            type: "BIGINT",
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
        payment_method_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        article_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        /** the id of the plan (paypal) or price (stripe) */
        external_id: {
            type: "VARCHAR(255)",
            required: true
        },
        /** the id of the product at the provider */
        product_id: {
            type: "VARCHAR(255)",
            default: null
        },
        /** the gross price per period it was created with */
        price: {
            type: "DECIMAL(10,2)",
            required: true
        },
        currency: {
            type: "VARCHAR(3)",
            required: true
        },
        /** day, week, month or year */
        interval_unit: {
            type: "VARCHAR(10)",
            required: true
        },
        interval_count: {
            type: "INT(4)",
            required: true
        },
        /** a fingerprint of the account it was created in (e.g. sandbox or live) - another one needs a plan of its own */
        account: {
            type: "VARCHAR(255)",
            default: null
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        },
        created_by: {
            type: "VARCHAR(36)",
            required: true
        }
    },
    index: [
        { column: ["payment_method_uuid", "article_uuid"] }
    ]
};

export default schema;
