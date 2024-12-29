import { create } from "../../shared/uuid.js";

class Insert {
    constructor(name, rate) {
        this.uuid = create();
        this.name = name;
        this.rate = rate;
    }
}

/** @type {import("@hubsome/types").DatabaseTableDefinition} */
export default {
    column: {
        id: {
            type: "INT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true,
        },
        uuid: {
            type: "VARCHAR(36)",
            required: true,
            unique: true,
        },
        name: {
            type: "VARCHAR(50)",
            required: true,
            unique: true,
        },
        rate: {
            type: "DECIMAL(10,2)",
            required: true,
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP",
        },
        created_by: {
            type: "VARCHAR(36)",
            required: true,
        },
        updated_at: {
            type: "DATETIME",
            default: null,
            on_update: "CURRENT_TIMESTAMP",
        },
        updated_by: {
            type: "VARCHAR(36)",
            default: null,
        },
    },
    insert: [
        new Insert("Steuerfrei", 0),
        new Insert("Ermäßigt", 7),
        new Insert("Regulär", 19),
    ],
};
