import type { Context, ListenerTarget, SessionIssuer } from "@src/types/index.js";

import { StatusError } from "@src/scripts/shared/status.js";
import signinTwoFactor from "./two-factor.js";

type SigninState = {
    state: "loading" | "success" | "error" | "two_factor";
    error?: any;
    /** state `two_factor`: what goes with the code to `signin/two-factor` */
    challenge?: string;
    /** state `success`: the address the login link was sent to - the one typed in, shown back to the user */
    email?: string;
};

/** 
 * a text input of the form, empty when the form does not carry it 
 */
export function readText(target: ListenerTarget[], name: string): string {
    const value = target.find(item => item.attributes.name === name)?.value;
    return typeof value === "string" ? value : "";
}

/** 
 * whether hubsome refused for too many attempts 
 */
function isTooMany(error: unknown): boolean {
    return Boolean(error && typeof error === "object" && (error as { code?: unknown }).code === 429);
}

/**
 * what the form shows of a failed request - in the language of the backend for what a user can act on, the details
 * of anything else stay in the log
 */
function toSigninError(error: unknown, locale: Context["locale"]): { message: string } {
    if (isTooMany(error)) {
        return { message: locale.translate("Too many attempts. Wait a few minutes or request a login link.") };
    }
    if (error instanceof StatusError && error.reason === "email_failed") {
        return { message: locale.translate("The login link could not be sent. Try again later or contact an administrator.") };
    }
    if (typeof error === "string") {
        return { message: error };
    }
    if (error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string") {
        return { message: (error as { message: string }).message };
    }
    return { message: locale.translate("The login link could not be sent. Try again later or contact an administrator.") };
}

/**
 * the signin of the backend: with a password it signs the user in right away, or asks for the code of the
 * authenticator app first (state `two_factor`, see `signin/two-factor`, which the form of that step reaches through
 * here). without one it mails the signin link
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, setTempValue, hook, getValueFromTarget, locale } = utility;

    // the step of the code submits the same form
    if (readText(target, "challenge")) {
        return await signinTwoFactor(target, options, utility);
    }

    const signinState: SigninState = {
        state: "loading"
    };

    try {
        setTempValue("signin_state", signinState);
        await client.refresh();
        const email = getValueFromTarget<string | null>("email", target, "string");
        if (!email) {
            throw "no email provided"
        }
        const password = readText(target, "password");
        if (password) {
            try {
                const issuer = await hook["session/signin/validate"](email, password, session.id, "backend");
                await hook["session/signin/execute"](session.id, issuer.uuid, "user" as SessionIssuer);
                client.reload();
                return;
            } catch (error) {
                if (error instanceof StatusError && error.reason === "two_factor_required") {
                    setTempValue("signin_state", { state: "two_factor", challenge: (error.data as { challenge: string }).challenge });
                    await client.refresh();
                    return;
                }
                throw {
                    message: isTooMany(error)
                        ? locale.translate("Too many attempts. Wait a few minutes or request a login link.")
                        : locale.translate("The email address or the password is wrong.")
                };
            }
        }
        await hook["session/signin/request"](session.id, "backend", email);
        signinState.state = "success";
        signinState.email = email;
        setTempValue("signin_state", signinState);
        await client.refresh();
    } catch (error) {
        signinState.state = "error";
        signinState.error = toSigninError(error, locale);
        setTempValue("signin_state", signinState);
        await client.refresh();
    }
}
