import type { DatabaseTableDefinition, Gender, GenderInsert } from "@types";

import { create } from "@src/scripts/shared/uuid.js";

class Insert implements GenderInsert {
    uuid: Gender["uuid"];
    name: GenderInsert["name"];
    salutation_formal: GenderInsert["salutation_formal"];
    salutation_informal: GenderInsert["salutation_informal"];
    code: GenderInsert["code"];
    created_by: GenderInsert["created_by"];
    constructor(
        name: Gender["name"],
        salutation_formal: Gender["salutation_formal"],
        salutation_informal: Gender["salutation_informal"],
        code: Gender["code"]
    ) {
        this.uuid = create();
        this.name = name;
        this.salutation_formal = salutation_formal;
        this.salutation_informal = salutation_informal;
        this.code = code;
        this.created_by = "setup";
    }
}

const schema: DatabaseTableDefinition = {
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
        },
        created_by: {
            type: "VARCHAR(36)",
            required: true
        },
        created_at: {
            type: "TIMESTAMP",
            default: "CURRENT_TIMESTAMP"
        }
    },
    insert: [
        new Insert("Männlich", "Sehr geehrter Herr", "Hallo Herr", "m"),
        new Insert("Weiblich", "Sehr geehrte Frau", "Hallo Frau", "f"),
        new Insert("Divers", "Sehr geehrte/r", "Hallo", "d")
    ]
};

export default schema;
