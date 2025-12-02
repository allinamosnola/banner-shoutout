const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '../../data/messages.db');

// Asegurar que el directorio de datos existe
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  // Ajustar permisos del directorio
  try {
    fs.chmodSync(dataDir, 0o755);
  } catch (err) {
    console.warn('No se pudieron ajustar permisos del directorio:', err.message);
  }
}

// Función para ajustar permisos del archivo de base de datos
function ensureDbPermissions() {
  try {
    if (fs.existsSync(DB_PATH)) {
      // Intentar hacer el archivo escribible
      fs.chmodSync(DB_PATH, 0o666);
    } else {
      // Si el archivo no existe, asegurar que el directorio es escribible
      // SQLite lo creará automáticamente
      try {
        fs.accessSync(dataDir, fs.constants.W_OK);
      } catch (err) {
        console.error('El directorio de datos no es escribible:', dataDir);
        throw new Error('No se puede escribir en el directorio de datos');
      }
    }
  } catch (err) {
    console.warn('No se pudieron ajustar permisos del archivo de base de datos:', err.message);
  }
}


class MessageModel {
  constructor() {
    // Ajustar permisos antes de abrir la base de datos
    ensureDbPermissions();
    
    // Intentar abrir la base de datos con modo de lectura/escritura
    this.db = new sqlite3.Database(DB_PATH, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
      if (err) {
        console.error('Error al abrir la base de datos:', err.message);
        console.error('Ruta de la base de datos:', DB_PATH);
        console.error('Directorio existe:', fs.existsSync(dataDir));
        console.error('Directorio es escribible:', fs.existsSync(dataDir) ? 'verificando...' : 'no existe');
        
        // Intentar verificar permisos
        try {
          const stats = fs.statSync(dataDir);
          console.error('Permisos del directorio:', stats.mode.toString(8));
        } catch (statErr) {
          console.error('No se pueden leer estadísticas del directorio:', statErr.message);
        }
      } else {
        console.log('Conectado a la base de datos SQLite');
        // Ajustar permisos después de crear/abrir
        ensureDbPermissions();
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

      // Crear tabla de mensajes predefinidos
      const predefinedMessagesSql = `
        CREATE TABLE IF NOT EXISTS predefined_messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          text TEXT NOT NULL,
          display_order INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `;
      
      this.db.run(predefinedMessagesSql, (err) => {
        if (err) {
          console.error('Error al crear la tabla de mensajes predefinidos:', err.message);
        } else {
          console.log('Tabla de mensajes predefinidos inicializada');
          this.createDefaultPredefinedMessages();
        }
      });

      // Crear tabla de configuración de admin
      const adminConfigSql = `
        CREATE TABLE IF NOT EXISTS admin_config (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          password_hash TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `;
      
      this.db.run(adminConfigSql, (err) => {
        if (err) {
          console.error('Error al crear la tabla de configuración admin:', err.message);
        } else {
          console.log('Tabla de configuración admin inicializada');
          this.initAdminConfig();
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
    // Verificar si ya existen habitaciones
    this.db.get('SELECT COUNT(*) as count FROM rooms', [], (err, row) => {
      if (err) {
        console.error('Error al verificar habitaciones:', err.message);
        return;
      }
      
      // Solo crear habitaciones por defecto si no hay ninguna habitación existente
      if (row.count === 0) {
        const defaultRooms = ['Habitación 1', 'Habitación 2', 'Habitación 3'];
        defaultRooms.forEach(roomName => {
          this.db.run('INSERT INTO rooms (name) VALUES (?)', [roomName], (err) => {
            if (err) {
              console.error(`Error al crear habitación ${roomName}:`, err.message);
            }
          });
        });
      }
    });
  }

  createDefaultPredefinedMessages() {
    const defaultMessages = [
      'En junta',
      'Disponible',
      'En llamada',
      'Fuera de oficina',
      'Regreso en 5 min',
      'No molestar'
    ];
    
    // Verificar si ya existen mensajes predefinidos
    this.db.get('SELECT COUNT(*) as count FROM predefined_messages', [], (err, row) => {
      if (err) {
        console.error('Error al verificar mensajes predefinidos:', err.message);
        return;
      }
      
      if (row.count === 0) {
        // Insertar mensajes por defecto
        defaultMessages.forEach((text, index) => {
          this.db.run('INSERT INTO predefined_messages (text, display_order) VALUES (?, ?)', 
            [text, index], (err) => {
            if (err) {
              console.error(`Error al crear mensaje predefinido ${text}:`, err.message);
            }
          });
        });
      }
    });
  }

  initAdminConfig() {
    // Verificar si ya existe configuración de admin
    this.db.get('SELECT COUNT(*) as count FROM admin_config', [], (err, row) => {
      if (err) {
        console.error('Error al verificar configuración admin:', err.message);
        return;
      }
      
      if (row.count === 0) {
        // Crear contraseña por defecto: "admin" (hash simple, en producción usar bcrypt)
        const crypto = require('crypto');
        const defaultPassword = 'admin';
        const passwordHash = crypto.createHash('sha256').update(defaultPassword).digest('hex');
        
        this.db.run('INSERT INTO admin_config (password_hash) VALUES (?)', [passwordHash], (err) => {
          if (err) {
            console.error('Error al crear configuración admin:', err.message);
          } else {
            console.log('Configuración admin inicializada. Contraseña por defecto: admin');
          }
        });
      }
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

  updateRoom(roomId, name, callback) {
    const sql = 'UPDATE rooms SET name = ? WHERE id = ?';
    this.db.run(sql, [name, roomId], function(err) {
      if (err) {
        return callback(err);
      }
      callback(null, { id: roomId, name });
    });
  }

  deleteRoom(roomId, callback) {
    const sql = 'DELETE FROM rooms WHERE id = ?';
    this.db.run(sql, [roomId], function(err) {
      if (err) {
        return callback(err);
      }
      callback(null);
    });
  }

  // Limpiar mensajes de habitaciones que no existen en la tabla rooms
  cleanupOrphanedMessages(callback) {
    const sql = `
      DELETE FROM messages 
      WHERE room_id NOT IN (SELECT id FROM rooms) 
         OR from_room_id NOT IN (SELECT id FROM rooms)
    `;
    this.db.run(sql, [], function(err) {
      if (err) {
        return callback(err);
      }
      callback(null, { deletedCount: this.changes });
    });
  }

  getAllPredefinedMessages(callback) {
    const sql = 'SELECT * FROM predefined_messages ORDER BY display_order, id';
    this.db.all(sql, [], (err, rows) => {
      if (err) {
        return callback(err);
      }
      callback(null, rows || []);
    });
  }

  createPredefinedMessage(text, displayOrder, callback) {
    const sql = 'INSERT INTO predefined_messages (text, display_order) VALUES (?, ?)';
    this.db.run(sql, [text, displayOrder || 0], function(err) {
      if (err) {
        return callback(err);
      }
      callback(null, { id: this.lastID, text, display_order: displayOrder || 0 });
    });
  }

  updatePredefinedMessage(messageId, text, displayOrder, callback) {
    const sql = 'UPDATE predefined_messages SET text = ?, display_order = ? WHERE id = ?';
    this.db.run(sql, [text, displayOrder, messageId], function(err) {
      if (err) {
        return callback(err);
      }
      callback(null, { id: messageId, text, display_order: displayOrder });
    });
  }

  deletePredefinedMessage(messageId, callback) {
    const sql = 'DELETE FROM predefined_messages WHERE id = ?';
    this.db.run(sql, [messageId], function(err) {
      if (err) {
        return callback(err);
      }
      callback(null);
    });
  }

  verifyAdminPassword(password, callback) {
    const crypto = require('crypto');
    const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
    
    this.db.get('SELECT password_hash FROM admin_config ORDER BY id DESC LIMIT 1', [], (err, row) => {
      if (err) {
        return callback(err);
      }
      if (!row) {
        return callback(null, false);
      }
      callback(null, row.password_hash === passwordHash);
    });
  }

  updateAdminPassword(password, callback) {
    const crypto = require('crypto');
    const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
    
    this.db.run('UPDATE admin_config SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = (SELECT id FROM admin_config ORDER BY id DESC LIMIT 1)', 
      [passwordHash], function(err) {
      if (err) {
        return callback(err);
      }
      callback(null);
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

