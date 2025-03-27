import { create } from "../../shared/uuid.js";

class Insert {
    constructor(name, salutation_formal, salutation_informal, code) {
        this.uuid = create();
        this.name = name;
        this.salutation_formal = salutation_formal;
        this.salutation_informal = salutation_informal;
        this.code = code;
    }
}

/** @type {import("@hubsome/types").DatabaseTableDefinition} */
export default {
    column: {
        id: {
            type: "TINYINT(2)",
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
            type: "VARCHAR(5)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        salutation_formal: {
            type: "VARCHAR(50)",
            required: true
        },
        salutation_informal: {
            type: "VARCHAR(50)",
            required: true
        }
    },
    insert: [
        new Insert("Männlich", "Sehr geehrter Herr", "Hallo Herr", "m"),
        new Insert("Weiblich", "Sehr geehrte Frau", "Hallo Frau", "f"),
        new Insert("Divers", "Sehr geehrte/r", "Hallo", "d")
    ]
};
