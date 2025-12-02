const express = require('express');
const router = express.Router();

module.exports = (messageModel) => {
  // Obtener todas las habitaciones
  router.get('/rooms', (req, res) => {
    messageModel.getAllRooms((err, rooms) => {
      if (err) {
        return res.status(500).json({ error: 'Error al obtener las habitaciones' });
      }
      res.json(rooms || []);
    });
  });

  // Obtener mensajes predefinidos (público)
  router.get('/predefined-messages', (req, res) => {
    messageModel.getAllPredefinedMessages((err, messages) => {
      if (err) {
        return res.status(500).json({ error: 'Error al obtener los mensajes predefinidos' });
      }
      res.json(messages || []);
    });
  });

  // Obtener mensaje activo actual para una habitación
  router.get('/active/:roomId', (req, res) => {
    const roomId = parseInt(req.params.roomId);
    if (isNaN(roomId)) {
      return res.status(400).json({ error: 'ID de habitación inválido' });
    }
    
    messageModel.getActiveMessage(roomId, (err, message) => {
      if (err) {
        return res.status(500).json({ error: 'Error al obtener el mensaje activo' });
      }
      res.json(message || { text: '', is_active: 0 });
    });
  });

  // Obtener todos los mensajes activos (para ver mensajes entre habitaciones)
  router.get('/active', (req, res) => {
    messageModel.getAllActiveMessages((err, messages) => {
      if (err) {
        return res.status(500).json({ error: 'Error al obtener los mensajes activos' });
      }
      res.json(messages || []);
    });
  });

  // Obtener todos los mensajes (historial) de una habitación
  router.get('/history/:roomId', (req, res) => {
    const roomId = parseInt(req.params.roomId);
    if (isNaN(roomId)) {
      return res.status(400).json({ error: 'ID de habitación inválido' });
    }
    
    messageModel.getAllMessages(roomId, (err, messages) => {
      if (err) {
        return res.status(500).json({ error: 'Error al obtener el historial' });
      }
      res.json(messages || []);
    });
  });

  // Crear nuevo mensaje
  router.post('/', (req, res) => {
    const { text, room_id, from_room_id } = req.body;
    
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({ error: 'El texto del mensaje es requerido' });
    }
    
    if (!room_id || isNaN(parseInt(room_id))) {
      return res.status(400).json({ error: 'El ID de habitación destino es requerido' });
    }
    
    if (!from_room_id || isNaN(parseInt(from_room_id))) {
      return res.status(400).json({ error: 'El ID de habitación origen es requerido' });
    }

    messageModel.createMessage(text.trim(), parseInt(room_id), parseInt(from_room_id), (err, message) => {
      if (err) {
        return res.status(500).json({ error: 'Error al crear el mensaje' });
      }
      res.status(201).json(message);
    });
  });

  // Limpiar mensajes de habitaciones huérfanas (habitaciones que no están en la tabla rooms)
  router.post('/cleanup-orphaned', (req, res) => {
    messageModel.cleanupOrphanedMessages((err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Error al limpiar mensajes huérfanos' });
      }
      res.json({ message: 'Limpieza completada', deletedCount: result.deletedCount });
    });
  });

  return router;
};

