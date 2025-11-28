const express = require('express');
const router = express.Router();

module.exports = (messageModel) => {
  // Obtener mensaje activo actual
  router.get('/active', (req, res) => {
    messageModel.getActiveMessage((err, message) => {
      if (err) {
        return res.status(500).json({ error: 'Error al obtener el mensaje activo' });
      }
      res.json(message || { text: '', is_active: 0 });
    });
  });

  // Obtener todos los mensajes (historial)
  router.get('/history', (req, res) => {
    messageModel.getAllMessages((err, messages) => {
      if (err) {
        return res.status(500).json({ error: 'Error al obtener el historial' });
      }
      res.json(messages || []);
    });
  });

  // Crear nuevo mensaje
  router.post('/', (req, res) => {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({ error: 'El texto del mensaje es requerido' });
    }

    messageModel.createMessage(text.trim(), (err, message) => {
      if (err) {
        return res.status(500).json({ error: 'Error al crear el mensaje' });
      }
      res.status(201).json(message);
    });
  });

  return router;
};

