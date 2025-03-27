import fieldValidateProperty from "../../hook/field/validate-property.js";

export default {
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
        gender_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        title: {
            type: "VARCHAR(25)",
            default: null
        },
        first_name: {
            type: "VARCHAR(50)",
            required: true
        },
        last_name: {
            type: "VARCHAR(50)",
            required: true
        },
        email: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        password: {
            type: "VARCHAR(200)",
            default: null
        },
        business_uuid: {
            type: "VARCHAR(36)",
            default: null
        },
        division_uuid: {
            type: "VARCHAR(36)"
        },
        email_update: {
            type: "BOOLEAN",
            required: true,
            default: 1
        },
        active: {
            type: "BOOLEAN",
            required: true,
            default: 0
        },
        config: {
            type: "TEXT",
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
    deleteColumnCheck: async function (name) {
        const isProperty = await fieldValidateProperty("advisor", name);
        return !isProperty;
    }
};
