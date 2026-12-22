import type { Context } from "@src/types/index.js";

/**
 * hands a streamed answer on to a field or an element of the page: the pieces are collected and sent a few times a
 * second, as the model writes far more pieces than the page needs to show. `flush` sends what is left
 */
export function createTextSink(client: Context["client"], querySelector: string): { write: (delta: string) => void; flush: () => void } {
    let buffer = "";
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = function () {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
        if (buffer) {
            client.execute("appendInputValue", querySelector, buffer);
            buffer = "";
        }
    };
    return {
        write: function (delta) {
            buffer += delta;
            timer ??= setTimeout(flush, 120);
        },
        flush
    };
}
