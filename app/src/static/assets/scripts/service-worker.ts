/*
 * the service worker of the backend - registered by the partial pwa (views/partials/pwa.hbs) and answered below the
 * namespace by routes/functional/pwa.ts, so it controls every page of the backend. it caches nothing: the backend
 * lives on its socket and works only online. it steps in only when a page can not be loaded at all and shows a page
 * that says so, instead of the error of the browser
 *
 * the client scripts are compiled with the dom only (tsconfig.client.json), so the few types of a service worker it
 * needs are declared here
 */

interface ExtendableEventWorker extends Event {
    waitUntil(promise: Promise<unknown>): void;
}

interface FetchEventWorker extends ExtendableEventWorker {
    request: Request;
    respondWith(response: Promise<Response> | Response): void;
}

interface ServiceWorkerScope {
    addEventListener(type: "install" | "activate", listener: (event: ExtendableEventWorker) => void): void;
    addEventListener(type: "fetch", listener: (event: FetchEventWorker) => void): void;
    skipWaiting(): Promise<void>;
    clients: {
        claim(): Promise<void>;
    };
}

const worker = self as unknown as ServiceWorkerScope;

/**
 * the texts of the offline page - in the language of the browser, as the page has no session to ask the config of the
 * user for
 */
const textOffline = navigator.language.toLowerCase().startsWith("de")
    ? {
        lang: "de",
        title: "Keine Verbindung",
        text: "Das Backend ist nur mit einer Internetverbindung erreichbar. Prüfe deine Verbindung und versuche es erneut.",
        action: "Erneut versuchen"
    }
    : {
        lang: "en",
        title: "No connection",
        text: "The backend can only be reached with an internet connection. Check your connection and try again.",
        action: "Try again"
    };

/**
 * a page of its own, without any request - the colors are the ones of the content (--color-content-background,
 * --color-text of shared.css), which can not be loaded without a connection
 */
function createResponseOffline(): Response {
    const html = `<!DOCTYPE html>
<html lang="${textOffline.lang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="initial-scale=1.0, width=device-width, viewport-fit=cover">
    <title>${textOffline.title}</title>
    <style>
        :root {
            color-scheme: light dark;
            --background: light-dark(#F6F8FE, #0D1526);
            --text: light-dark(#0F172A, #F6F8FE);
            --button: light-dark(#0F172A, #F6F8FE);
            --button-text: light-dark(#F6F8FE, #0F172A);
        }
        html {
            background-color: var(--background);
        }
        body {
            display: grid;
            place-content: center;
            gap: 1rem;
            min-height: 100dvh;
            margin: 0;
            padding: max(2rem, env(safe-area-inset-top)) 2rem max(2rem, env(safe-area-inset-bottom));
            box-sizing: border-box;
            max-width: 28rem;
            margin-inline: auto;
            font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
            text-align: center;
            color: var(--text);
        }
        h1 {
            margin: 0;
            font-size: 1.5rem;
        }
        p {
            margin: 0;
            opacity: 0.75;
        }
        button {
            justify-self: center;
            padding: 0.6rem 1.25rem;
            border: none;
            border-radius: 1rem;
            font: inherit;
            font-weight: 600;
            color: var(--button-text);
            background-color: var(--button);
            cursor: pointer;
        }
    </style>
</head>
<body>
    <h1>${textOffline.title}</h1>
    <p>${textOffline.text}</p>
    <button type="button" onclick="location.reload()">${textOffline.action}</button>
</body>
</html>`;
    return new Response(html, {
        status: 503,
        headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store"
        }
    });
}

// a new version takes over right away - it holds no state an open page could depend on
worker.addEventListener("install", function () {
    void worker.skipWaiting();
});

worker.addEventListener("activate", function (event) {
    event.waitUntil(worker.clients.claim());
});

// only the loading of a page - assets, media and the socket go to the network as if there were no service worker
worker.addEventListener("fetch", function (event) {
    if (event.request.mode !== "navigate" || event.request.method !== "GET") {
        return;
    }
    event.respondWith(
        fetch(event.request).catch(function () {
            return createResponseOffline();
        })
    );
});
