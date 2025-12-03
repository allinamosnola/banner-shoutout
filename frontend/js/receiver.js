// Conectar a Socket.io
const socket = io();

const statusIndicator = document.getElementById('status');
const statusDot = statusIndicator.querySelector('.status-dot');
const statusText = statusIndicator.querySelector('.status-text');
const messagesContainer = document.getElementById('messagesContainer');
const displayRoomSelect = document.getElementById('displayRoomSelect');

let rooms = [];
let activeMessages = [];
let currentFilterRoom = 'all';

// Clave para localStorage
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

// Limpiar mensajes de habitaciones huérfanas
function cleanupOrphanedMessages() {
  fetch('/api/messages/cleanup-orphaned', {
    method: 'POST'
  })
    .then(response => response.json())
    .then(data => {
      if (data.deletedCount > 0) {
        console.log(`Se eliminaron ${data.deletedCount} mensajes de habitaciones huérfanas`);
      }
    })
    .catch(err => {
      console.error('Error al limpiar mensajes huérfanos:', err);
    });
}

// Cargar habitaciones
function loadRooms() {
  // Primero limpiar mensajes huérfanos
  cleanupOrphanedMessages();
  
  fetch('/api/messages/rooms')
    .then(response => response.json())
    .then(data => {
      rooms = data;
      populateRoomSelector();
      // Unirse a todas las habitaciones para recibir todos los mensajes
      rooms.forEach(room => {
        socket.emit('join-room', { roomId: room.id });
      });
    })
    .catch(err => {
      console.error('Error al cargar habitaciones:', err);
    });
}

function populateRoomSelector() {
  displayRoomSelect.innerHTML = '<option value="all">Todas las habitaciones</option>';
  rooms.forEach(room => {
    const option = document.createElement('option');
    option.value = room.id;
    option.textContent = room.name;
    displayRoomSelect.appendChild(option);
  });
  
  // Restaurar última habitación seleccionada desde localStorage
  const lastSelectedRoom = localStorage.getItem(LAST_SELECTED_ROOM_KEY);
  if (lastSelectedRoom) {
    // Verificar que la habitación aún existe en la lista
    const roomExists = rooms.some(room => room.id.toString() === lastSelectedRoom) || lastSelectedRoom === 'all';
    if (roomExists) {
      displayRoomSelect.value = lastSelectedRoom;
      currentFilterRoom = lastSelectedRoom;
      displayMessages();
    }
  }
}

// Formatear fecha/hora a hora local del dispositivo
function formatLocalTime(dateString) {
  if (!dateString) return '';
  
  try {
    let date;
    
    // SQLite CURRENT_TIMESTAMP almacena en formato UTC pero lo devuelve como "YYYY-MM-DD HH:MM:SS"
    // Necesitamos interpretarlo como UTC y luego convertir a hora local
    if (typeof dateString === 'string') {
      // Formato SQLite: "YYYY-MM-DD HH:MM:SS" (SQLite almacena en UTC)
      if (dateString.match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)) {
        // Interpretar como UTC y convertir a hora local
        // Agregar 'Z' al final para indicar UTC
        date = new Date(dateString.replace(' ', 'T') + 'Z');
      } 
      // Formato ISO con 'Z' (UTC): "YYYY-MM-DDTHH:MM:SS.sssZ"
      else if (dateString.includes('T') && dateString.endsWith('Z')) {
        // Ya es UTC, JavaScript lo convertirá automáticamente a hora local
        date = new Date(dateString);
      }
      // Formato ISO sin 'Z': "YYYY-MM-DDTHH:MM:SS"
      else if (dateString.includes('T')) {
        // Si no tiene 'Z', podría ser hora local o UTC
        // Intentar parsear y luego usar toLocaleString para asegurar hora local
        date = new Date(dateString);
      }
      // Otro formato, intentar parsear normalmente
      else {
        date = new Date(dateString);
      }
    } else {
      date = new Date(dateString);
    }
    
    // Verificar si la fecha es válida
    if (isNaN(date.getTime())) {
      console.warn('Fecha inválida:', dateString);
      return dateString;
    }
    
    // Usar toLocaleTimeString para garantizar hora local correcta
    // O usar getHours/getMinutes/getSeconds que siempre devuelven hora local
    const localHours = date.getHours().toString().padStart(2, '0');
    const localMinutes = date.getMinutes().toString().padStart(2, '0');
    
    return `${localHours}:${localMinutes}`;
  } catch (error) {
    console.error('Error al formatear fecha:', error, dateString);
    return dateString;
  }
}

// Mostrar mensajes activos
function displayMessages() {
  messagesContainer.innerHTML = '';
  
  let messagesToShow = activeMessages;
  
  // Filtrar por habitación si está seleccionada
  if (currentFilterRoom !== 'all') {
    messagesToShow = activeMessages.filter(msg => 
      msg.room_id === parseInt(currentFilterRoom) || 
      msg.from_room_id === parseInt(currentFilterRoom)
    );
  } else {
    // Cuando se muestra "Todas las habitaciones", solo mostrar mensajes de habitaciones configuradas
    const configuredRoomIds = rooms.map(room => room.id);
    messagesToShow = activeMessages.filter(msg => 
      configuredRoomIds.includes(msg.room_id) && 
      configuredRoomIds.includes(msg.from_room_id)
    );
  }
  
  if (messagesToShow.length === 0) {
    const emptyMsg = document.createElement('div');
    emptyMsg.className = 'message-display empty';
    emptyMsg.innerHTML = '<p class="message-text">No hay mensajes activos</p>';
    messagesContainer.appendChild(emptyMsg);
    return;
  }
  
  // Agrupar mensajes por habitación destino
  const messagesByRoom = {};
  messagesToShow.forEach(msg => {
    const roomId = msg.room_id;
    if (!messagesByRoom[roomId]) {
      messagesByRoom[roomId] = [];
    }
    messagesByRoom[roomId].push(msg);
  });
  
  // Mostrar mensajes agrupados
  Object.keys(messagesByRoom).forEach(roomId => {
    const roomMessages = messagesByRoom[roomId];
    const latestMessage = roomMessages[0]; // El más reciente
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message-display';
    messageDiv.classList.add('has-message');
    messageDiv.classList.add('fade-in');
    
    const roomName = latestMessage.room_name || `Habitación ${roomId}`;
    const fromRoomName = latestMessage.from_room_name || `Habitación ${latestMessage.from_room_id}`;
    const localTime = formatLocalTime(latestMessage.created_at);
    
    messageDiv.innerHTML = `
      <div class="message-header">
        <span class="from-label">De ${fromRoomName}</span>
        <span class="room-label">Para ${roomName}</span>
        <span class="time-label">${localTime}</span>
      </div>
      <div class="message-content">
        <p class="message-text">${latestMessage.text}</p>
      </div>`;
    messagesContainer.appendChild(messageDiv);
  });
}

// Event listener para el selector de habitación
displayRoomSelect.addEventListener('change', (e) => {
  currentFilterRoom = e.target.value;
  // Guardar en localStorage
  localStorage.setItem(LAST_SELECTED_ROOM_KEY, currentFilterRoom);
  displayMessages();
});

// Eventos de Socket.io
socket.on('connect', () => {
  console.log('Conectado al servidor');
  updateConnectionStatus(true);
  loadRooms();
  
  // Solicitar todos los mensajes activos al conectarse
  fetch('/api/messages/active')
    .then(response => response.json())
    .then(data => {
      if (data && Array.isArray(data)) {
        activeMessages = data;
        displayMessages();
      }
    })
    .catch(err => {
      console.error('Error al obtener mensajes activos:', err);
    });
});

socket.on('disconnect', () => {
  console.log('Desconectado del servidor');
  updateConnectionStatus(false);
});

socket.on('message', (data) => {
  console.log('Nuevo mensaje recibido:', data);
  // Actualizar mensaje activo para esta habitación
  activeMessages = activeMessages.filter(msg => msg.room_id !== data.room_id);
  activeMessages.push(data);
  activeMessages.sort((a, b) => {
    const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
    const dateB = b.created_at ? new Date(b.created_at) : new Date(0);
    return dateB - dateA;
  });
  displayMessages();
});

socket.on('room-message', (data) => {
  console.log('Mensaje entre habitaciones:', data);
  // Actualizar mensaje activo para esta habitación
  activeMessages = activeMessages.filter(msg => msg.room_id !== data.room_id);
  activeMessages.push(data);
  activeMessages.sort((a, b) => {
    const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
    const dateB = b.created_at ? new Date(b.created_at) : new Date(0);
    return dateB - dateA;
  });
  displayMessages();
});

socket.on('all-active-messages', (data) => {
  console.log('Todos los mensajes activos:', data);
  if (data && Array.isArray(data)) {
    activeMessages = data;
    displayMessages();
  }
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
  
  // Volver a obtener todos los mensajes activos después de reconectar
  fetch('/api/messages/active')
    .then(response => response.json())
    .then(data => {
      if (data && Array.isArray(data)) {
        activeMessages = data;
        displayMessages();
      }
    })
    .catch(err => {
      console.error('Error al obtener mensajes activos:', err);
    });
});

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
  });
  
  // Detectar si la app está instalada
  window.addEventListener('appinstalled', () => {
    console.log('PWA instalada exitosamente');
    deferredPrompt = null;
  });
}

