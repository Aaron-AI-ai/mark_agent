FROM node:22-alpine
WORKDIR /app
COPY server/ ./server/
ENV HOST=0.0.0.0 PORT=4517
EXPOSE 4517
CMD ["node", "server/server.js"]
