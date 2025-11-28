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
    
    messageDiv.innerHTML = `
      <div class="message-header">
        <span class="room-label">${roomName}</span>
        <span class="from-label">de ${fromRoomName}</span>
      </div>
      <div class="message-content">
        <p class="message-text">${latestMessage.text}</p>
      </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    
    setTimeout(() => {
      messageDiv.classList.remove('fade-in');
    }, 500);
  });
}

// Event listener para el selector de habitación
displayRoomSelect.addEventListener('change', (e) => {
  currentFilterRoom = e.target.value;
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

