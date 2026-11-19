#!/bin/sh
# prepares the content volume and the database, then starts the app (or the command given instead)
set -e
cd /app

for directory in themes media files backup certificates temporary debug secret; do
    mkdir -p "content/$directory"
done
# the keyring - only the app reads it, see app/src/scripts/shared/secret.ts
chmod 700 content/secret

# the themes of the image (the default theme, maybe one built from a theme repository) replace their copy in
# the volume, so a rebuilt image brings its theme version along. themes uploaded via the backend are kept
for theme in defaults/themes/*/; do
    name=$(basename "$theme")
    rm -rf "content/themes/$name"
    cp -R "$theme" "content/themes/$name"
    echo "[entrypoint] copied theme '$name' to content/themes"
done

# a self-signed certificate for the https server - replace content/certificates/{key,cert}.pem with your own
if [ ! -f content/certificates/key.pem ] || [ ! -f content/certificates/cert.pem ]; then
    node app/dist/scripts/core/setup/certificate.js
fi

# waits for the database, initializes it on the first start
node app/dist/scripts/database/setup/prepare.js

exec "$@"
