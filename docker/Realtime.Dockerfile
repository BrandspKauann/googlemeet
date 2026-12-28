FROM node:24-alpine
WORKDIR /srv
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund ws@8.23.4 ioredis@6.2.0
COPY cloud/room-notices.mjs cloud/
COPY docker/realtime.mjs docker/
USER node
CMD ["node","docker/realtime.mjs"]
