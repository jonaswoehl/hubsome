import { uuidRoleAdmin } from "../role/setup.js";
import { uuidSet } from "../component/setup.js";

class Insert {
    constructor(
        code,
        sourceResourceUuid,
        sourceResource,
        targetResourceUuid,
        targetResource
    ) {
        this.code = code;
        this.source_resource_uuid = sourceResourceUuid;
        this.source_resource = sourceResource;
        this.target_resource_uuid = targetResourceUuid;
        this.target_resource = targetResource;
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
        code: {
            type: "VARCHAR(50)",
            required: true
        },
        source_resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        source_resource: {
            type: "VARCHAR(50)",
            required: true
        },
        target_resource_uuid: {
            type: "VARCHAR(36)",
            required: true
        },
        target_resource: {
            type: "VARCHAR(50)",
            required: true
        },
        config: {
            type: "TEXT",
            default: null
        }
    },
    insert: [...uuidSet].map(function (item) {
        return new Insert(
            "component",
            uuidRoleAdmin,
            "role",
            item,
            "component"
        );
    })
};
