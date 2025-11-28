const express = require('express');
const router = express.Router();
const { requireAuth, createSession, destroySession } = require('../middleware/auth');

module.exports = (messageModel) => {
  // Login
  router.post('/login', (req, res) => {
    const { password } = req.body;
    
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ error: 'La contraseña es requerida' });
    }

    messageModel.verifyAdminPassword(password, (err, isValid) => {
      if (err) {
        return res.status(500).json({ error: 'Error al verificar la contraseña' });
      }
      
      if (!isValid) {
        return res.status(401).json({ error: 'Contraseña incorrecta' });
      }
      
      const sessionToken = createSession();
      res.json({ sessionToken, message: 'Login exitoso' });
    });
  });

  // Logout
  router.post('/logout', requireAuth, (req, res) => {
    destroySession(req.sessionToken);
    res.json({ message: 'Logout exitoso' });
  });

  // Obtener todas las habitaciones (admin)
  router.get('/rooms', requireAuth, (req, res) => {
    messageModel.getAllRooms((err, rooms) => {
      if (err) {
        return res.status(500).json({ error: 'Error al obtener las habitaciones' });
      }
      res.json(rooms || []);
    });
  });

  // Actualizar habitación
  router.put('/rooms/:id', requireAuth, (req, res) => {
    const roomId = parseInt(req.params.id);
    const { name } = req.body;
    
    if (isNaN(roomId)) {
      return res.status(400).json({ error: 'ID de habitación inválido' });
    }
    
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ error: 'El nombre de la habitación es requerido' });
    }

    messageModel.updateRoom(roomId, name.trim(), (err, room) => {
      if (err) {
        if (err.message && err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'Ya existe una habitación con ese nombre' });
        }
        return res.status(500).json({ error: 'Error al actualizar la habitación' });
      }
      res.json(room);
    });
  });

  // Crear nueva habitación (admin)
  router.post('/rooms', requireAuth, (req, res) => {
    const { name } = req.body;
    
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ error: 'El nombre de la habitación es requerido' });
    }

    messageModel.createRoom(name.trim(), (err, room) => {
      if (err) {
        if (err.message && err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'Ya existe una habitación con ese nombre' });
        }
        return res.status(500).json({ error: 'Error al crear la habitación' });
      }
      res.status(201).json(room);
    });
  });

  // Eliminar habitación
  router.delete('/rooms/:id', requireAuth, (req, res) => {
    const roomId = parseInt(req.params.id);
    
    if (isNaN(roomId)) {
      return res.status(400).json({ error: 'ID de habitación inválido' });
    }

    messageModel.deleteRoom(roomId, (err) => {
      if (err) {
        return res.status(500).json({ error: 'Error al eliminar la habitación' });
      }
      res.json({ message: 'Habitación eliminada exitosamente' });
    });
  });

  // Obtener todos los mensajes predefinidos
  router.get('/predefined-messages', requireAuth, (req, res) => {
    messageModel.getAllPredefinedMessages((err, messages) => {
      if (err) {
        return res.status(500).json({ error: 'Error al obtener los mensajes predefinidos' });
      }
      res.json(messages || []);
    });
  });

  // Crear mensaje predefinido
  router.post('/predefined-messages', requireAuth, (req, res) => {
    const { text, display_order } = req.body;
    
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({ error: 'El texto del mensaje es requerido' });
    }

    messageModel.createPredefinedMessage(text.trim(), display_order || 0, (err, message) => {
      if (err) {
        return res.status(500).json({ error: 'Error al crear el mensaje predefinido' });
      }
      res.status(201).json(message);
    });
  });

  // Actualizar mensaje predefinido
  router.put('/predefined-messages/:id', requireAuth, (req, res) => {
    const messageId = parseInt(req.params.id);
    const { text, display_order } = req.body;
    
    if (isNaN(messageId)) {
      return res.status(400).json({ error: 'ID de mensaje inválido' });
    }
    
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({ error: 'El texto del mensaje es requerido' });
    }

    messageModel.updatePredefinedMessage(messageId, text.trim(), display_order || 0, (err, message) => {
      if (err) {
        return res.status(500).json({ error: 'Error al actualizar el mensaje predefinido' });
      }
      res.json(message);
    });
  });

  // Eliminar mensaje predefinido
  router.delete('/predefined-messages/:id', requireAuth, (req, res) => {
    const messageId = parseInt(req.params.id);
    
    if (isNaN(messageId)) {
      return res.status(400).json({ error: 'ID de mensaje inválido' });
    }

    messageModel.deletePredefinedMessage(messageId, (err) => {
      if (err) {
        return res.status(500).json({ error: 'Error al eliminar el mensaje predefinido' });
      }
      res.json({ message: 'Mensaje predefinido eliminado exitosamente' });
    });
  });

  // Cambiar contraseña de admin
  router.put('/password', requireAuth, (req, res) => {
    const { password } = req.body;
    
    if (!password || typeof password !== 'string' || password.length < 4) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });
    }

    messageModel.updateAdminPassword(password, (err) => {
      if (err) {
        return res.status(500).json({ error: 'Error al actualizar la contraseña' });
      }
      res.json({ message: 'Contraseña actualizada exitosamente' });
    });
  });

  return router;
};

