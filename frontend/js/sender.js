// Conectar a Socket.io
const socket = io();

const statusIndicator = document.getElementById('status');
const statusDot = statusIndicator.querySelector('.status-dot');
const statusText = statusIndicator.querySelector('.status-text');
const buttonsContainer = document.getElementById('buttonsContainer');
const customMessageInput = document.getElementById('customMessageInput');
const sendCustomBtn = document.getElementById('sendCustomBtn');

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

// Eventos de Socket.io
socket.on('connect', () => {
  console.log('Conectado al servidor');
  updateConnectionStatus(true);
});

socket.on('disconnect', () => {
  console.log('Desconectado del servidor');
  updateConnectionStatus(false);
});

socket.on('error', (data) => {
  console.error('Error:', data.message);
  alert('Error: ' + data.message);
});

socket.on('message', (data) => {
  console.log('Mensaje recibido:', data.text);
  // Opcional: mostrar confirmación visual
  showNotification(`Mensaje enviado: "${data.text}"`);
});

// Función para enviar mensaje
function sendMessage(text) {
  if (!text || text.trim().length === 0) {
    alert('Por favor ingresa un mensaje');
    return;
  }

  if (!socket.connected) {
    alert('No hay conexión con el servidor. Por favor espera...');
    return;
  }

  socket.emit('send-message', { text: text.trim() });
}

// Agregar event listeners a los botones predefinidos
document.querySelectorAll('.message-btn').forEach(button => {
  button.addEventListener('click', () => {
    const message = button.getAttribute('data-message');
    sendMessage(message);
    
    // Feedback visual
    button.classList.add('clicked');
    setTimeout(() => {
      button.classList.remove('clicked');
    }, 200);
  });
});

// Enviar mensaje personalizado
sendCustomBtn.addEventListener('click', () => {
  const message = customMessageInput.value;
  if (message.trim()) {
    sendMessage(message);
    customMessageInput.value = '';
  }
});

// Enviar con Enter en el input
customMessageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    sendCustomBtn.click();
  }
});

// Función para mostrar notificación temporal
function showNotification(message) {
  // Crear elemento de notificación si no existe
  let notification = document.getElementById('notification');
  if (!notification) {
    notification = document.createElement('div');
    notification.id = 'notification';
    notification.className = 'notification';
    document.body.appendChild(notification);
  }

  notification.textContent = message;
  notification.classList.add('show');

  setTimeout(() => {
    notification.classList.remove('show');
  }, 3000);
}

// Estado inicial
updateConnectionStatus(false);

