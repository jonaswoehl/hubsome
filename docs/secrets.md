# Secrets

Some secrets have to be read back in plain text, so the instance stores them encrypted rather than hashed: the
passwords of mailboxes, the keys of payment providers, the secrets of webhooks and the seeds of authenticator apps. This
document covers:

- the keys these secrets are encrypted with
- how the session cookie is signed with them
- how a backup carries its keys
- how a key is rotated
- how an instance from before the keyring is migrated

The code lives in `app/src/scripts/shared/secret.ts` (the keyring), `app/src/scripts/shared/password.ts` (encryption)
and `app/src/scripts/database/setup/encrypted.ts` (every encrypted value in the database).

```mermaid
flowchart LR
    env[APP_SECRET<br/>APP_SECRET_PREVIOUS] --> keyring{{keyring<br/>secret.ts}}
    dir[content/secret/<br/>&lt;id&gt;.key, active] --> keyring
    keyring -- HKDF hubsome:encryption --> enc[encrypt / decrypt<br/>password.ts]
    keyring -- HKDF hubsome:session --> session[session cookie<br/>express-session, websocket]
    enc --> db[(database<br/>v2:&lt;id&gt;:…)]
    db --> backup[backup<br/>meta.key = ids]
    keyring -- passphrase, scrypt --> wrapped[backup download<br/>meta.key_wrapped]
```

## Contents

1. [Keys](#keys)
2. [Encrypted values](#encrypted-values)
3. [Sessions](#sessions)
4. [Backups](#backups)
5. [Rotating a key](#rotating-a-key)
6. [Migrating an instance from before the keyring](#migrating-an-instance-from-before-the-keyring)
7. [Adding an encrypted value](#adding-an-encrypted-value)
8. [When something can not be read](#when-something-can-not-be-read)

## Keys

The **keyring** holds every key an instance knows. Exactly one key is **active**. New values are encrypted with it,
and new session cookies are signed with it. The other keys stay in the keyring so the instance can still read what
they encrypted, for example values from before a rotation or a backup from another instance.

Keys come from three places:

| Source | What it is | Written to disk |
|---|---|---|
| `APP_SECRET` | The active key, if set. Any string of at least 32 characters, e.g. `openssl rand -base64 32`. Its SHA-256 is the key | Never |
| `APP_SECRET_PREVIOUS` | Former values of `APP_SECRET`, comma separated. Used only for reading | Never |
| `content/secret/<id>.key` | Keys the instance generated or imported. Each file holds 32 random bytes as base64 | Yes, mode `0600` in a directory of mode `0700` |

`content/secret/active` holds the id of the active key, but only matters when `APP_SECRET` is not set.

The instance generates a key on its first start without `APP_SECRET`, on `npm run secret:rotate`, and when no active
key can be found. It imports keys from a backup that was downloaded with a passphrase. If `active` names a key that is
missing from the directory, the start fails with an error, because the instance would otherwise encrypt with a new
key and leave the existing values unreadable.

**Key id.** Every key is known by its id: the first 16 hex characters of `HMAC-SHA256(key, "hubsome:key-id")`. The id
names the key in an encrypted value, in a backup and in the file name. The key can not be derived from its id, so the
id is not a secret.

**Derived keys.** No key is used directly. HKDF-SHA256 derives one key per purpose:

- `hubsome:encryption` for the values in the database
- `hubsome:session` for the session cookie

So the session secret reveals nothing about the encryption key.

**Lookup.** When an id is unknown, the keyring rereads `content/secret`. This picks up a key that another process
added, such as `secret:rotate` or a restore, without a restart.

`config.secret` holds the environment values. It is kept apart from `config.app`, because `config.app` is written into
every backup.

## Encrypted values

```
v2:<key id>:<iv>:<tag>:<data>
```

- **Cipher:** AES-256-GCM. The parts after the key id are base64url.
- **IV:** 12 random bytes per value, so the same secret never encrypts to the same text twice.
- **Tag:** GCM authenticates every value. A changed value is refused, not read wrongly.
- **Additional data:** `v2:<key id>` is authenticated as well, so the key id of a value can not be swapped.

`encrypt` always uses the active key. `decrypt` uses the key the value names, and throws when it is not in the
keyring, the value was changed, or the value is not in this format.

`decryptOrNull` is for values that are read along with others, such as filling the cache. It logs a value it can not
read and returns null, so one bad value does not stop the cache or the start of the instance.

**Where values are encrypted:**

| Location | Read with |
|---|---|
| `mailbox.password` | `decryptOrNull` (cache) |
| `payment_method.config`: `client_secret` (PayPal), `secret_key` and `webhook_secret` (Stripe) | `decryptOrNull` (cache) |
| `ai_instance.api_key` | `decryptOrNull` (cache). The edit page never shows it - an empty field keeps it |
| `ai_instance.config`: the values of `header` (further headers, e.g. the `Authorization` of a gateway) | `decryptOrNull` (cache). The history keeps only a fingerprint of them |
| `global.value` where `encrypt = true` | `decryptOrNull` (cache) |
| `setting` core/access: `private.password[].value` | `decryptOrNull` (settings) |
| `webhook.secret` | `decrypt` on each delivery, never cached. The cache only holds a hint (first and last 4 characters) |
| `two_factor.secret` | `decrypt` when a code is checked |
| `setting` core/linkage: `client[].token` | `decrypt` on each linkage request |
| `setting` core/linkage: `server[].token` | `decrypt` on each request to the other instance, and to check its requests (in constant time). The settings page never shows it - an empty field keeps it |

**Hashed, not encrypted.** These are only compared, never read back:

- sign-in passwords: scrypt, see `scripts/shared/credential.ts`
- API keys, member device tokens and 2FA recovery codes: SHA-256, see `scripts/database/token/data.ts`
- the links of the signin, the signup and the password reset (`signin`, `signup`, `password_reset`): SHA-256 as
  well. The mail gets the token itself, the one time it is in plain text. The code of a signin mail is salted with
  the stored hash

No key is involved, so a rotation leaves them as they are.

## Sessions

`express-session` takes the session secrets from `getSessionSecret()`: the derived session key of the active key
first, then those of every other key in the keyring. The first key signs, and all of them are accepted. After a
rotation, cookies signed with the former key stay valid until they expire.

The websocket reads the session id from the same cookie and checks its signature against the same secrets
(`getSessionIdFromSocket` in `scripts/socket/connection.ts`). A connection without a session cookie, or with a wrong
signature, is closed with code `1008`.

The session secret used to be the setting `core.security.session.general.secret`, with the same default in every
instance. It is no longer read, and `migrate:secret` removes it.

## Backups

A backup holds the values as they are stored, encrypted. It does not hold the keys.

**Creating** (`hook/backup/create.ts`):

- The table `session` is left out, because whoever has the backup could take over the signed-in sessions.
- `meta.key` lists the ids of the keys the encrypted values need, read from the values themselves.
- The database config is not written into `meta`, because it holds the database credentials.

**Downloading:**

- **Plain download** (`/download/<uuid>`) serves the file as it is, and only to a user signed in to the backend.
- **"Download with keys"** (`listener/backup/download.ts`) adds `meta.key_wrapped`: the keys of `meta.key`,
  encrypted with a passphrase. The stored backup stays without them.
  - Passphrase: at least 12 characters.
  - Key derivation: scrypt (N 2^15, r 8, p 1), then AES-256-GCM.
  - The parameters are stored with the backup. On restore they must stay in range (N up to 2^20), so a crafted file
    can not keep the server busy.

**Restoring** (`hook/backup/restore.ts`, `hook/backup/key.ts`):

1. `getBackupKeyMissing` collects the key ids the backup needs, from `meta.key` and from the values, and returns
   those not in the keyring. The restore dialog shows them.
2. If keys are missing and the backup carries `meta.key_wrapped`, the dialog asks for the passphrase.
   `importBackupKeys` decrypts the keys, checks each one against its id, and writes it to `content/secret`. It never
   makes an imported key the active one.
3. If keys are still missing, the restore stops before it writes anything.
4. The data is inserted. A `session` table in an older backup is skipped.
5. `reencryptEncrypted` re-encrypts every value that is not under the active key with the active key.

A backup made on an instance can always be restored on that instance, because its former keys stay in
`content/secret`. A passphrase is only needed for a backup from another instance, or after `content/secret` was lost.

A backup from before the keyring has no `meta.key`. Its values are in the former format, which no key reads. The
restore dialog says so; run `npm run migrate:secret` after restoring it.

## Rotating a key

```sh
npm run secret:rotate      # docker compose exec hubsome npm run secret:rotate
```

**Without `APP_SECRET`:**

1. Run the script. It creates a new key in `content/secret`, makes it active, and re-encrypts every value with it in
   one transaction.
2. Restart the instance.

**With `APP_SECRET`:**

1. Set the new value as `APP_SECRET`, and the former one as `APP_SECRET_PREVIOUS`.
2. Run the script. It re-encrypts every value with the new key.
3. Restart the instance.

The script can not create a key while `APP_SECRET` is set, because `APP_SECRET` names the active key.

After the restart:

- Nobody is signed out: cookies signed with the former key stay valid as long as that key is in the keyring, which it
  is in `content/secret`, and with `APP_SECRET` as long as `APP_SECRET_PREVIOUS` holds the former value. Without it,
  everyone is signed out once.
- Former keys stay in `content/secret`, because backups made before still need them.

Between the script and the restart, the running instance still encrypts with the former key. Those values stay
readable, and the next rotation re-encrypts them.

**Changing `APP_SECRET` without keeping the former value** leaves every value it encrypted unreadable:

- The instance logs it and still starts.
- Mailboxes, payment methods and webhooks lose their secrets, and accounts with 2FA can not sign in.
- Setting the former value as `APP_SECRET_PREVIOUS` fixes this. If the former value is gone, the secrets have to be
  entered again.

**Moving from `content/secret` to `APP_SECRET` or back** needs no extra step. The keys of the directory are always
read, so `secret:rotate` re-encrypts everything with whichever key is active.

## Migrating an instance from before the keyring

Up to version 0.24, every instance encrypted with the same key, which was in the source code: AES-256-CBC, one IV per
process, no authentication, stored as `<iv hex>:<data hex>`. The session cookie was signed with a default secret from
the settings, and the secrets of webhooks were stored in plain text.

The migration is not part of the start. It is a script of its own:

```sh
npm run migrate:secret     # docker compose exec hubsome npm run migrate:secret
```

`scripts/database/setup/migrate-secret.ts` does the following in one transaction:

1. **Converts every value in the former format** to the current one, with the active key. Webhook secrets and the
   linkage tokens of the other instance (`server[].token`) are encrypted for the first time.
2. **Leaves values in the current format as they are.** So the script can run again, for example after an old backup
   was restored. A second run reports `0 row(s)`.
3. **Removes `session.general.secret`** from the security settings.

If a value can not be converted, the script names its location and changes nothing.

**Between the update and the migration**, the instance starts, but it can not read the former values:

- They are logged as `[secret] can not decrypt …`, and the cached values stay empty.
- Mail, payments and webhooks fail.
- Accounts with 2FA can not sign in.

So run the migration right after the update. Everyone is signed out once, because the session secret is new.

**Backups made before the update** still hold the former values and the table `session`. Since the former key was
public, these backups protect neither. Delete those you do not need.

## Adding an encrypted value

1. Encrypt on write with `encrypt` from `scripts/shared/password.ts`.
2. Decrypt on read:
   - `decryptOrNull` where it is read along with others (cache, settings)
   - `decrypt` where it is used right away and a failure should be reported
3. Add the location to `convertEncrypted` in `scripts/database/setup/encrypted.ts`, and to the table above.
   Otherwise a rotation, a restore and the migration miss it, and the value stays under a former key.

The column needs room: a value takes about `59 + 4/3 × length` characters.

## When something can not be read

| Message | Cause | Fix |
|---|---|---|
| `the value is not encrypted in the current format - run npm run migrate:secret` | A value from before the keyring | `npm run migrate:secret` |
| `the value is encrypted with the key <id>, which is not in the keyring` | `APP_SECRET` was changed, or `content/secret` was lost | Set the former value as `APP_SECRET_PREVIOUS`, or put back `content/secret/<id>.key` |
| `the active key <id> is missing in …/content/secret` | The file of the active key is gone | Put it back, or set `APP_SECRET` |
| `the backup needs the key(s) <id>, which are not in the keyring` | A backup from another instance, downloaded without keys | Download it there with "Download with keys" |
| `the passphrase is wrong` | Wrong passphrase, or the wrapped keys were changed | Use the passphrase the backup was downloaded with |
| `APP_SECRET has to be at least 32 characters long` | `APP_SECRET` is too short | e.g. `openssl rand -base64 32` |
| `[scripts/core/server/websocket] refused a connection` | A websocket with no session cookie, or a wrong signature | Nothing to do for an old tab. Reloading the page fixes it |
