# Secrets

For the operator of an instance. Some secrets have to be read back in plain text, so the instance stores them
encrypted rather than hashed: the passwords of mailboxes, the keys of payment providers, the secrets of webhooks and
the seeds of authenticator apps. This document covers the keys they are encrypted with, how the session cookie is
signed with the same keys, how a backup carries its keys, how a key is rotated, and how an instance from before the
keyring is migrated.

```mermaid
flowchart LR
    env[APP_SECRET<br/>APP_SECRET_PREVIOUS] --> keyring{{keyring}}
    dir[key directory<br/>in the content volume] --> keyring
    keyring -- encryption key --> enc[encrypt / decrypt]
    keyring -- session key --> session[session cookie<br/>pages and websocket]
    enc --> db[(database<br/>values name their key)]
    db --> backup[backup<br/>lists the key ids]
    keyring -- passphrase --> wrapped[download with keys]
```

## Contents

1. [Encrypted and hashed](#encrypted-and-hashed)
2. [The keyring](#the-keyring)
3. [Sessions](#sessions)
4. [Backups and keys](#backups-and-keys)
5. [Rotating a key](#rotating-a-key)
6. [Migrating from before the keyring](#migrating-from-before-the-keyring)
7. [When something can not be read](#when-something-can-not-be-read)

## Encrypted and hashed

**Encrypted** values are read back in plain text when they are used. Every one of them names the key it was
encrypted with, so the instance can still read it after a rotation. A changed value is refused, not read wrongly.

| Value | Read |
|---|---|
| The password of a mailbox | At the start, into the cache |
| The secrets of a payment method: the client secret of PayPal, the secret key and the webhook secret of Stripe | At the start, into the cache |
| The API key of an AI instance | At the start, into the cache |
| The further headers of an AI instance, e.g. the authorization of a gateway | At the start, into the cache. The history keeps only a fingerprint of them |
| A global marked as encrypted | At the start, into the cache |
| The passwords of the private access in Settings → Access | With the settings |
| The secret of a webhook | On each delivery, never cached. The backend shows only its first and last characters |
| The seed of an authenticator app | When a code is checked |
| The tokens of the linked instances in Settings → Linkage, both the clients and the servers | On each request between the instances |

A value that can not be read while the cache is filled is logged and left empty, so one bad value does not stop the
start of the instance. A value that is read when it is used reports its error right away.

**Hashed** values are only compared, never read back. No key is involved, so a rotation leaves them as they are:

| Value | Hash |
|---|---|
| Sign-in passwords of users and members | scrypt, with a salt per password |
| API keys, access tokens, device tokens and the challenges of two-factor signins | SHA-256 |
| The links of the signin, the signup and the password reset | SHA-256. The mail gets the token itself, the one time it is in plain text |
| Recovery codes of two-factor authentication | SHA-256 |

## The keyring

The keyring holds every key an instance knows. Exactly one key is **active**: new values are encrypted with it and
new session cookies are signed with it. The other keys stay in the keyring so the instance can still read what they
encrypted - values from before a rotation, or a backup from another instance.

- **`APP_SECRET`** is the active key when it is set: any string of at least 32 characters, e.g. the output of
  `openssl rand -base64 32`. It is never written to disk.
- **`APP_SECRET_PREVIOUS`** holds former values of `APP_SECRET`, comma separated, and is used only for reading.
- **The key directory** `secret` in the content volume holds the keys the instance generated or imported, one file
  per key, readable by the instance only; a file named `active` names the active one, which only matters while
  `APP_SECRET` is not set.
- **Key ids.** Every key is known by a short id, derived from the key in a way that can not be reversed, so the id
  is no secret; it names the key in an encrypted value, in a backup and in the file name of the key.
- **Derived keys.** No key is used directly: one key is derived for the values in the database and another for the
  session cookie, so the session secret reveals nothing about the encryption key.

The instance generates a key on its first start without `APP_SECRET`, on `npm run secret:rotate`, and when the
directory holds no active key, for example when all of its keys were imported from backups. If `active` names a key
whose file is gone, the start fails with an error, because the instance would otherwise encrypt with a new key and
leave the existing values unreadable. When an unknown key id turns up, the instance rereads the directory, so a key
that another process added, by a rotation or a restore, is found without a restart.

## Sessions

The session cookie of the backend and of the frontend is signed with the session key of the active key. The session
keys of every other key in the keyring are accepted as well. The websocket reads the session from the same cookie
and checks its signature against the same keys; a connection without a session cookie, or with a wrong signature,
is refused.

After a rotation, cookies signed with the former key stay valid until they expire - as long as the former key is in
the keyring. It always is in the key directory; with `APP_SECRET` it is as long as `APP_SECRET_PREVIOUS` holds the
former value. Without it, everyone is signed out once.

Up to version 0.24, the session secret was a setting with the same default in every instance. It is no longer read,
and the migration removes it.

## Backups and keys

A backup holds the values as they are stored, encrypted, and lists the ids of the keys they need. It does not hold
the keys themselves, and it leaves out the sessions, because whoever has the backup could otherwise take over the
signed-in sessions. The database credentials are not written into it either, nor the runs of the schedules and the
background jobs (`schedule_run`, `background_job`, `background_task`), which hold for the moment only.

**The backup plan** ([operations.md](operations.md#the-plan-of-the-backups)) stores its passphrase, encrypted with the
key of the instance, in `setting.core.backup`. The backups it copies to its targets carry the keys they need, wrapped
with it (`key_wrapped`), like "Download with keys"; the one kept on the instance stays without them. Without a
passphrase a backup at a target holds no keys and can only be restored where the keys of this instance are.

**Downloading.** The backup page offers two downloads:

- **Download** serves the stored file as it is, and only to a user signed in to the backend.
- **Download with keys** asks for a passphrase of at least 12 characters and adds the keys the backup needs,
  encrypted with the passphrase. The stored backup stays without them. The passphrase is not stored; keep it apart
  from the backup.

**Restoring.** The restore dialog reads the keys the backup needs and compares them with the keyring:

1. Every key is in the keyring: the restore runs.
2. Keys are missing and the backup was downloaded with keys: the dialog asks for the passphrase. The keys are
   checked against their ids and put into the key directory. An imported key never becomes the active one.
3. Keys are missing and the backup was downloaded without them: the dialog names the missing ids and the restore
   stops before it writes anything.

After the data is inserted, every value that is not under the active key is re-encrypted with it. A sessions table in
an older backup is skipped.

```mermaid
flowchart TD
    A[Backup is restored] --> B{Keys in the keyring?}
    B -- all --> OK[Restore, then re-encrypt<br/>with the active key]
    B -- some missing --> C{Downloaded with keys?}
    C -- yes --> D[Passphrase] --> E{Correct?}
    E -- yes --> F[Keys imported] --> OK
    E -- no --> X[Nothing is written]
    C -- no --> X
```

A backup made on an instance can always be restored on that instance, because its former keys stay in the key
directory. A passphrase is only needed for a backup from another instance, or after the key directory was lost.

A backup from before the keyring lists no keys, and its values are in the former format, which no key reads. The
restore dialog says so; run `npm run migrate:secret` after restoring it.

## Rotating a key

```sh
npm run secret:rotate      # docker compose exec hubsome npm run secret:rotate
```

**Without `APP_SECRET`:**

1. Run the script. It creates a new key in the key directory, makes it active, and re-encrypts every value with it
   in one transaction.
2. Restart the instance.

**With `APP_SECRET`:**

1. Set the new value as `APP_SECRET`, and the former one as `APP_SECRET_PREVIOUS`.
2. Run the script. It re-encrypts every value with the new key.
3. Restart the instance.

The script can not create a key while `APP_SECRET` is set, because `APP_SECRET` names the active key; it says so
and stops.

After the restart:

- Nobody is signed out, as long as the former key is in the keyring, see [Sessions](#sessions).
- Former keys stay in the key directory, because backups made before still need them.

Between the script and the restart, the running instance still encrypts with the former key. Those values stay
readable, and the next rotation re-encrypts them.

**Changing `APP_SECRET` without keeping the former value** leaves every value it encrypted unreadable:

- The instance logs it and still starts.
- Mailboxes, payment methods and webhooks lose their secrets, and accounts with two-factor authentication can not
  sign in.
- Setting the former value as `APP_SECRET_PREVIOUS` fixes this. If the former value is gone, the secrets have to be
  entered again.

**Moving from the key directory to `APP_SECRET` or back** needs no extra step. The keys of the directory are always
read, so `secret:rotate` re-encrypts everything with whichever key is active.

## Migrating from before the keyring

Up to version 0.24, every instance encrypted with the same key, which was part of hubsome itself, without
authentication of the values. The session cookie was signed with a default secret from the settings, and the
secrets of webhooks and the tokens of linked server instances were stored in plain text.

The migration is not part of the start. It is a script of its own:

```sh
npm run migrate:secret     # docker compose exec hubsome npm run migrate:secret
```

In one transaction it:

1. **Converts every value in the former format** to the current one, with the active key. Webhook secrets and the
   tokens of linked server instances are encrypted for the first time.
2. **Leaves values in the current format as they are.** So the script can run again, for example after an old
   backup was restored. A second run reports `0 row(s)`.
3. **Removes the former session secret** from the security settings.

If a value can not be converted, the script names its location and changes nothing.

**Between the update and the migration**, the instance starts, but it can not read the former values:

- They are logged as `[secret] can not decrypt …`, and the cached values stay empty.
- Mail, payments and webhooks fail.
- Accounts with two-factor authentication can not sign in.

So run the migration right after the update, then restart the instance. Everyone is signed out once, because the
session secret is new.

**Backups made before the update** still hold the former values and the sessions. Since the former key was public,
these backups protect neither. Delete those you do not need.

## When something can not be read

| Message | Cause | Fix |
|---|---|---|
| `the value is not encrypted in the current format - run npm run migrate:secret` | A value from before the keyring | `npm run migrate:secret` |
| `the value is encrypted with the key <id>, which is not in the keyring` | `APP_SECRET` was changed, or the key directory was lost | Set the former value as `APP_SECRET_PREVIOUS`, or put back the file `<id>.key` |
| `the value encrypted with the key <id> was changed and can not be read` | The stored value was altered | Enter the secret again |
| `the active key <id> is missing in …/secret` | The file of the active key is gone | Put it back, or set `APP_SECRET` |
| `the backup needs the key(s) <id>, which are not in the keyring` | A backup from another instance, downloaded without keys | Download it there with "Download with keys" |
| `the passphrase is wrong` | Wrong passphrase, or the wrapped keys were changed | Use the passphrase the backup was downloaded with |
| `the key <id> of the backup is damaged` | A key in the backup does not match its id | Download the backup again with keys |
| `APP_SECRET has to be at least 32 characters long` | `APP_SECRET` is too short | e.g. `openssl rand -base64 32` |
| `[scripts/core/server/websocket] refused a connection: invalid session cookie signature` | A tab from before a rotation whose key is no longer in the keyring | Nothing to do for an old tab. Reloading the page fixes it |
