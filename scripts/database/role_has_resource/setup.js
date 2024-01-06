import { uuidRoleAdmin } from "../role/setup.js";
import { uuidSet } from "../component/setup.js";

class Insert {
    constructor(role_uuid, resource_uuid, resource) {
        this.role_uuid = role_uuid;
        this.resource_uuid = resource_uuid;
        this.resource = resource;
    }
}

export default {
    column: {
        id: {
            type: "INT(4)",
            required: true,
            unique: true,
            unsigned: true,
            auto_increment: true
        },
        role_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        resource: {
            type: "VARCHAR(50)",
            required: true
        }
    },
    insert: [...uuidSet.values()].map(function(item) {
        return new Insert(uuidRoleAdmin, item, "component")
    })
}
