import type { Context, ResourceUUID, Voucher, VoucherUpdate } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the length of the column `code`, see database/voucher/setup.ts */
const codeLength = 50;

/**
 * the first free code of a copy: `{code}-COPY`, then `{code}-COPY-2`, … - codes are unique without case, the original
 * is shortened so the addition fits into the column
 */
function getCodeCopy(code: string): string {
    const taken = new Set(
        (core.cache.core.get<Voucher>("voucher") ?? []).map((item) => item.code.toLowerCase())
    );
    for (let index = 1; index < 1000; index++) {
        const suffix = index === 1 ? "-COPY" : `-COPY-${index}`;
        const codeCopy = `${code.slice(0, codeLength - suffix.length)}${suffix}`;
        if (!taken.has(codeCopy.toLowerCase())) {
            return codeCopy;
        }
    }
    throw `no free code for a copy of ${code}`;
}

/**
 * duplicates a voucher, e.g. from the resource list: the copy gets a new free code (`{code}-COPY`) - along with the
 * type, the value, the description, the usage limit, the duration, the period and the articles. the redemptions are
 * not copied, the copy starts unused. it is inactive, so the new code can not be redeemed before it is checked
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const voucher = core.cache.core.getResourceByKey<Voucher>("voucher", "uuid", options.uuid);
        if (!voucher) {
            throw `voucher with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        const code = getCodeCopy(voucher.code);
        const voucherCreated = await hook["voucher/create"]({
            code,
            type: voucher.type,
            value: voucher.value,
            active: false,
            created_by: issuer
        });
        if (!voucherCreated) {
            throw "the copy was not created";
        }
        const voucherData: VoucherUpdate = {
            uuid: voucherCreated.uuid,
            description: voucher.description,
            active: false,
            usage_limit: voucher.usage_limit,
            duration: voucher.duration,
            start_at: voucher.start_at ?? null,
            end_at: voucher.end_at ?? null,
            article: voucher.article?.map(({ uuid }) => uuid) ?? null,
            updated_by: issuer
        };
        await hook["voucher/update"](voucherData);
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Voucher {code} duplicated as {copy}.", { code: voucher.code, copy: code })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the voucher: {error}", { error })
        );
        throw error;
    }
}
