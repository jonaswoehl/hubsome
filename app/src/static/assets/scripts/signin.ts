import {
    decodeRequestOptions,
    encodeAuthenticationCredential
} from "./webauthn.js";

/** the message of a failed passkey sign in, in the language of the backend - see the `lang` of the layouts */
function passkeyFailedText(): string {
    return document.documentElement.lang === "de" ? "Passkey-Anmeldung fehlgeschlagen." : "Passkey sign-in failed.";
}

/**
 * the passkey signin of the backend. the page may be rendered once more after it loaded, which replaces
 * its elements - so they are looked up when needed and the click is delegated on `document`, rather
 * than bound to the button that was there when this script ran
 */

// hide the passkey signin entirely on browsers without WebAuthn support (there is no
// API to check whether a matching passkey actually exists, only whether the browser
// could show its picker at all)
function initializePasskeySignin() {
    if (!window.PublicKeyCredential) {
        document.querySelector<HTMLElement>("#passkey-signin")?.remove();
    }
}

async function signinWithPasskey(buttonWebauthn: HTMLButtonElement) {
    hideMessage();
    buttonWebauthn.disabled = true;
    try {
        const optionsResponse = await fetch("/signin/webauthn/options/backend", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({})
        });
        const options = await optionsResponse.json();
        if (!optionsResponse.ok) {
            throw options.message ?? passkeyFailedText();
        }
        const credential = await navigator.credentials.get(
            decodeRequestOptions(options)
        );
        if (!credential) {
            // client side, without a server locale - the backend layouts set the language on <html>
            throw document.documentElement.lang === "de" ? "Kein Passkey ausgewählt." : "No passkey selected.";
        }
        const verifyResponse = await fetch("/signin/webauthn/verify", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                challenge: options.challenge,
                credential: encodeAuthenticationCredential(
                    credential as PublicKeyCredential
                )
            })
        });
        const result = await verifyResponse.json();
        if (!verifyResponse.ok) {
            throw result.message ?? passkeyFailedText();
        }
        window.location.href = result.redirect;
    } catch (error) {
        showMessage(
            typeof error === "string"
                ? error
                : passkeyFailedText()
        );
    } finally {
        buttonWebauthn.disabled = false;
    }
}

document.addEventListener("click", function (event) {
    const button = event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>("#signin-webauthn")
        : null;
    if (button && window.PublicKeyCredential) {
        signinWithPasskey(button);
    }
});

window.hubsome?.on("refresh", initializePasskeySignin);
initializePasskeySignin();

function showMessage(message: string) {
    const messageWebauthn = document.querySelector<HTMLElement>("#signin-webauthn-message");
    if (!messageWebauthn) {
        return;
    }
    messageWebauthn.textContent = message;
    messageWebauthn.hidden = false;
}

function hideMessage() {
    const messageWebauthn = document.querySelector<HTMLElement>("#signin-webauthn-message");
    if (!messageWebauthn) {
        return;
    }
    messageWebauthn.hidden = true;
}
