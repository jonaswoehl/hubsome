import {
    decodeRequestOptions,
    encodeAuthenticationCredential
} from "./webauthn.js";

const passkeySignin = document.querySelector<HTMLElement>("#passkey-signin");
const buttonWebauthn = document.querySelector<HTMLButtonElement>("#signin-webauthn");
const messageWebauthn = document.querySelector<HTMLElement>("#signin-webauthn-message");

// hide the passkey signin entirely on browsers without WebAuthn support (there is no
// API to check whether a matching passkey actually exists, only whether the browser
// could show its picker at all)
if (!window.PublicKeyCredential) {
    passkeySignin?.remove();
} else if (buttonWebauthn && messageWebauthn) {
    buttonWebauthn.addEventListener("click", async () => {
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
                throw options.message ?? "Passkey-Anmeldung fehlgeschlagen.";
            }
            const credential = await navigator.credentials.get(
                decodeRequestOptions(options)
            );
            if (!credential) {
                throw "Kein Passkey ausgewählt.";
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
                throw result.message ?? "Passkey-Anmeldung fehlgeschlagen.";
            }
            window.location.href = result.redirect;
        } catch (error) {
            showMessage(
                typeof error === "string"
                    ? error
                    : "Passkey-Anmeldung fehlgeschlagen."
            );
        } finally {
            buttonWebauthn.disabled = false;
        }
    });
}

function showMessage(message: string) {
    if (!messageWebauthn) {
        return;
    }
    messageWebauthn.textContent = message;
    messageWebauthn.hidden = false;
}

function hideMessage() {
    if (!messageWebauthn) {
        return;
    }
    messageWebauthn.hidden = true;
}
