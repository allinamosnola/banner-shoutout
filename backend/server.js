const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const MessageModel = require('./models/message');
const messageRoutes = require('./routes/messages');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;

// Inicializar modelo de mensajes
const messageModel = new MessageModel();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// Rutas API
app.use('/api/messages', messageRoutes(messageModel));

// Ruta raíz - redirigir a index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Ruta para display
app.get('/display', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/display.html'));
});

// WebSocket - Socket.io
io.on('connection', (socket) => {
  console.log('Cliente conectado:', socket.id);

  // Enviar mensaje activo actual al cliente que se conecta
  messageModel.getActiveMessage((err, message) => {
    if (!err && message) {
      socket.emit('message', { text: message.text });
    }
  });

  // Escuchar nuevos mensajes
  socket.on('send-message', (data) => {
    const { text } = data;
    
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return socket.emit('error', { message: 'El texto del mensaje es requerido' });
    }

    // Guardar en base de datos
    messageModel.createMessage(text.trim(), (err, message) => {
      if (err) {
        return socket.emit('error', { message: 'Error al guardar el mensaje' });
      }

      // Emitir a todos los clientes conectados
      io.emit('message', { text: message.text });
      console.log(`Mensaje enviado: "${message.text}"`);
    });
  });

  socket.on('disconnect', () => {
    console.log('Cliente desconectado:', socket.id);
  });
});

// Manejo de errores de la base de datos
process.on('SIGINT', () => {
  console.log('\nCerrando servidor...');
  messageModel.close();
  server.close(() => {
    console.log('Servidor cerrado');
    process.exit(0);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor corriendo en http://0.0.0.0:${PORT}`);
  console.log(`Accede desde tu navegador en: http://localhost:${PORT}`);
  console.log(`Para visualizar mensajes: http://localhost:${PORT}/display`);
});

