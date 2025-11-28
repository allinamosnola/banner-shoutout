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
    this.db.serialize(() => {
      // Crear tabla de habitaciones
      const roomsSql = `
        CREATE TABLE IF NOT EXISTS rooms (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `;
      
      this.db.run(roomsSql, (err) => {
        if (err) {
          console.error('Error al crear la tabla de habitaciones:', err.message);
        } else {
          console.log('Tabla de habitaciones inicializada');
          // Crear habitación por defecto si no existe
          this.createDefaultRooms();
        }
      });
      
      // Verificar si la tabla messages existe y tiene la estructura antigua
      this.db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='messages'", [], (err, row) => {
        if (err) {
          console.error('Error al verificar tabla de mensajes:', err.message);
          return;
        }
        
        if (row) {
          // La tabla existe, verificar si tiene las columnas nuevas
          this.db.all("PRAGMA table_info(messages)", [], (err, columns) => {
            if (err) {
              console.error('Error al obtener información de la tabla:', err.message);
              return;
            }
            
            const hasRoomId = columns.some(col => col.name === 'room_id');
            const hasFromRoomId = columns.some(col => col.name === 'from_room_id');
            
            if (!hasRoomId || !hasFromRoomId) {
              console.log('Migrando tabla de mensajes a la nueva estructura...');
              this.migrateMessagesTable();
            } else {
              console.log('Tabla de mensajes ya tiene la estructura correcta');
            }
          });
        } else {
          // Crear tabla de mensajes nueva
          const messagesSql = `
            CREATE TABLE messages (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              text TEXT NOT NULL,
              room_id INTEGER NOT NULL,
              from_room_id INTEGER NOT NULL,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              is_active INTEGER DEFAULT 1,
              FOREIGN KEY (room_id) REFERENCES rooms(id),
              FOREIGN KEY (from_room_id) REFERENCES rooms(id)
            )
          `;
          
          this.db.run(messagesSql, (err) => {
            if (err) {
              console.error('Error al crear la tabla de mensajes:', err.message);
            } else {
              console.log('Tabla de mensajes inicializada');
            }
          });
        }
      });
    });
  }

  migrateMessagesTable() {
    // Crear tabla temporal con la nueva estructura
    const tempTableSql = `
      CREATE TABLE messages_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        room_id INTEGER NOT NULL,
        from_room_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_active INTEGER DEFAULT 1,
        FOREIGN KEY (room_id) REFERENCES rooms(id),
        FOREIGN KEY (from_room_id) REFERENCES rooms(id)
      )
    `;
    
    this.db.run(tempTableSql, (err) => {
      if (err) {
        console.error('Error al crear tabla temporal:', err.message);
        return;
      }
      
      // Obtener primera habitación por defecto
      this.db.get('SELECT id FROM rooms ORDER BY id LIMIT 1', [], (err, defaultRoom) => {
        if (err || !defaultRoom) {
          console.error('Error: No hay habitaciones disponibles para migración');
          return;
        }
        
        const defaultRoomId = defaultRoom.id;
        
        // Copiar datos existentes asignándolos a la primera habitación
        const copySql = `
          INSERT INTO messages_new (id, text, room_id, from_room_id, created_at, is_active)
          SELECT id, text, ?, ?, created_at, is_active FROM messages
        `;
        
        this.db.run(copySql, [defaultRoomId, defaultRoomId], (err) => {
          if (err) {
            console.error('Error al copiar datos:', err.message);
            return;
          }
          
          // Eliminar tabla antigua
          this.db.run('DROP TABLE messages', (err) => {
            if (err) {
              console.error('Error al eliminar tabla antigua:', err.message);
              return;
            }
            
            // Renombrar tabla nueva
            this.db.run('ALTER TABLE messages_new RENAME TO messages', (err) => {
              if (err) {
                console.error('Error al renombrar tabla:', err.message);
              } else {
                console.log('Migración completada exitosamente');
              }
            });
          });
        });
      });
    });
  }

  createDefaultRooms() {
    const defaultRooms = ['Habitación 1', 'Habitación 2', 'Habitación 3'];
    defaultRooms.forEach(roomName => {
      this.db.run('INSERT OR IGNORE INTO rooms (name) VALUES (?)', [roomName], (err) => {
        if (err) {
          console.error(`Error al crear habitación ${roomName}:`, err.message);
        }
      });
    });
  }

  createMessage(text, roomId, fromRoomId, callback) {
    // Desactivar todos los mensajes anteriores para esta habitación destino
    this.db.run('UPDATE messages SET is_active = 0 WHERE room_id = ?', [roomId], (err) => {
      if (err) {
        return callback(err);
      }
      
      // Crear nuevo mensaje activo
      const sql = 'INSERT INTO messages (text, room_id, from_room_id, is_active) VALUES (?, ?, ?, 1)';
      this.db.run(sql, [text, roomId, fromRoomId], function(err) {
        if (err) {
          return callback(err);
        }
        callback(null, { id: this.lastID, text, room_id: roomId, from_room_id: fromRoomId, is_active: 1 });
      });
    });
  }

  getActiveMessage(roomId, callback) {
    const sql = `
      SELECT m.*, r1.name as room_name, r2.name as from_room_name 
      FROM messages m
      LEFT JOIN rooms r1 ON m.room_id = r1.id
      LEFT JOIN rooms r2 ON m.from_room_id = r2.id
      WHERE m.is_active = 1 AND m.room_id = ?
      ORDER BY m.created_at DESC LIMIT 1
    `;
    this.db.get(sql, [roomId], (err, row) => {
      if (err) {
        return callback(err);
      }
      callback(null, row || null);
    });
  }

  getAllActiveMessages(callback) {
    const sql = `
      SELECT m.*, r1.name as room_name, r2.name as from_room_name 
      FROM messages m
      LEFT JOIN rooms r1 ON m.room_id = r1.id
      LEFT JOIN rooms r2 ON m.from_room_id = r2.id
      WHERE m.is_active = 1
      ORDER BY m.created_at DESC
    `;
    this.db.all(sql, [], (err, rows) => {
      if (err) {
        return callback(err);
      }
      callback(null, rows || []);
    });
  }

  getAllMessages(roomId, callback) {
    const sql = `
      SELECT m.*, r1.name as room_name, r2.name as from_room_name 
      FROM messages m
      LEFT JOIN rooms r1 ON m.room_id = r1.id
      LEFT JOIN rooms r2 ON m.from_room_id = r2.id
      WHERE m.room_id = ?
      ORDER BY m.created_at DESC LIMIT 50
    `;
    this.db.all(sql, [roomId], (err, rows) => {
      if (err) {
        return callback(err);
      }
      callback(null, rows || []);
    });
  }

  getAllRooms(callback) {
    const sql = 'SELECT * FROM rooms ORDER BY name';
    this.db.all(sql, [], (err, rows) => {
      if (err) {
        return callback(err);
      }
      callback(null, rows || []);
    });
  }

  createRoom(name, callback) {
    const sql = 'INSERT INTO rooms (name) VALUES (?)';
    this.db.run(sql, [name], function(err) {
      if (err) {
        return callback(err);
      }
      callback(null, { id: this.lastID, name });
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

