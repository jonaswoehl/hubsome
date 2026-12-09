// the examples of the hooks of the payment methods, the subscriptions and the vouchers for docs/hooks.md - checked by
// the compiler (npm run docs:examples), never run. what lies between `// #region <hook>` and `// #endregion` is shown
// with the hook, the comment `// →` is what it returns
import type { ContextListener, ContextShared, ListenerTarget, ResourceUUID, Subscription, Voucher } from "@hubsome/types";

declare const utility: ContextShared;
declare const listener: ContextListener;
declare const target: ListenerTarget[];
declare const articleUuid: ResourceUUID;
declare const cartUuid: ResourceUUID;
declare const memberUuid: ResourceUUID;
declare const orderUuid: ResourceUUID;
declare const voucherUuid: ResourceUUID;
declare const subscriptionUuid: ResourceUUID;
declare const paypalMethodUuid: ResourceUUID;
declare const stripeMethodUuid: ResourceUUID;
declare const listenerAttribute: string;

// ----------
// paypal
// ----------

export async function paypalGetAccessToken(): Promise<void> {
    // #region payment_method/paypal/get-access-token
    // a call of the PayPal API hubsome has no hook for - e.g. the details of a captured payment
    const token = await utility.hook["payment_method/paypal/get-access-token"](paypalMethodUuid);
    const response = await fetch("https://api-m.sandbox.paypal.com/v2/payments/captures/2GG279541U471931P", {
        headers: { Authorization: `Bearer ${token}` }
    });
    // → "A21AAF…" - the bearer token, valid for some hours at PayPal
    // #endregion
    void response;
}

export function paypalGetScriptTag(): void {
    // #region payment_method/paypal/get-script-tag
    // the SDK for orders, once per page before the buttons - what {{paypal "script"}} renders
    const script = utility.hook["payment_method/paypal/get-script-tag"]();
    // → '<script src="https://www.paypal.com/sdk/js?client-id=AbC…&currency=EUR"></script>'

    // the SDK for subscriptions, for a button of your own
    const scriptSubscription = utility.hook["payment_method/paypal/get-script-tag"](paypalMethodUuid, { intent: "subscription" });
    // → '<script src="https://www.paypal.com/sdk/js?client-id=AbC…&currency=EUR&vault=true&intent=subscription"></script>'
    // #endregion
    void script;
    void scriptSubscription;
}

export function paypalGetArticleScriptTag(): void {
    // #region payment_method/paypal/get-article-script-tag
    // a "buy now" button of an article, below the SDK of payment_method/paypal/get-script-tag - every click adds one
    // unit to the cart "paypal" of the visitor, which has to exist
    const html = [
        utility.hook["payment_method/paypal/get-script-tag"](),
        utility.hook["payment_method/paypal/get-article-script-tag"](articleUuid, "paypal-hoodie")
    ].join("\n");
    // → '<div id="paypal-hoodie"></div><script>…</script>' (after the script tag of the SDK)
    // #endregion
    void html;
}

export function paypalGetCartScriptTag(): void {
    // #region payment_method/paypal/get-cart-script-tag
    // the button that pays the whole cart of the visitor - an empty selector gets a random id
    const html = [
        utility.hook["payment_method/paypal/get-script-tag"](),
        utility.hook["payment_method/paypal/get-cart-script-tag"](cartUuid, "")
    ].join("\n");
    // → '<div id="…"></div><script>…</script>' (after the script tag of the SDK)
    // #endregion
    void html;
}

export async function paypalCreateOrder(): Promise<void> {
    // #region payment_method/paypal/create-order
    // a button of your own: its createOrder asks an endpoint of the extension for the id of the PayPal order of the
    // cart - the gross total in EUR, every line with its tax
    const paypalOrderId = await utility.hook["payment_method/paypal/create-order"](cartUuid, paypalMethodUuid);
    if (!paypalOrderId) {
        // PayPal refused - the hook does not throw then
        throw utility.status(502, "paypal_order_failed", "PayPal could not create the order");
    }
    // → "5O190127TN364715T" - the order at PayPal, not in hubsome
    // #endregion
}

export async function paypalGetOrderConfirmation(paypalOrderId: string): Promise<void> {
    // #region payment_method/paypal/get-order-confirmation
    // once the buyer approved the order (onApprove of the button): capture it - this takes the money. the answer is
    // not checked, so look at its status; no order and no payment are recorded in hubsome
    const capture = await utility.hook["payment_method/paypal/get-order-confirmation"](paypalOrderId);
    if (capture.status !== "COMPLETED") {
        throw utility.status(402, "paypal_capture_failed", "The payment was not completed");
    }
    const shipping = capture.purchase_units?.[0]?.shipping;
    // → { id: "5O190127TN364715T", status: "COMPLETED", payer: { … }, purchase_units: [{ shipping: { name: { … },
    //     address: { address_line_1: "Hauptstraße 1", postal_code: "10115", … } }, payments: { … } }], … }
    // #endregion
    void shipping;
}

export async function paypalCreatePlan(): Promise<void> {
    // #region payment_method/paypal/create-plan
    // a yearly billing plan of an article - its gross price, tax included. nothing is stored in hubsome and the plan
    // keeps its price for good: subscription/ensure-plan stores plans and is what subscriptions use
    const plan = await utility.hook["payment_method/paypal/create-plan"](articleUuid, {
        payment_method_uuid: paypalMethodUuid,
        interval_unit: "YEAR",
        interval_count: 1,
        name: "Supporter membership"
    });
    // → { product_id: "PROD-5FD60555F23244316", plan_id: "P-2UF78835G6983425GLSM44MA", price: 59.5, currency: "EUR",
    //     interval_unit: "YEAR", interval_count: 1 }
    // #endregion
    void plan;
}

export function paypalGetSubscriptionButtonTag(planId: string): void {
    // #region payment_method/paypal/get-subscription-button-tag
    // the subscription button of a plan, as {{paypal "button_subscription"}} renders it - the runtime of hubsome loads
    // the SDK. listener_attribute is what the `on` helper built for the listener that confirms the approval;
    // custom_id is the uuid of the subscription in hubsome (the checkout of subscription/start)
    const html = utility.hook["payment_method/paypal/get-subscription-button-tag"]({
        plan_id: planId,
        custom_id: subscriptionUuid,
        listener_attribute: listenerAttribute,
        query_selector: "subscribe-supporter",
        error_text: "PayPal could not be loaded.",
        style: { color: "blue", shape: "pill" }
    });
    // → '<div id="subscribe-supporter" class="paypal-subscription" data-paypal-subscription data-plan="P-2UF7…" …>
    //     … <input type="hidden" name="subscription_id"> …</div>'
    // #endregion
    void html;
}

export async function paypalGetSubscription(paypalSubscriptionId: string): Promise<void> {
    // #region payment_method/paypal/get-subscription
    // the listener of the subscription button gets the id at PayPal - check that it was started for this subscription
    // before it counts
    const paypalSubscription = await utility.hook["payment_method/paypal/get-subscription"](paypalSubscriptionId);
    if (paypalSubscription.custom_id !== subscriptionUuid) {
        throw utility.status(409, "subscription_mismatch", "The subscription belongs to another order");
    }
    // → { id: "I-BW452GLLEP1G", status: "ACTIVE", plan_id: "P-2UF7…", custom_id: "77c2…",
    //     billing_info: { next_billing_time: "2027-12-09T10:00:00Z", … }, subscriber: { email_address: … }, … }
    // #endregion
}

export async function paypalCancelSubscription(paypalSubscriptionId: string): Promise<void> {
    // #region payment_method/paypal/cancel-subscription
    // cancels at PayPal only - the subscription in hubsome stays as it is; subscription/cancel does both
    await utility.hook["payment_method/paypal/cancel-subscription"](
        paypalSubscriptionId,
        "Cancelled by the member in their account",
        paypalMethodUuid
    );
    // → nothing - no further payments, what was paid stays paid
    // #endregion
}

export function paypalVerifyWebhook(): void {
    // #region payment_method/paypal/verify-webhook
    // a route of an extension that takes notifications of PayPal itself - hubsome checks the ones of its own payment
    // webhook already. the method needs the webhook_id of PayPal
    utility.http.register("/paypal-notification", async request => {
        try {
            const event = await utility.hook["payment_method/paypal/verify-webhook"](
                { headers: request.headers, body: request.body },
                paypalMethodUuid
            );
            // → { id: "WH-2WR32451HC0233532-67976317FL4543714", event_type: "PAYMENT.CAPTURE.REFUNDED",
            //     resource_type: "refund", resource: { … }, create_time: "2026-12-09T10:00:00Z" }
            console.log(`paypal ${event.event_type} ${event.id}`);
            return { status: 200 };
        } catch {
            // not genuine
            return { status: 400 };
        }
    });
    // #endregion
}

// ----------
// stripe
// ----------

export async function stripeCreateCheckout(): Promise<void> {
    // #region payment_method/stripe/create-checkout
    // pays the cart on the page of Stripe - the order is created when Stripe reports the payment at the payment
    // webhook, not when the buyer comes back
    const checkout = await utility.hook["payment_method/stripe/create-checkout"](cartUuid, {
        success_url: "https://example.com/shop/thanks",
        cancel_url: "https://example.com/shop/cart",
        payment_method_uuid: stripeMethodUuid
    });
    // → { id: "cs_test_a1B2c3…", url: "https://checkout.stripe.com/c/pay/cs_test_a1B2c3…" } - send the buyer to url
    // #endregion
    void checkout;
}

export async function stripeCreatePrice(): Promise<void> {
    // #region payment_method/stripe/create-price
    // a monthly price of an article at Stripe - nothing is stored in hubsome and the price keeps its amount for good:
    // subscription/ensure-plan stores prices and is what subscriptions use
    const price = await utility.hook["payment_method/stripe/create-price"](articleUuid, {
        payment_method_uuid: stripeMethodUuid,
        interval_unit: "month",
        interval_count: 1,
        name: "Supporter membership"
    });
    // → { product_id: "prod_PbX8…", price_id: "price_1OkR…", price: 5.95, currency: "eur", interval_unit: "month",
    //     interval_count: 1 }
    // #endregion
    void price;
}

export async function stripeCreateSubscriptionCheckout(priceId: string): Promise<void> {
    // #region payment_method/stripe/create-subscription-checkout
    // the checkout of a subscription, the uuid of the subscription in hubsome as its reference - subscription/start
    // does this, records the subscription and keeps the checkout: prefer it
    const checkout = await utility.hook["payment_method/stripe/create-subscription-checkout"]({
        price_id: priceId,
        reference: subscriptionUuid,
        success_url: "https://example.com/account?subscription=success",
        cancel_url: "https://example.com/account?subscription=cancel",
        customer_email: "jane@example.com",
        payment_method_uuid: stripeMethodUuid
    });
    // → { id: "cs_test_b4C5d6…", url: "https://checkout.stripe.com/c/pay/cs_test_b4C5d6…" }
    // #endregion
    void checkout;
}

export async function stripeGetCheckout(checkoutId: string): Promise<void> {
    // #region payment_method/stripe/get-checkout
    // back from Stripe with ?checkout_id=… - was it paid, and which subscription did it create
    const checkout = await utility.hook["payment_method/stripe/get-checkout"](checkoutId, stripeMethodUuid);
    const paid = checkout.payment_status === "paid";
    // → { id: "cs_test_b4C5d6…", status: "complete", payment_status: "paid", mode: "subscription",
    //     subscription: "sub_1OkS…", customer: "cus_PbX9…", client_reference_id: "77c2…", … }
    // #endregion
    void paid;
}

export async function stripeGetSubscription(stripeSubscriptionId: string): Promise<void> {
    // #region payment_method/stripe/get-subscription
    // the subscription as Stripe has it - changes nothing in hubsome, subscription/sync takes the state over
    const stripeSubscription = await utility.hook["payment_method/stripe/get-subscription"](stripeSubscriptionId);
    const endsSoon = stripeSubscription.cancel_at_period_end === true;
    // → { id: "sub_1OkS…", status: "active", customer: "cus_PbX9…", cancel_at_period_end: false,
    //     items: { data: [{ price: { id: "price_1OkR…", … }, … }] }, metadata: { hubsome_subscription: "77c2…" }, … }
    // #endregion
    void endsSoon;
}

export async function stripeCancelSubscription(stripeSubscriptionId: string): Promise<void> {
    // #region payment_method/stripe/cancel-subscription
    // cancels at Stripe at the end of the paid period - the subscription in hubsome stays as it is; subscription/cancel
    // does both
    await utility.hook["payment_method/stripe/cancel-subscription"](stripeSubscriptionId, {
        payment_method_uuid: stripeMethodUuid,
        reason: "Cancelled by the member in their account"
    });
    // → nothing - with `immediately: true` Stripe ends it right away
    // #endregion
}

export function stripeVerifyWebhook(): void {
    // #region payment_method/stripe/verify-webhook
    // a route of an extension that takes notifications of Stripe itself - hubsome checks the ones of its own payment
    // webhook already. the body has to be the exact text Stripe sent, the method needs its webhook_secret
    utility.http.register("/stripe-notification", request => {
        try {
            const event = utility.hook["payment_method/stripe/verify-webhook"](
                { headers: request.headers, body: request.body },
                stripeMethodUuid
            );
            // → { id: "evt_1OkT…", type: "charge.refunded", created: 1797328800, livemode: false,
            //     data: { object: { id: "ch_3OkT…", amount_refunded: 4900, … } } }
            console.log(`stripe ${event.type} ${event.id}`);
            return { status: 200 };
        } catch {
            // not genuine, or older than 5 minutes
            return { status: 400 };
        }
    });
    // #endregion
}

// ----------
// subscriptions
// ----------

export async function subscriptionEnsurePlan(): Promise<void> {
    // #region subscription/ensure-plan
    // the plan (PayPal) or price (Stripe) of an article - created at the provider on first use, again when the gross
    // price, the interval or the account of the method changed
    const plan = await utility.hook["subscription/ensure-plan"](articleUuid, stripeMethodUuid, {
        interval_unit: "year",
        interval_count: 1
    });
    // → { uuid: "c0d4…", article_uuid: "b3e0…", payment_method_uuid: "1a7f…", external_id: "price_1OkR…",
    //     product_id: "prod_PbX8…", price: 59.5, currency: "eur", interval_unit: "year", interval_count: 1, … }
    // #endregion
    void plan;
}

export async function subscriptionStart(): Promise<void> {
    // #region subscription/start
    // the signed in member subscribes to an article - recorded as pending, active once the provider reports it
    const { resource, uuid } = utility.session.getIssuer();
    const { subscription, checkout } = await utility.hook["subscription/start"]({
        article_uuid: articleUuid,
        payment_method_uuid: stripeMethodUuid,
        resource,
        resource_uuid: uuid,
        interval_unit: "month",
        success_url: "https://example.com/account?subscription=success",
        cancel_url: "https://example.com/account?subscription=cancel",
        customer_email: "jane@example.com"
    });
    if (checkout.provider === "stripe") {
        // send the member to the page of Stripe
        listener.client.execute("location.assign", checkout.url);
    }
    // → { subscription: { uuid: "77c2…", status: "pending", article: { name: "Supporter membership", … }, … },
    //     checkout: { provider: "stripe", id: "cs_test_b4C5d6…", url: "https://checkout.stripe.com/c/pay/…" } }
    //   with PayPal: checkout: { provider: "paypal", plan_id: "P-2UF7…", custom_id: "77c2…" } for the subscription
    //   button of payment_method/paypal/get-subscription-button-tag
    // #endregion
    void subscription;
}

export async function subscriptionConfirm(): Promise<void> {
    // #region subscription/confirm
    // the listener of the PayPal subscription button: the id at PayPal is in the input subscription_id - take the
    // subscription over at once instead of waiting for the webhook
    const paypalSubscriptionId = listener.getValueFromTarget<string>("subscription_id", target);
    const subscription = await utility.hook["subscription/confirm"](subscriptionUuid, paypalSubscriptionId);
    // with Stripe, the id is left out - the checkout subscription/start created is used
    // → { uuid: "77c2…", status: "active", external_id: "I-BW452GLLEP1G", paid_until: 2027-01-09T10:00:00.000Z, … }
    // #endregion
    void subscription;
}

export async function subscriptionSync(): Promise<void> {
    // #region subscription/sync
    // reads the state from the provider anew - e.g. after a support case, or to link a subscription that exists at
    // the provider by its id
    const subscription = await utility.hook["subscription/sync"](subscriptionUuid, "sub_1OkS…");
    // → { uuid: "77c2…", status: "active", external_id: "sub_1OkS…", paid_until: 2027-01-09T10:00:00.000Z,
    //     config: { plan_id: "price_1OkR…", customer_id: "cus_PbX9…", … }, … }
    // #endregion
    void subscription;
}

export async function subscriptionCancel(): Promise<void> {
    // #region subscription/cancel
    // the member cancels in their account: at the provider and in hubsome - usable until paid_until
    const subscription = await utility.hook["subscription/cancel"](subscriptionUuid, {
        reason: "Cancelled by the member in their account",
        updated_by: memberUuid
    });
    // → { uuid: "77c2…", status: "cancelled", paid_until: 2027-01-09T10:00:00.000Z, … }
    //   with `immediately: true`: status "expired", paid_until now at the latest
    // #endregion
    void subscription;
}

export function subscriptionGet(): void {
    // #region subscription/get
    const subscription = utility.hook["subscription/get"](subscriptionUuid);
    // usable while active, or cancelled with paid_until in the future
    const usable = !!subscription && (subscription.status === "active"
        || (subscription.status === "cancelled" && !!subscription.paid_until && subscription.paid_until > new Date()));
    // → { uuid: "77c2…", status: "active", paid_until: 2027-01-09T10:00:00.000Z, article: { uuid: "b3e0…",
    //     name: "Supporter membership" }, payment_method: { uuid: "1a7f…", type: "stripe", … }, … } - or null
    // #endregion
    void usable;
}

export function subscriptionGetByResource(): void {
    // #region subscription/get-by-resource
    // the subscriptions of the signed in member to one article, newest first
    const { resource, uuid } = utility.session.getIssuer();
    const subscription = utility.hook["subscription/get-by-resource"](resource, uuid, articleUuid);
    const pending = subscription.find(item => item.status === "pending");
    // → [{ uuid: "77c2…", status: "pending", article_uuid: "b3e0…", resource: "member", … }, …]
    // #endregion
    void pending;
}

export async function subscriptionCreate(): Promise<void> {
    // #region subscription/create
    // a plain record, e.g. when importing subscriptions of another system - nothing happens at the provider;
    // subscription/start starts one for a subscriber
    const subscription = await utility.hook["subscription/create"]({
        payment_method_uuid: stripeMethodUuid,
        article_uuid: articleUuid,
        resource: "member",
        resource_uuid: memberUuid,
        external_id: "sub_1OkS…",
        status: "active",
        paid_until: "2027-01-09T10:00:00.000Z",
        config: { customer_id: "cus_PbX9…" }
    });
    // → { uuid: "e8a1…", status: "active", external_id: "sub_1OkS…", article: { … }, payment_method: { … }, … }
    // #endregion
    void (subscription satisfies Subscription);
}

export async function subscriptionUpdate(): Promise<void> {
    // #region subscription/update
    // only the fields given are saved, the others keep their value - config is replaced as a whole. it does not
    // reach the provider: its next notification takes the state over again
    const current = utility.hook["subscription/get"](subscriptionUuid)!;
    const subscription = await utility.hook["subscription/update"]({
        uuid: subscriptionUuid,
        paid_until: "2027-02-09T10:00:00.000Z",
        config: { ...(current.config ?? {}), note: "One month free after the outage" }
    });
    // → { uuid: "77c2…", status: "active", paid_until: 2027-02-09T10:00:00.000Z, config: { plan_id: …, note: … }, … }
    // #endregion
    void subscription;
}

export async function subscriptionDelete(): Promise<void> {
    // #region subscription/delete
    // the record in hubsome only - cancel it at the provider first, its orders and payments stay
    await utility.hook["subscription/cancel"](subscriptionUuid, { immediately: true });
    await utility.hook["subscription/delete"](subscriptionUuid);
    // → nothing
    // #endregion
}

// ----------
// vouchers
// ----------

export async function voucherCreate(): Promise<void> {
    // #region voucher/create
    // 20 percent off two articles, for the first 100 redemptions in December
    const voucher = await utility.hook["voucher/create"]({
        code: "WINTER20",
        type: "percentage",
        value: 20,
        description: "Newsletter December",
        active: true,
        usage_limit: 100,
        duration: "once",
        article: [articleUuid, "0f6d2a9e-5b8c-4c1d-a7e3-2b9f8c4d6e10"],
        start_at: "2026-12-01T00:00:00.000Z",
        end_at: "2026-12-31T23:59:59.000Z"
    });
    // → { uuid: "f2b9…", code: "WINTER20", type: "percentage", value: 20, usage_limit: 100,
    //     article: [{ uuid: "b3e0…", name: "Hoodie", … }, …], … }
    // #endregion
    void (voucher satisfies Voucher);
}

export async function voucherUpdate(): Promise<void> {
    // #region voucher/update
    // only the fields given are saved, the others keep their value - here: longer, and for every article
    const voucher = await utility.hook["voucher/update"]({
        uuid: voucherUuid,
        end_at: "2027-01-15T23:59:59.000Z",
        article: []
    });
    // → { uuid: "f2b9…", code: "WINTER20", end_at: …, article: null, … }
    // #endregion
    void voucher;
}

export async function voucherDelete(): Promise<void> {
    // #region voucher/delete
    // its redemptions stay - set `active: false` with voucher/update instead to keep it in the backend
    await utility.hook["voucher/delete"](voucherUuid);
    // → nothing
    // #endregion
}

export async function voucherGet(): Promise<void> {
    // #region voucher/get
    const voucher = await utility.hook["voucher/get"](voucherUuid);
    // → { uuid: "f2b9…", code: "WINTER20", usage_limit: 100, usage_count: 37, article: [ … ],
    //     redemption: [{ resource: "member", resource_uuid: "4c8e…", order_uuid: "a91d…", created_at: … }, …], … }
    //   or null
    // #endregion
    void voucher;
}

export async function voucherList(): Promise<void> {
    // #region voucher/list
    // the vouchers that are used up
    const voucher = await utility.hook["voucher/list"]();
    const exhausted = voucher.filter(item => item.usage_limit !== null && item.usage_count >= item.usage_limit);
    // → [{ uuid: "f2b9…", code: "WINTER20", usage_count: 37, … }, …] - the newest first
    // #endregion
    void exhausted;
}

export async function voucherValidate(code: string): Promise<void> {
    // #region voucher/validate
    // a voucher field of a theme: may the signed in member use the code for this article - it changes nothing. a code
    // that can not be used throws its reason as a string, e.g. "voucher_expired", for a message of your own
    const { resource, uuid } = utility.session.getIssuer();
    try {
        const { voucher, usage_left } = await utility.hook["voucher/validate"](code, {
            article_uuid: articleUuid,
            resource,
            resource_uuid: uuid
        });
        // → { voucher: { code: "WINTER20", type: "percentage", value: 20, … }, usage_count: 37, usage_left: 63 }
        void voucher;
        void usage_left;
    } catch (reason) {
        // "voucher_not_found", "voucher_inactive", "voucher_not_started", "voucher_expired",
        // "voucher_article_mismatch", "voucher_exhausted" or "voucher_already_redeemed"
        throw utility.status(422, String(reason), utility.locale.translate("Der Gutschein kann nicht eingelöst werden"));
    }
    // #endregion
}

export async function voucherCalculate(): Promise<void> {
    // #region voucher/calculate
    // the price with the voucher - hubsome applies no discount by itself
    const { voucher } = await utility.hook["voucher/validate"]("WINTER20", { article_uuid: articleUuid });
    const price = utility.hook["voucher/calculate"](voucher, 49);
    // → 39.2 - percentage 20 of 49. fixed 10 would leave 39, free leaves 0; never below 0, rounded to cents
    // #endregion
    void price;
}

export async function voucherRedeem(code: string): Promise<void> {
    // #region voucher/redeem
    // once the member paid: record the use with the order - validated again, so the usage limit holds even when two
    // redeem the last use at the same moment
    const redemption = await utility.hook["voucher/redeem"](code, {
        resource: "member",
        resource_uuid: memberUuid,
        article_uuid: articleUuid,
        order_uuid: orderUuid
    });
    // → { uuid: "6d3a…", voucher_uuid: "f2b9…", resource: "member", resource_uuid: "4c8e…", order_uuid: "a91d…", … }
    // #endregion
    void redemption;
}

export async function voucherGetRedemptions(): Promise<void> {
    // #region voucher/get-redemptions
    // the redemptions of a voucher
    const ofVoucher = await utility.hook["voucher/get-redemptions"](voucherUuid);
    // the codes a member has redeemed, of every voucher
    const ofMember = await utility.hook["voucher/get-redemptions"]({ resource: "member", resource_uuid: memberUuid });
    // → [{ uuid: "6d3a…", voucher_uuid: "f2b9…", resource: "member", resource_uuid: "4c8e…", order_uuid: "a91d…",
    //     created_at: … }, …] - the newest first
    // #endregion
    void ofVoucher;
    void ofMember;
}
