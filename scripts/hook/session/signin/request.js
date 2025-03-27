import * as core from "../../../core/index.js";
import * as database from "../../../database/index.js";
import * as shared from "../../../shared/index.js";
import * as email from "../../../email/index.js";

/**
 * requests the signin via email link
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").Environment} targetNamespace
 * @param {string} emailAddress
 * @param {string} [redirectUrl]
 * @returns {Promise<{issuer:object,resource:import("@hubsome/types").ResourceIdentifier,target:import("@hubsome/types").Environment,token:import("@hubsome/types").Token}>}
 */
export default async function (
    sessionId,
    targetNamespace,
    emailAddress,
    redirectUrl
) {
    try {
        const target = targetNamespace ?? "frontend";
        let resource = target === "backend" ? "user" : "member";
        let emailAdressIsVerified =
            await database[resource].data.verifyEmail(emailAddress);
        if (!emailAdressIsVerified && resource === "member") {
            resource = "advisor";
            emailAdressIsVerified =
                await database[resource].data.verifyEmail(emailAddress);
        }
        if (!emailAdressIsVerified) {
            throw new shared.status.Status(403, "invalid email address");
        }
        if (
            target === "frontend" &&
            !core.cache.core.get("setting").core.access.frontend[resource]
                .active
        ) {
            throw new shared.status.Status(403);
        }
        const uuid = await database[resource].data.getUuid(emailAddress);
        const recipientData = core.cache.core
            .get(resource)
            .find(function (item) {
                return item.uuid === uuid;
            });
        if (!recipientData.active) {
            throw new shared.status.Status(403, "resource is inactive");
        }
        if (recipientData.business && !recipientData.business.active) {
            throw new shared.status.Status(
                403,
                "resource business is inactive"
            );
        }
        const setting = core.cache.core.get("setting");
        const token = shared.token.create(setting.core.security.token.length);
        const tokenConfig = redirectUrl ?? null;
        await database.token.data.register(
            {
                resource,
                resource_uuid: uuid,
                type: "signin",
                token,
                config: tokenConfig
            },
            shared.token.getExpiryDate(new Date())
        );
        const tokenData = await database.token.data.getByToken(token);
        await email.signin(recipientData, tokenData, resource, sessionId);
        return {
            issuer: recipientData,
            resource,
            target,
            token: tokenData
        };
    } catch (error) {
        throw error;
    }
}
