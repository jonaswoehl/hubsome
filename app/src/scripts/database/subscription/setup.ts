import type { DatabaseTableDefinition } from "@types";

/**
 * a subscription of an article at a payment provider (paypal, stripe) - who subscribed (`resource`,
 * `resource_uuid`, e.g. a member), the article it pays for, its state and up to when it is paid. the
 * provider keeps the subscription itself (`external_id`), hubsome follows it through the webhook of the
 * payment method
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
        /** who subscribed, e.g. member */
        resource: {
            type: "VARCHAR(50)",
            required: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        /** the id of the subscription at the provider, unknown until it was approved */
        external_id: {
            type: "VARCHAR(255)",
            default: null
        },
        /** pending, active, cancelled, suspended or expired - see `SubscriptionStatus` */
        status: {
            type: "VARCHAR(20)",
            required: true
        },
        /** up to when it is paid - a cancelled subscription stays usable until then */
        paid_until: {
            type: "TIMESTAMP",
            default: null
        },
        /** what the provider needs to know again, e.g. the plan or price, the customer, the checkout */
        config: {
            type: "JSONB",
            default: null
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
    index: [
        { column: ["resource", "resource_uuid"] },
        { column: ["external_id"] }
    ]
};

export default schema;
