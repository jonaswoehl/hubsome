import { create } from "../../shared/uuid.js";

class Insert {
    constructor(name, iso_code, symbol) {
        this.uuid = create();
        this.name = name;
        this.iso_code = iso_code;
        this.symbol = symbol;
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
            auto_increment: true
        },
        uuid: {
            type: "VARCHAR(36)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        iso_code: {
            type: "VARCHAR(3)",
            required: true,
            unique: true
        },
        symbol: {
            type: "VARCHAR(5)",
            required: true
        }
    },
    insert: [
        new Insert("Euro", "eur", "€"),
        new Insert("Dollar (US)", "usd", "$")
    ]
};
