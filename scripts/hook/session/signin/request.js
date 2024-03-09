import * as core from "../../../core/index.js";
import * as database from "../../../database/index.js";
import * as shared from "../../../shared/index.js";
import * as email from "../../../email/index.js";
import * as config from "../../../../config.js";

export default async function(sessionId, targetNamespace, emailAddress, redirectUrl) {
    try {
        // evaluate wether user or member data needs to be fetched from the database
        // default
        const target = targetNamespace ?? "frontend";
        let resource = target === "backend" ? "user" : "member";
        // check if a member or user with this email address exists
        let emailAdressIsVerified = await database[resource].data.verifyEmail(emailAddress);
        // fallback
        // check if the submitted email address is an advisor
        if (!emailAdressIsVerified && resource === "member") {
            resource = "advisor";
            emailAdressIsVerified = await database[resource].data.verifyEmail(emailAddress);
        }
        // evaluate the result of the check
        if (!emailAdressIsVerified) {
            throw new shared.status.Status(403, "invalid email address")
        }
        if (target === "frontend" && !core.cache.core.get("setting").core.access.frontend[resource].active) {
            throw new shared.status.Status(403)
        }
        // get the uuid of the member or user
        const uuid = await database[resource].data.getUuid(emailAddress);
        // get the data of the user that requested the signin
        const recipientData = core.cache.core.get(resource).find(function(item) {
            return item.uuid === uuid
        });
        // check if either the user or the business is not marked as active
        // if so, deny the signin
        if (!recipientData.active) {
            throw new shared.status.Status(403, "resource is inactive")
        }
        if (recipientData.business && !recipientData.business.active) {
            throw new shared.status.Status(403, "resource business is inactive")
        }
        // generate a token for the sign in event
        const token = shared.token.create(config.security.token_length);
        // ----------
        // enable automatic redirecting after successful signin
        // ----------
        // initialize the variable that will hold the token config; defaults to null
        const tokenConfig = redirectUrl ?? null;
        // register the token in the database
        await database.token.data.register(resource, uuid, token, tokenConfig, shared.token.getExpiryDate(new Date()));
        const tokenData = await database.token.data.getByToken(token);
        // send an email with the sign in token to the successfully verified email address
        await email.signin.send(recipientData, tokenData, resource, sessionId);
        return {
            issuer: recipientData,
            resource: resource,
            target: target,
            token: tokenData
        }
    } catch(error) {
        throw error
    }
}