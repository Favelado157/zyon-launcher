FROM node:24-alpine
ENV NODE_ENV=production PORT=8787 SKIN_DATA_DIR=/data
WORKDIR /app
COPY server.cjs ./
RUN mkdir -p /data && chown -R node:node /app /data
USER node
EXPOSE 8787
VOLUME ["/data"]
CMD ["node","server.cjs"]
