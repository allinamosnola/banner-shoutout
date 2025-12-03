// Conectar a Socket.io
const socket = io();

const statusIndicator = document.getElementById('status');
const statusDot = statusIndicator.querySelector('.status-dot');
const statusText = statusIndicator.querySelector('.status-text');
const buttonsContainer = document.getElementById('buttonsContainer');
const customMessageInput = document.getElementById('customMessageInput');
const sendCustomBtn = document.getElementById('sendCustomBtn');
const fromRoomSelect = document.getElementById('fromRoomSelect');
const toRoomSelect = document.getElementById('toRoomSelect');

let currentFromRoomId = null;
let rooms = [];
let pendingMessageConfirmation = false;
let redirectTimeout = null;
let safetyTimeout = null;

// Clave para localStorage (misma que en receiver.js)
const LAST_SELECTED_ROOM_KEY = 'lastSelectedRoom';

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

// Cargar habitaciones
function loadRooms() {
  fetch('/api/messages/rooms')
    .then(response => response.json())
    .then(data => {
      rooms = data;
      populateRoomSelects();
    })
    .catch(err => {
      console.error('Error al cargar habitaciones:', err);
      showNotification('Error al cargar habitaciones');
    });
}

// Cargar mensajes predefinidos
function loadPredefinedMessages() {
  fetch('/api/messages/predefined-messages')
    .then(response => response.json())
    .then(data => {
      renderPredefinedMessages(data);
    })
    .catch(err => {
      console.error('Error al cargar mensajes predefinidos:', err);
    });
}

// Renderizar mensajes predefinidos
function renderPredefinedMessages(messages) {
  // Ordenar por display_order
  const sortedMessages = messages.sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
  
  // Limpiar contenedor
  buttonsContainer.innerHTML = '';
  
  // Crear botones para cada mensaje predefinido
  sortedMessages.forEach(message => {
    const button = document.createElement('button');
    button.className = 'message-btn';
    button.setAttribute('data-message', message.text);
    button.textContent = message.text;
    
    // Agregar event listener
    button.addEventListener('click', () => {
      sendMessage(message.text);
      
      // Feedback visual
      button.classList.add('clicked');
      setTimeout(() => {
        button.classList.remove('clicked');
      }, 200);
    });
    
    buttonsContainer.appendChild(button);
  });
}

function populateRoomSelects() {
  // Limpiar selects
  fromRoomSelect.innerHTML = '<option value="">Selecciona una habitación</option>';
  toRoomSelect.innerHTML = '<option value="">Selecciona una habitación</option>';
  
  // Agregar opción "Todas las habitaciones" al selector de destino
  const allOption = document.createElement('option');
  allOption.value = 'all';
  allOption.textContent = '📢 Todas las habitaciones';
  allOption.style.fontWeight = 'bold';
  toRoomSelect.appendChild(allOption);
  
  // Poblar ambos selects con las habitaciones
  rooms.forEach(room => {
    const option1 = document.createElement('option');
    option1.value = room.id;
    option1.textContent = room.name;
    fromRoomSelect.appendChild(option1);
    
    const option2 = document.createElement('option');
    option2.value = room.id;
    option2.textContent = room.name;
    toRoomSelect.appendChild(option2);
  });
  
  // Seleccionar habitación desde localStorage o primera por defecto
  if (rooms.length > 0) {
    const lastSelectedRoom = localStorage.getItem(LAST_SELECTED_ROOM_KEY);
    let selectedRoomId = null;
    
    // Si hay una habitación guardada y existe en la lista, usarla
    if (lastSelectedRoom && lastSelectedRoom !== 'all') {
      const roomExists = rooms.some(room => room.id.toString() === lastSelectedRoom);
      if (roomExists) {
        selectedRoomId = lastSelectedRoom;
      }
    }
    
    // Si no hay habitación guardada o no existe, usar la primera
    if (!selectedRoomId) {
      selectedRoomId = rooms[0].id;
    }
    
    fromRoomSelect.value = selectedRoomId;
    currentFromRoomId = parseInt(selectedRoomId);
    socket.emit('join-room', { roomId: currentFromRoomId });
    
    // Seleccionar "Todas las habitaciones" por defecto en el selector de destino
    toRoomSelect.value = 'all';
  }
}

// Event listeners para cambios de habitación
fromRoomSelect.addEventListener('change', (e) => {
  const roomId = parseInt(e.target.value);
  if (roomId && !isNaN(roomId)) {
    currentFromRoomId = roomId;
    // Guardar en localStorage
    localStorage.setItem(LAST_SELECTED_ROOM_KEY, roomId.toString());
    socket.emit('join-room', { roomId: roomId });
    showNotification(`Conectado a ${fromRoomSelect.options[fromRoomSelect.selectedIndex].text}`);
  }
});

// Eventos de Socket.io
socket.on('connect', () => {
  console.log('Conectado al servidor');
  updateConnectionStatus(true);
  loadRooms();
  loadPredefinedMessages();
});

socket.on('disconnect', () => {
  console.log('Desconectado del servidor');
  updateConnectionStatus(false);
});

socket.on('error', (data) => {
  console.error('Error:', data.message);
  // Si hay un mensaje pendiente, cancelar la redirección
  if (pendingMessageConfirmation) {
    pendingMessageConfirmation = false;
    if (redirectTimeout) {
      clearTimeout(redirectTimeout);
      redirectTimeout = null;
    }
    if (safetyTimeout) {
      clearTimeout(safetyTimeout);
      safetyTimeout = null;
    }
  }
  alert('Error: ' + data.message);
});

socket.on('message', (data) => {
  console.log('Mensaje recibido:', data.text);
  // Opcional: mostrar confirmación visual
  showNotification(`Mensaje enviado: "${data.text}"`);
  
  // Si hay un mensaje pendiente de confirmación, redirigir después de 2 segundos
  if (pendingMessageConfirmation) {
    pendingMessageConfirmation = false;
    // Limpiar timeout de seguridad
    if (safetyTimeout) {
      clearTimeout(safetyTimeout);
      safetyTimeout = null;
    }
    redirectTimeout = setTimeout(() => {
      window.location.href = '/display';
    }, 2000);
  }
});

socket.on('message-sent-to-all', (data) => {
  console.log('Mensaje enviado a todas las habitaciones:', data.text);
  showNotification(`✅ Mensaje enviado a TODAS las habitaciones: "${data.text}"`);
  
  // Si hay un mensaje pendiente de confirmación, redirigir después de 2 segundos
  if (pendingMessageConfirmation) {
    pendingMessageConfirmation = false;
    // Limpiar timeout de seguridad
    if (safetyTimeout) {
      clearTimeout(safetyTimeout);
      safetyTimeout = null;
    }
    redirectTimeout = setTimeout(() => {
      window.location.href = '/display';
    }, 2000);
  }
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

  const toRoomValue = toRoomSelect.value;
  if (!toRoomValue) {
    alert('Por favor selecciona una habitación destino');
    return;
  }

  if (!currentFromRoomId) {
    alert('Por favor selecciona tu habitación');
    return;
  }

  // Cancelar cualquier redirección pendiente
  if (redirectTimeout) {
    clearTimeout(redirectTimeout);
    redirectTimeout = null;
  }
  
  // Limpiar timeout de seguridad anterior si existe
  if (safetyTimeout) {
    clearTimeout(safetyTimeout);
    safetyTimeout = null;
  }
  
  // Marcar que hay un mensaje pendiente de confirmación
  pendingMessageConfirmation = true;
  
  // Timeout de seguridad: si no hay confirmación en 10 segundos, cancelar
  safetyTimeout = setTimeout(() => {
    if (pendingMessageConfirmation) {
      pendingMessageConfirmation = false;
      console.warn('Timeout: No se recibió confirmación del mensaje');
      showNotification('No se recibió confirmación del mensaje. Por favor intenta de nuevo.');
    }
  }, 10000);

  // Verificar si se envía a todas las habitaciones
  if (toRoomValue === 'all') {
    socket.emit('send-message-to-all', { 
      text: text.trim(),
      from_room_id: currentFromRoomId
    });
  } else {
    const toRoomId = parseInt(toRoomValue);
    if (isNaN(toRoomId)) {
      alert('Por favor selecciona una habitación destino válida');
      pendingMessageConfirmation = false;
      if (safetyTimeout) {
        clearTimeout(safetyTimeout);
        safetyTimeout = null;
      }
      return;
    }
    
    socket.emit('send-message', { 
      text: text.trim(),
      room_id: toRoomId,
      from_room_id: currentFromRoomId
    });
  }
}

// Los event listeners de los botones predefinidos se agregan en renderPredefinedMessages()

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

// Registrar Service Worker para PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('Service Worker registrado exitosamente:', registration.scope);
        
        // Manejar actualizaciones del service worker
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // Nueva versión disponible
              console.log('Nueva versión del Service Worker disponible');
            }
          });
        });
      })
      .catch((error) => {
        console.error('Error al registrar Service Worker:', error);
      });
  });
  
  // Manejar evento de instalación PWA
  let deferredPrompt;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    console.log('PWA lista para instalar');
    // Opcional: mostrar botón de instalación
  });
  
  // Detectar si la app está instalada
  window.addEventListener('appinstalled', () => {
    console.log('PWA instalada exitosamente');
    deferredPrompt = null;
  });
}

