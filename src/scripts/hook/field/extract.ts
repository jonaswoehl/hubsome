import type {
    Field,
    FieldInsert,
    ResourceIdentifier
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";

/**
 * extracts the field codes and values from a resource dataset
 */
export default async function (
    resource: ResourceIdentifier,
    resourceData: Record<string, any>
): Promise<
    | {
          code: string;
          value: any;
      }[]
    | null
> {
    const fieldResource = await database.field.all.getByResource(resource);
    if (!fieldResource) {
        return null;
    }
    const fields = [];
    for (const item of fieldResource) {
        const inFieldArray = resourceData.field?.some(function (item: Field) {
            return item.code === item.code;
        });
        if (!resourceData[item.code] && !inFieldArray) {
            continue;
        }
        fields.push({
            code: item.code,
            value: inFieldArray
                ? resourceData.field.find(function (fieldItem: FieldInsert) {
                      return fieldItem.code === item.code;
                  })
                : resourceData[item.code]
        });
    }
    return fields.length > 0 ? fields : null;
}
