FROM ubuntu:latest
# define where the source code will be located
WORKDIR /app
COPY . .
RUN apt update
RUN apt install -y curl
# ----------
# setup node environment
# nvm
RUN curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
ENV NODE_VERSION=18.12.1
ENV NVM_DIR=/root/.nvm
# nodejs
RUN . "$NVM_DIR/nvm.sh" && nvm install ${NODE_VERSION}
RUN . "$NVM_DIR/nvm.sh" && nvm use v${NODE_VERSION}
RUN . "$NVM_DIR/nvm.sh" && nvm alias default v${NODE_VERSION}
ENV PATH="/root/.nvm/versions/node/v${NODE_VERSION}/bin/:${PATH}"
# make sure the correct versions are installed
RUN node --version
RUN npm --version
# dependencies
RUN npm install
RUN npm update
# ----------
RUN apt install mariadb-server mariadb-client -y
RUN mariadb --version
# ----------
EXPOSE 3000
CMD ["/etc/init.d/mariadb", "start"]
CMD ["node", "index.js"]
