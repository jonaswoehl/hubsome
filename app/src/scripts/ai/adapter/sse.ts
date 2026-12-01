/**
 * reads a stream of server sent events and hands out the `data` of each one - the format the providers stream
 * their answers in. ends with the stream or with the event `[DONE]`
 */
export async function* readServerSentEvents(response: Response): AsyncGenerator<string> {
    if (!response.body) {
        return;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) {
                break;
            }
            buffer += decoder.decode(value, { stream: true });
            let end: number;
            while ((end = buffer.search(/\r?\n\r?\n/)) >= 0) {
                const event = buffer.slice(0, end);
                buffer = buffer.slice(end).replace(/^\r?\n\r?\n/, "");
                const data = event
                    .split(/\r?\n/)
                    .filter(line => line.startsWith("data:"))
                    .map(line => line.slice(5).trimStart())
                    .join("\n");
                if (!data) {
                    continue;
                }
                if (data === "[DONE]") {
                    return;
                }
                yield data;
            }
        }
    } finally {
        reader.releaseLock();
    }
}
