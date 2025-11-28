FROM node:20-alpine

# Instalar dependencias del sistema para SQLite
RUN apk add --no-cache python3 make g++ sqlite

# Crear directorio de trabajo
WORKDIR /app

# Copiar archivos de configuración
COPY backend/package.json ./

# Instalar dependencias
RUN npm install --only=production

# Copiar código de la aplicación
COPY backend/ ./backend/
COPY frontend/ ./frontend/

# Crear directorio para datos
RUN mkdir -p /app/data

# Exponer puerto
EXPOSE 3000

# Comando para iniciar la aplicación
CMD ["node", "backend/server.js"]

