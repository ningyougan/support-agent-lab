FROM node:20-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY data ./data
COPY eval ./eval
COPY scripts ./scripts

EXPOSE 3001

CMD ["node", "src/server.js"]
