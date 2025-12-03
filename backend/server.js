const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const MessageModel = require('./models/message');
const messageRoutes = require('./routes/messages');
const adminRoutes = require('./routes/admin');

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

// Rutas PWA - Headers específicos para manifest y service worker
app.get('/manifest.json', (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json');
  res.sendFile(path.join(__dirname, '../frontend/manifest.json'));
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(__dirname, '../frontend/sw.js'));
});

// Rutas API
app.use('/api/messages', messageRoutes(messageModel));
app.use('/api/admin', adminRoutes(messageModel));

// Ruta para administración
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/admin.html'));
});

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

  // Unirse a una habitación
  socket.on('join-room', (data) => {
    const { roomId } = data;
    if (roomId) {
      socket.join(`room-${roomId}`);
      socket.currentRoom = roomId;
      console.log(`Cliente ${socket.id} se unió a la habitación ${roomId}`);
      
      // Enviar mensaje activo actual de esta habitación
      messageModel.getActiveMessage(roomId, (err, message) => {
        if (!err && message) {
          socket.emit('message', { 
            text: message.text,
            room_id: message.room_id,
            from_room_id: message.from_room_id,
            room_name: message.room_name,
            from_room_name: message.from_room_name
          });
        }
      });
      
      // Enviar todos los mensajes activos para que vea mensajes entre habitaciones
      messageModel.getAllActiveMessages((err, messages) => {
        if (!err && messages) {
          socket.emit('all-active-messages', messages);
        }
      });
    }
  });

  // Escuchar nuevos mensajes
  socket.on('send-message', (data) => {
    const { text, room_id, from_room_id } = data;
    
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return socket.emit('error', { message: 'El texto del mensaje es requerido' });
    }
    
    if (!room_id || isNaN(parseInt(room_id))) {
      return socket.emit('error', { message: 'El ID de habitación destino es requerido' });
    }
    
    if (!from_room_id || isNaN(parseInt(from_room_id))) {
      return socket.emit('error', { message: 'El ID de habitación origen es requerido' });
    }

    // Guardar en base de datos
    messageModel.createMessage(text.trim(), parseInt(room_id), parseInt(from_room_id), (err, message) => {
      if (err) {
        return socket.emit('error', { message: 'Error al guardar el mensaje' });
      }

      // Obtener información completa del mensaje desde la base de datos
      messageModel.getActiveMessage(parseInt(room_id), (err, fullMessage) => {
        if (err || !fullMessage) {
          // Si no se puede obtener el mensaje completo, usar los datos básicos
          messageModel.getAllRooms((err, rooms) => {
            if (!err) {
              const room = rooms.find(r => r.id === message.room_id);
              const fromRoom = rooms.find(r => r.id === message.from_room_id);
              
              const messageData = {
                text: message.text,
                room_id: message.room_id,
                from_room_id: message.from_room_id,
                room_name: room ? room.name : null,
                from_room_name: fromRoom ? fromRoom.name : null,
                created_at: new Date().toISOString()
              };

              // Confirmar al remitente que el mensaje se envió correctamente
              socket.emit('message', messageData);
              
              // Emitir a la habitación destino
              io.to(`room-${room_id}`).emit('message', messageData);
              
              // Emitir a todas las habitaciones para que vean los mensajes entre sí
              io.emit('room-message', messageData);
              
              console.log(`Mensaje de "${fromRoom ? fromRoom.name : from_room_id}" a "${room ? room.name : room_id}": "${message.text}"`);
            }
          });
        } else {
          // Usar el mensaje completo con toda la información
          const messageData = {
            text: fullMessage.text,
            room_id: fullMessage.room_id,
            from_room_id: fullMessage.from_room_id,
            room_name: fullMessage.room_name,
            from_room_name: fullMessage.from_room_name,
            created_at: fullMessage.created_at
          };

          // Confirmar al remitente que el mensaje se envió correctamente
          socket.emit('message', messageData);
          
          // Emitir a la habitación destino
          io.to(`room-${room_id}`).emit('message', messageData);
          
          // Emitir a todas las habitaciones para que vean los mensajes entre sí
          io.emit('room-message', messageData);
          
          console.log(`Mensaje de "${fullMessage.from_room_name || fullMessage.from_room_id}" a "${fullMessage.room_name || fullMessage.room_id}": "${fullMessage.text}"`);
        }
      });
    });
  });

  // Escuchar mensajes a todas las habitaciones
  socket.on('send-message-to-all', (data) => {
    const { text, from_room_id } = data;
    
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return socket.emit('error', { message: 'El texto del mensaje es requerido' });
    }
    
    if (!from_room_id || isNaN(parseInt(from_room_id))) {
      return socket.emit('error', { message: 'El ID de habitación origen es requerido' });
    }

    // Obtener todas las habitaciones
    messageModel.getAllRooms((err, rooms) => {
      if (err || !rooms || rooms.length === 0) {
        return socket.emit('error', { message: 'Error al obtener las habitaciones' });
      }

      const fromRoomId = parseInt(from_room_id);
      const fromRoom = rooms.find(r => r.id === fromRoomId);
      const allMessages = [];
      let completed = 0;
      let hasError = false;

      // Crear mensaje para cada habitación
      rooms.forEach((room) => {
        messageModel.createMessage(text.trim(), room.id, fromRoomId, (err, message) => {
          if (err) {
            completed++;
            if (!hasError) {
              hasError = true;
              socket.emit('error', { message: 'Error al guardar algunos mensajes' });
            }
            // Si todos los mensajes fallaron, no confirmar
            if (completed === rooms.length && allMessages.length === 0) {
              return;
            }
            // Si todos los mensajes se procesaron pero algunos fallaron
            if (completed === rooms.length && allMessages.length > 0) {
              allMessages.forEach(msgData => {
                io.emit('room-message', msgData);
              });
            }
            return;
          }

          // Obtener información completa del mensaje
          messageModel.getActiveMessage(room.id, (err, fullMessage) => {
            if (!err && fullMessage) {
              const messageData = {
                text: fullMessage.text,
                room_id: fullMessage.room_id,
                from_room_id: fullMessage.from_room_id,
                room_name: fullMessage.room_name,
                from_room_name: fullMessage.from_room_name,
                created_at: fullMessage.created_at
              };

              allMessages.push(messageData);

              // Emitir a la habitación destino específica
              io.to(`room-${room.id}`).emit('message', messageData);
              
              completed++;
              
              // Cuando todos los mensajes estén creados, emitir a todas las habitaciones
              if (completed === rooms.length) {
                // Solo confirmar si al menos un mensaje se envió correctamente
                if (allMessages.length > 0) {
                  // Emitir todos los mensajes a todas las habitaciones para que vean los mensajes entre sí
                  allMessages.forEach(msgData => {
                    io.emit('room-message', msgData);
                  });
                  
                  // Confirmar al remitente que el mensaje se envió a todas las habitaciones
                  socket.emit('message-sent-to-all', { text: text.trim() });
                  
                  console.log(`Mensaje de "${fromRoom ? fromRoom.name : fromRoomId}" a TODAS las habitaciones: "${text.trim()}"`);
                }
              }
            } else {
              completed++;
              // Si todos los mensajes se procesaron pero algunos fallaron
              if (completed === rooms.length && allMessages.length > 0) {
                allMessages.forEach(msgData => {
                  io.emit('room-message', msgData);
                });
                // Confirmar solo si hubo al menos un mensaje exitoso
                socket.emit('message-sent-to-all', { text: text.trim() });
              }
            }
          });
        });
      });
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

