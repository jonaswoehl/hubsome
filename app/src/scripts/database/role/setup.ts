import type { DatabaseTableDefinition, ResourceUUID, Role } from "@types";

import { create } from "@src/scripts/shared/uuid.js";
export const uuidRoleAdmin = create();

class Insert {
    uuid: ResourceUUID;
    code: Role["code"];
    name: Role["name"];
    default: boolean;
    administrator: boolean;
    created_by: "setup";
    constructor(code: string, name: string) {
        this.uuid = uuidRoleAdmin;
        this.code = code;
        this.name = name;
        this.default = true;
        this.administrator = true;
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
            type: "VARCHAR(50)",
            required: true,
            unique: true
        },
        name: {
            type: "VARCHAR(255)",
            required: true,
            unique: true
        },
        description: {
            type: "VARCHAR(255)",
            default: null
        },
        default: {
            type: "BOOLEAN",
            default: 0
        },
        administrator: {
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
        published_at: {
            type: "TIMESTAMP",
            default: null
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
    insert: [new Insert("admin", "Administrator")]
};

export default schema;
