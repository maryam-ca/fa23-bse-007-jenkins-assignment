# Jenkins Agent image: official inbound agent + Node.js 22 (needed to run the portal's tests).
FROM node:22-bookworm-slim AS node

FROM jenkins/inbound-agent:latest-jdk21
USER root
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -sf /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
 && node --version && npm --version && git --version
USER jenkins
