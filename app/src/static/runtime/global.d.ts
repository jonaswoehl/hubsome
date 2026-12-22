import type { SocketClient } from "./socket.js";
import type { APIResponse, ClientUUID, HTTPMethod } from "@types";

/** events exposed via `window.hubsome.on`, mapped to the payload passed to the callback */
export interface HubsomeEventMap {
    /** fired after every completed socket handshake (initial connection and each reconnect), once listeners and async content are initialized */
    "connection": {
        client_uuid: ClientUUID;
    };
    /** fired after a fragment of the site was replaced by `@hubsome/client/refresh` and the DOM is updated */
    "refresh": {
        url: string;
        query_selector: string;
    };
    /** fired after an async placeholder (`data-async-uuid`) was replaced by its rendered content via `@hubsome/client/render-async` */
    "render-async": {
        /** uuid of the replaced placeholder */
        uuid: string;
        /** the inserted top level elements */
        elements: Element[];
    };
    /** fired everytime a change to the dom has happened */
    "render": null;
    /**
     * fired when a checkout (paypal, stripe) could not be started or completed - with `code` `sold_out` or
     * `insufficient_stock`, the article and how many are left if the stock stopped it
     */
    "checkout-error": {
        provider: "paypal" | "stripe";
        error: string;
        code?: string;
        article_uuid?: string;
        stock_available?: number | null;
    };
    /**
     * fired when a payment on the page made an order - today the buttons of paypal (stripe comes back to the page
     * with `?checkout=success`). the cart is gone then: refresh the part of the page that shows it
     */
    "checkout-complete": {
        provider: "paypal";
        order_uuid: string;
        reference_number: string;
    };
}

declare global {
    interface Window {
        socket: SocketClient;
        hubsome: {
            /** the cookie banner hubsome generates */
            consent: {
                /** shows the banner again with its settings open - false if the page has none */
                open: () => boolean;
            };
            /** registers a callback for a hubsome client event, returns a function to remove it again */
            on: <K extends keyof HubsomeEventMap>(event: K, callback: (detail: HubsomeEventMap[K]) => void) => () => void;
            /** wrapper for fetch calls to the instances api */
            fetchApi: <T = void>(route: string, method: HTTPMethod, options?: Record<string, any>) => Promise<APIResponse<T>>
        }
    }
}

export {};
