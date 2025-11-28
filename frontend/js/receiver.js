// Conectar a Socket.io
const socket = io();

const statusIndicator = document.getElementById('status');
const statusDot = statusIndicator.querySelector('.status-dot');
const statusText = statusIndicator.querySelector('.status-text');
const messageDisplay = document.getElementById('messageDisplay');
const messageText = document.getElementById('messageText');

// Actualizar estado de conexión
function updateConnectionStatus(connected) {
  if (connected) {
    statusDot.classList.add('connected');
    statusText.textContent = 'Conectado';
    statusIndicator.classList.add('connected');
  } else {
    statusDot.classList.remove('connected');
    statusText.textContent = 'Desconectado';
    statusIndicator.classList.remove('connected');
  }
}

// Mostrar mensaje en el display
function displayMessage(text) {
  if (!text || text.trim().length === 0) {
    messageText.textContent = 'Esperando mensaje...';
    messageDisplay.classList.remove('has-message');
    return;
  }

  messageText.textContent = text;
  messageDisplay.classList.add('has-message');
  
  // Animación de entrada
  messageDisplay.classList.add('fade-in');
  setTimeout(() => {
    messageDisplay.classList.remove('fade-in');
  }, 500);
}

// Eventos de Socket.io
socket.on('connect', () => {
  console.log('Conectado al servidor');
  updateConnectionStatus(true);
  
  // Solicitar mensaje activo actual al conectarse
  fetch('/api/messages/active')
    .then(response => response.json())
    .then(data => {
      if (data && data.text) {
        displayMessage(data.text);
      }
    })
    .catch(err => {
      console.error('Error al obtener mensaje activo:', err);
    });
});

socket.on('disconnect', () => {
  console.log('Desconectado del servidor');
  updateConnectionStatus(false);
});

socket.on('message', (data) => {
  console.log('Nuevo mensaje recibido:', data.text);
  displayMessage(data.text);
});

socket.on('error', (data) => {
  console.error('Error:', data.message);
});

// Estado inicial
updateConnectionStatus(false);

// Mantener la conexión activa y reintentar si se pierde
socket.io.on('reconnect', () => {
  console.log('Reconectado al servidor');
  updateConnectionStatus(true);
  
  // Volver a obtener mensaje activo después de reconectar
  fetch('/api/messages/active')
    .then(response => response.json())
    .then(data => {
      if (data && data.text) {
        displayMessage(data.text);
      }
    })
    .catch(err => {
      console.error('Error al obtener mensaje activo:', err);
    });
});

