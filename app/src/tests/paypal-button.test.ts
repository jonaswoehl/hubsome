/**
 * the buttons of paypal (scripts/hook/payment_method/paypal/shared.ts): with several of them on a page, each gets the
 * order it asked for. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

import type { PaymentMethod, PaymentMethodPaypalRaw } from "@src/types/index.js";

import { getOrderButtonTag } from "../scripts/hook/payment_method/paypal/shared.js";

type Answer = (response: unknown) => void;

describe("several paypal buttons on a page", () => {
    it("give each button the answer to its own request, in any order", async () => {
        const button: { createOrder: () => Promise<string> }[] = [];
        const request = new Map<string, Answer>();
        const context = vm.createContext({
            console,
            socket: {
                on: () => {},
                emit: (_route: string, data: { uuid: string }, callback: Answer) => request.set(data.uuid, callback)
            },
            paypal: {
                FUNDING: { PAYPAL: "paypal" },
                Buttons: (options: { createOrder: () => Promise<string> }) => {
                    button.push(options);
                    return { render: () => {} };
                }
            }
        });
        const paymentMethod = { uuid: "method", config: {} } as unknown as PaymentMethod<PaymentMethodPaypalRaw>;
        for (const uuid of ["a", "b", "c"]) {
            const tag = getOrderButtonTag(paymentMethod, "article", uuid, `button-${uuid}`);
            vm.runInContext(tag.match(/<script[^>]*>([\s\S]*)<\/script>/)![1]!, context);
        }
        const [a, b, c] = button.map(item => item.createOrder());
        request.get("c")!({ error: "sold out" });
        request.get("b")!({ order_id: "order-b" });
        request.get("a")!({ order_id: "order-a" });
        assert.equal(await a, "order-a");
        assert.equal(await b, "order-b");
        await assert.rejects(c!, /sold out/);
    });
});
