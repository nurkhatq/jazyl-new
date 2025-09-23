FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package.json ./
RUN npm install --omit=dev

# Copy application
COPY . .

EXPOSE 3001

CMD ["node", "src/index.js"]
