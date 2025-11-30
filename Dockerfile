FROM node:20-alpine

# Instalar dependencias del sistema para SQLite
RUN apk add --no-cache python3 make g++ sqlite su-exec

# Crear directorio de trabajo
WORKDIR /app

# Copiar archivos de configuración
COPY backend/package.json ./

# Instalar dependencias
RUN npm install --only=production

# Copiar código de la aplicación
COPY backend/ ./backend/
COPY frontend/ ./frontend/

# Crear script de entrada
RUN echo '#!/bin/sh' > /entrypoint.sh && \
    echo 'set -e' >> /entrypoint.sh && \
    echo 'mkdir -p /app/data' >> /entrypoint.sh && \
    echo 'chmod -R 777 /app/data 2>/dev/null || true' >> /entrypoint.sh && \
    echo 'if [ -f /app/data/messages.db ]; then chmod 666 /app/data/messages.db 2>/dev/null || true; fi' >> /entrypoint.sh && \
    echo 'exec "$@"' >> /entrypoint.sh && \
    chmod +x /entrypoint.sh

# Crear usuario no-root
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Cambiar a root temporalmente para el entrypoint
USER root

# Exponer puerto
EXPOSE 3000

# Usar entrypoint que ajusta permisos y luego ejecuta como nodejs
ENTRYPOINT ["/entrypoint.sh"]
CMD ["su-exec", "nodejs", "node", "backend/server.js"]