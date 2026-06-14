FROM node:18-slim

WORKDIR /app

# Copy package descriptors and install dependencies
COPY package*.json ./
RUN npm install

# Copy source files
COPY . .

# Expose Vite dev port
EXPOSE 5173

# Start development server in host-bound mode
CMD ["npm", "run", "dev"]
