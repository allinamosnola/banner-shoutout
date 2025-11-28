// Middleware de autenticación simple basado en sesión
const sessions = new Map();

// Generar token de sesión simple
function generateSessionToken() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// Middleware para verificar autenticación
function requireAuth(req, res, next) {
  const sessionToken = req.headers['x-session-token'] || req.body.sessionToken;
  
  if (!sessionToken || !sessions.has(sessionToken)) {
    return res.status(401).json({ error: 'No autorizado. Por favor inicia sesión.' });
  }
  
  req.sessionToken = sessionToken;
  next();
}

// Función para crear sesión
function createSession() {
  const token = generateSessionToken();
  sessions.set(token, {
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 horas
  });
  return token;
}

// Función para eliminar sesión
function destroySession(token) {
  sessions.delete(token);
}

// Limpiar sesiones expiradas periódicamente
setInterval(() => {
  const now = new Date();
  for (const [token, session] of sessions.entries()) {
    if (session.expiresAt < now) {
      sessions.delete(token);
    }
  }
}, 60 * 60 * 1000); // Cada hora

module.exports = {
  requireAuth,
  createSession,
  destroySession
};

