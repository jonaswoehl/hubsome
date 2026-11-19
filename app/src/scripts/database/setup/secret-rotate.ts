import { reencryptEncrypted } from "@src/scripts/database/setup/encrypted.js";
import * as config from "@src/config.js";
import { getActiveKey, rotateKey } from "@src/scripts/shared/secret.js";

/**
 * `npm run secret:rotate` - encrypts every value with a new key, see scripts/shared/secret.ts
 *
 * - without `APP_SECRET`, it creates the new key in content/secret and makes it the active one
 * - with `APP_SECRET`, the new key is the new value of `APP_SECRET` - set it, and the former one as
 *   `APP_SECRET_PREVIOUS`, then run this
 *
 * the former key stays, as backups made before need it. the instance encrypts with the new key and signs the
 * sessions with it after its restart - until then it still reads with the former one, so nothing breaks meanwhile
 */
try {
    const previous = getActiveKey().id;
    const { id } = config.secret.active ? getActiveKey() : rotateKey();
    const changed = await reencryptEncrypted();
    console.log(
        config.secret.active
            ? `re-encrypted ${changed} row(s) with the key ${id} of APP_SECRET`
            : `created the key ${id} (formerly ${previous}) and re-encrypted ${changed} row(s) with it`
    );
    console.log("restart the instance, so it encrypts with the new key as well");
    process.exit(0);
} catch (error) {
    console.error(error);
    process.exit(1);
}
