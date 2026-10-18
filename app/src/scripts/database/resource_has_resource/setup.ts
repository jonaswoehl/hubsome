import type { DatabaseTableDefinition, ResourceHasResource } from "@types";

import { uuidRoleAdmin } from "@src/scripts/database/role/setup.js";
import { uuidSet } from "@src/scripts/database/component/setup.js";

class Insert {
    code: ResourceHasResource["code"];
    source_resource_uuid: ResourceHasResource["source_resource_uuid"];
    source_resource: ResourceHasResource["source_resource"];
    target_resource_uuid: ResourceHasResource["target_resource_uuid"];
    target_resource: ResourceHasResource["target_resource"];
    constructor(
        code: string,
        sourceResourceUuid: string,
        sourceResource: string,
        targetResourceUuid: string,
        targetResource: string
    ) {
        this.code = code;
        this.source_resource_uuid = sourceResourceUuid;
        this.source_resource = sourceResource;
        this.target_resource_uuid = targetResourceUuid;
        this.target_resource = targetResource;
    }
}

const schema: DatabaseTableDefinition = {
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
            type: "JSONB",
            default: null
        }
    },
    index: [
        {
            column: ["source_resource_uuid", "source_resource", "code", "id"]
        },
        {
            column: ["target_resource_uuid", "target_resource", "code"]
        }
    ],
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

export default schema;
