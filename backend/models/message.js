const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '../../data/messages.db');

// Asegurar que el directorio de datos existe
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

class MessageModel {
  constructor() {
    this.db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('Error al abrir la base de datos:', err.message);
      } else {
        console.log('Conectado a la base de datos SQLite');
        this.initTable();
      }
    });
  }

  initTable() {
    const sql = `
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_active INTEGER DEFAULT 1
      )
    `;
    
    this.db.run(sql, (err) => {
      if (err) {
        console.error('Error al crear la tabla:', err.message);
      } else {
        console.log('Tabla de mensajes inicializada');
        // Obtener el mensaje activo actual al iniciar
        this.getActiveMessage((msg) => {
          if (msg) {
            console.log(`Mensaje activo actual: "${msg.text}"`);
          }
        });
      }
    });
  }

  createMessage(text, callback) {
    // Desactivar todos los mensajes anteriores
    this.db.run('UPDATE messages SET is_active = 0', (err) => {
      if (err) {
        return callback(err);
      }
      
      // Crear nuevo mensaje activo
      const sql = 'INSERT INTO messages (text, is_active) VALUES (?, 1)';
      this.db.run(sql, [text], function(err) {
        if (err) {
          return callback(err);
        }
        callback(null, { id: this.lastID, text, is_active: 1 });
      });
    });
  }

  getActiveMessage(callback) {
    const sql = 'SELECT * FROM messages WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1';
    this.db.get(sql, [], (err, row) => {
      if (err) {
        return callback(err);
      }
      callback(null, row || null);
    });
  }

  getAllMessages(callback) {
    const sql = 'SELECT * FROM messages ORDER BY created_at DESC LIMIT 50';
    this.db.all(sql, [], (err, rows) => {
      if (err) {
        return callback(err);
      }
      callback(null, rows);
    });
  }

  close() {
    this.db.close((err) => {
      if (err) {
        console.error('Error al cerrar la base de datos:', err.message);
      } else {
        console.log('Conexión a la base de datos cerrada');
      }
    });
  }
}

module.exports = MessageModel;

