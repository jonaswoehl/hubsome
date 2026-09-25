import type { SocketClient } from "./socket.js";
import type { APIResponse, HTTPMethod } from "@types";

declare global {
    interface Window {
        socket: SocketClient;
        hubsome: {
            /** wrapper for fetch calls to the instances api */
            fetchApi: <T = void>(route: string, method: HTTPMethod, options?: Record<string, any>) => Promise<APIResponse<T>>
        }
    }
}

export {};
