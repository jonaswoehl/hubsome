import type { Context, ListenerTarget, Member, ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    resource_alias?: ResourceIdentifier;
    uuid: ResourceUUID;
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    const { client, hook, getValueFromTarget } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        const { resource_alias, uuid } = options;
        const fullNameValidation = getValueFromTarget("full_name", target, "string");
        const { first_name, last_name } = core.cache.core.getResourceByKey<Member>(
            resource_alias ?? "member",
            "uuid",
            uuid
        );
        if (fullNameValidation !== `${first_name} ${last_name}`) {
            throw `full name validation input ${fullNameValidation} not matching full name ${first_name} ${last_name}}`;
        }
        await hook["member/delete"](uuid, resource_alias);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            `Mitglied ${first_name} ${last_name} erfolgreich gelöscht.`
        );
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            `Fehler beim Löschen des Mitglieds: ${error}`
        );
        throw error;
    }
}
