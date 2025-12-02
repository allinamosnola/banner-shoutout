# Aplicación Web de Mensajería en Tiempo Real para Raspberry Pi 5

Aplicación web que permite enviar mensajes desde un dispositivo y mostrarlos en otros dispositivos conectados en tiempo real, utilizando Docker Compose en Raspberry Pi 5.

## Características

- **Comunicación en tiempo real**: WebSockets (Socket.io) para actualizaciones instantáneas
- **Sistema de habitaciones**: Múltiples habitaciones que pueden comunicarse entre sí
- **Envío selectivo**: Enviar mensajes a habitaciones específicas o a todas las habitaciones
- **Persistencia**: Base de datos SQLite para guardar mensajes activos y configuración
- **Interfaz responsive**: Diseño optimizado para móviles y tablets
- **Mensajes predefinidos**: Botones personalizables gestionados desde el panel de administración
- **Mensajes personalizados**: Campo de texto para enviar mensajes custom
- **Display permanente**: Página dedicada para mostrar mensajes recibidos de todas las habitaciones
- **Panel de administración**: Gestión completa de habitaciones y mensajes predefinidos con control de acceso

## Requisitos

- Raspberry Pi 5
- Docker y Docker Compose instalados
- Conexión a red local (WiFi/LAN)

## Plug & Play

Crea un directorio y copia el archivo docker-compose.yml

```yaml
services:
  app:
    image: allinamosnola/banner-shoutout:latest
    container_name: banner-shoutout
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data  # Solo montar el volumen de datos
    environment:
      - NODE_ENV=production
      - PORT=3000
    restart: unless-stopped
    networks:
      - app-network

networks:
  app-network:
    driver: bridge
```
Levantamos el servicio con:
```bash
docker compose up -d
````

¡Listo! Puedes comenzar a enviar avisos entre dispositivos.

## Instalación

### 1. Clonar o descargar el proyecto

```bash
cd ~
git clone <tu-repositorio> banner-shoutout
cd banner-shoutout
```

### 2. Construir y ejecutar con Docker Compose

```bash
docker-compose up -d --build
```

Esto construirá la imagen Docker y levantará el contenedor en segundo plano.

### 3. Acceder a la aplicación

Una vez iniciado, la aplicación estará disponible en:

- **Enviar mensajes**: `http://<IP-DEL-RASPBERRY-PI>:3000`
- **Ver display**: `http://<IP-DEL-RASPBERRY-PI>:3000/display`
- **Panel de administración**: `http://<IP-DEL-RASPBERRY-PI>:3000/admin` (contraseña por defecto: `admin`)

Para encontrar la IP de tu Raspberry Pi:

```bash
hostname -I
```

## Uso

### Enviar Mensajes

1. Abre `http://<IP-RASPBERRY-PI>:3000` en cualquier dispositivo de la red local
2. Selecciona tu habitación en el selector "Mi Habitación"
3. Selecciona la habitación destino en "Enviar a" (o selecciona "📢 Todas las habitaciones" para enviar a todas)
4. Presiona uno de los botones predefinidos (ej: "En junta", "Disponible", etc.)
5. O escribe un mensaje personalizado y presiona "Enviar"
6. El mensaje se enviará inmediatamente a la habitación destino o a todas las habitaciones

### Visualizar Mensajes

1. Abre `http://<IP-RASPBERRY-PI>:3000/display` en el dispositivo donde quieres mostrar el mensaje
2. Selecciona una habitación específica o "Todas las habitaciones" para ver todos los mensajes
3. Los mensajes se mostrarán automáticamente cuando se envíen desde otras habitaciones
4. Cada mensaje muestra qué habitación lo envió y a qué habitación está dirigido
5. El mensaje permanecerá visible hasta que se envíe uno nuevo a esa habitación

### Panel de Administración

1. Abre `http://<IP-RASPBERRY-PI>:3000/admin` en cualquier navegador
2. Ingresa la contraseña (por defecto: `admin`)
3. **Gestionar Habitaciones**:
   - Agregar nuevas habitaciones
   - Editar nombres de habitaciones existentes
   - Eliminar habitaciones
4. **Gestionar Mensajes Predefinidos**:
   - Agregar nuevos mensajes predefinidos
   - Editar texto de mensajes existentes
   - Cambiar el orden de los mensajes (usando el campo de orden)
   - Eliminar mensajes predefinidos
5. **Cambiar Contraseña**:
   - En la sección de Configuración, ingresa una nueva contraseña y presiona "Cambiar Contraseña"

## Personalización

### Gestión desde el Panel de Administración

**Recomendado**: Usa el panel de administración (`/admin`) para gestionar habitaciones y mensajes predefinidos. Los cambios se aplican inmediatamente sin necesidad de reiniciar el servidor.

### Agregar Nuevos Mensajes Predefinidos

1. Accede al panel de administración (`/admin`)
2. Ve a la sección "Mensajes Predefinidos"
3. Haz clic en "+ Agregar Mensaje"
4. Ingresa el texto del mensaje
5. Opcionalmente, ajusta el orden de visualización

### Gestionar Habitaciones

1. Accede al panel de administración (`/admin`)
2. Ve a la sección "Habitaciones"
3. Agrega nuevas habitaciones, edita nombres existentes o elimina habitaciones según necesites

### Cambiar el Puerto

Edita `docker-compose.yml` y cambia el puerto:

```yaml
ports:
  - "8080:3000"  # Cambia 8080 por el puerto que desees
```

### Modificar Estilos

Los estilos están en `frontend/css/styles.css`. Puedes modificar las variables CSS en `:root` para cambiar colores y otros aspectos visuales.

## Estructura del Proyecto

```
banner-shoutout/
├── docker-compose.yml          # Configuración de Docker Compose
├── Dockerfile                  # Imagen Docker del backend
├── backend/
│   ├── server.js               # Servidor Express + Socket.io
│   ├── middleware/
│   │   └── auth.js             # Middleware de autenticación
│   ├── routes/
│   │   ├── messages.js        # Rutas API REST públicas
│   │   └── admin.js            # Rutas API REST de administración
│   ├── models/
│   │   └── message.js         # Modelo de datos SQLite
│   └── package.json           # Dependencias Node.js
├── frontend/
│   ├── index.html             # Página de envío de mensajes
│   ├── display.html           # Página de visualización
│   ├── admin.html             # Panel de administración
│   ├── css/
│   │   ├── styles.css         # Estilos CSS principales
│   │   └── admin.css          # Estilos CSS del panel de admin
│   └── js/
│       ├── sender.js          # Cliente para enviar mensajes
│       ├── receiver.js        # Cliente para recibir mensajes
│       └── admin.js           # Cliente del panel de administración
├── data/                      # Base de datos SQLite (se crea automáticamente)
└── README.md                  # Este archivo
```

## Comandos Útiles

### Ver logs del contenedor

```bash
docker-compose logs -f
```

### Detener la aplicación

```bash
docker-compose down
```

### Reiniciar la aplicación

```bash
docker-compose restart
```

### Reconstruir después de cambios

```bash
docker-compose up -d --build
```

### Acceder al contenedor

```bash
docker-compose exec app sh
```

## Solución de Problemas

### El contenedor no inicia

- Verifica que Docker y Docker Compose estén instalados correctamente
- Revisa los logs: `docker-compose logs`
- Asegúrate de que el puerto 3000 no esté en uso

### No puedo acceder desde otros dispositivos

- Verifica que todos los dispositivos estén en la misma red
- Confirma la IP del Raspberry Pi con `hostname -I`
- Verifica que el firewall no esté bloqueando el puerto 3000

### Los mensajes no se actualizan

- Verifica la conexión WebSocket en la consola del navegador (F12)
- Asegúrate de que el contenedor esté corriendo: `docker-compose ps`
- Revisa los logs del servidor: `docker-compose logs -f`
- Verifica que hayas seleccionado una habitación en el selector

### No puedo acceder al panel de administración

- Verifica que estés usando la contraseña correcta (por defecto: `admin`)
- Si olvidaste la contraseña, puedes reiniciar la base de datos eliminando el archivo `data/messages.db` y reiniciando el contenedor
- Verifica que la sesión no haya expirado (las sesiones duran 24 horas)

### Los mensajes predefinidos no aparecen

- Verifica que hayas agregado mensajes predefinidos desde el panel de administración
- Si es la primera vez, los mensajes por defecto se crearán automáticamente
- Revisa la consola del navegador para ver si hay errores al cargar los mensajes

## Características Técnicas

### Sistema de Habitaciones

- Cada habitación puede enviar mensajes a otras habitaciones específicas
- Opción para enviar mensajes a todas las habitaciones simultáneamente
- Los mensajes se muestran en tiempo real en todas las habitaciones conectadas
- Cada mensaje indica la habitación origen y destino

### Panel de Administración

- **Autenticación**: Sistema de sesiones con tokens
- **Gestión de Habitaciones**: CRUD completo (Crear, Leer, Actualizar, Eliminar)
- **Gestión de Mensajes Predefinidos**: CRUD completo con ordenamiento personalizable
- **Seguridad**: Contraseña protegida con hash SHA-256
- **Sesiones**: Tokens de sesión con expiración de 24 horas

### Base de Datos

- **Tabla `rooms`**: Almacena las habitaciones del sistema
- **Tabla `messages`**: Almacena los mensajes enviados entre habitaciones
- **Tabla `predefined_messages`**: Almacena los mensajes predefinidos configurables
- **Tabla `admin_config`**: Almacena la configuración de administración (contraseña)

## Tecnologías Utilizadas

- **Backend**: Node.js 20, Express.js, Socket.io
- **Base de Datos**: SQLite3
- **Autenticación**: Sistema de sesiones con tokens
- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Containerización**: Docker, Docker Compose
- **Arquitectura**: ARM64 compatible con Raspberry Pi 5

## Licencia

MIT

## Contribuciones

Las contribuciones son bienvenidas. Por favor, abre un issue o pull request si tienes sugerencias o mejoras.

