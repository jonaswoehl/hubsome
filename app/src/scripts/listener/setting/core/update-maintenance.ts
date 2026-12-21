import type { Context, ListenerTarget } from "@src/types/index.js";

/**
 * the card maintenance mode of the system settings: the switch and the message for the visitors
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, locale } = utility;
    const { uuid: updatedBy } = session.getIssuer();
    let active = false;
    let message: string | null = null;
    for (const item of target) {
        switch (item.attributes.name) {
            case "maintenance_active":
                active = item.value === true;
                break;
            case "maintenance_message":
                message = typeof item.value === "string" ? item.value : null;
                break;
        }
    }
    client.execute("toggleLoadingOverlay", true);
    await hook["setting/core/update-maintenance"]({ active, message }, updatedBy);
    await client.refresh();
    client.execute("toggleLoadingOverlay", false);
    client.execute(
        "displayStatusOverlay",
        "#overlay-status-success",
        locale.translate(active ? "The maintenance mode is on." : "The maintenance mode is off.")
    );
}
