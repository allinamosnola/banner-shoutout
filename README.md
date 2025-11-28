# Aplicación Web de Mensajería en Tiempo Real para Raspberry Pi 5

Aplicación web que permite enviar mensajes desde un dispositivo y mostrarlos en otros dispositivos conectados en tiempo real, utilizando Docker Compose en Raspberry Pi 5.

## Características

- **Comunicación en tiempo real**: WebSockets (Socket.io) para actualizaciones instantáneas
- **Persistencia**: Base de datos SQLite para guardar mensajes activos
- **Interfaz responsive**: Diseño optimizado para móviles y tablets
- **Botones personalizables**: Fácil de agregar nuevos botones de mensaje
- **Mensajes personalizados**: Campo de texto para enviar mensajes custom
- **Display permanente**: Página dedicada para mostrar mensajes recibidos

## Requisitos

- Raspberry Pi 5
- Docker y Docker Compose instalados
- Conexión a red local (WiFi/LAN)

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

Para encontrar la IP de tu Raspberry Pi:

```bash
hostname -I
```

## Uso

### Enviar Mensajes

1. Abre `http://<IP-RASPBERRY-PI>:3000` en cualquier dispositivo de la red local
2. Presiona uno de los botones predefinidos (ej: "En junta", "Disponible", etc.)
3. O escribe un mensaje personalizado y presiona "Enviar"
4. El mensaje se enviará inmediatamente a todos los dispositivos conectados

### Visualizar Mensajes

1. Abre `http://<IP-RASPBERRY-PI>:3000/display` en el dispositivo donde quieres mostrar el mensaje
2. El mensaje se mostrará automáticamente cuando se envíe desde otro dispositivo
3. El mensaje permanecerá visible hasta que se envíe uno nuevo

## Personalización

### Agregar Nuevos Botones

Edita `frontend/index.html` y agrega nuevos botones en la sección `buttons-container`:

```html
<button class="message-btn" data-message="Tu mensaje aquí">
    Tu mensaje aquí
</button>
```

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
│   ├── routes/
│   │   └── messages.js        # Rutas API REST
│   ├── models/
│   │   └── message.js         # Modelo de datos SQLite
│   └── package.json           # Dependencias Node.js
├── frontend/
│   ├── index.html             # Página de envío de mensajes
│   ├── display.html           # Página de visualización
│   ├── css/
│   │   └── styles.css         # Estilos CSS
│   └── js/
│       ├── sender.js          # Cliente para enviar mensajes
│       └── receiver.js        # Cliente para recibir mensajes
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

## Tecnologías Utilizadas

- **Backend**: Node.js 20, Express.js, Socket.io
- **Base de Datos**: SQLite3
- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Containerización**: Docker, Docker Compose
- **Arquitectura**: ARM64 compatible con Raspberry Pi 5

## Licencia

MIT

## Contribuciones

Las contribuciones son bienvenidas. Por favor, abre un issue o pull request si tienes sugerencias o mejoras.

