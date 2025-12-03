// Panel de Administración
let sessionToken = null;

const loginScreen = document.getElementById('loginScreen');
const adminPanel = document.getElementById('adminPanel');
const loginForm = document.getElementById('loginForm');
const passwordInput = document.getElementById('passwordInput');
const loginError = document.getElementById('loginError');
const logoutBtn = document.getElementById('logoutBtn');

const roomsList = document.getElementById('roomsList');
const messagesList = document.getElementById('messagesList');
const addRoomBtn = document.getElementById('addRoomBtn');
const addMessageBtn = document.getElementById('addMessageBtn');
const changePasswordBtn = document.getElementById('changePasswordBtn');
const newPasswordInput = document.getElementById('newPasswordInput');

// Verificar si hay sesión guardada
window.addEventListener('DOMContentLoaded', () => {
  const savedToken = localStorage.getItem('adminSessionToken');
  if (savedToken) {
    sessionToken = savedToken;
    checkSession();
  }
});

// Login
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const password = passwordInput.value;
  
  try {
    const response = await fetch('/api/admin/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ password })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      showError(loginError, data.error || 'Error al iniciar sesión');
      return;
    }
    
    sessionToken = data.sessionToken;
    localStorage.setItem('adminSessionToken', sessionToken);
    showAdminPanel();
    loadData();
  } catch (error) {
    showError(loginError, 'Error de conexión. Por favor intenta de nuevo.');
  }
});

// Logout
logoutBtn.addEventListener('click', async () => {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': sessionToken
      },
      body: JSON.stringify({ sessionToken })
    });
  } catch (error) {
    console.error('Error al cerrar sesión:', error);
  }
  
  sessionToken = null;
  localStorage.removeItem('adminSessionToken');
  showLoginScreen();
});

// Verificar sesión
async function checkSession() {
  try {
    const response = await fetch('/api/admin/rooms', {
      headers: {
        'X-Session-Token': sessionToken
      }
    });
    
    if (response.ok) {
      showAdminPanel();
      loadData();
    } else {
      sessionToken = null;
      localStorage.removeItem('adminSessionToken');
      showLoginScreen();
    }
  } catch (error) {
    sessionToken = null;
    localStorage.removeItem('adminSessionToken');
    showLoginScreen();
  }
}

function showLoginScreen() {
  loginScreen.style.display = 'flex';
  adminPanel.style.display = 'none';
  passwordInput.value = '';
}

function showAdminPanel() {
  loginScreen.style.display = 'none';
  adminPanel.style.display = 'block';
}

// Cargar datos
async function loadData() {
  await Promise.all([loadRooms(), loadPredefinedMessages()]);
}

// Habitaciones
async function loadRooms() {
  try {
    const response = await fetch('/api/admin/rooms', {
      headers: {
        'X-Session-Token': sessionToken
      }
    });
    
    if (!response.ok) {
      throw new Error('Error al cargar habitaciones');
    }
    
    const rooms = await response.json();
    renderRooms(rooms);
  } catch (error) {
    roomsList.innerHTML = '<div class="error-message">Error al cargar habitaciones</div>';
  }
}

function renderRooms(rooms) {
  if (rooms.length === 0) {
    roomsList.innerHTML = '<div class="loading">No hay habitaciones. Agrega una nueva.</div>';
    return;
  }
  
  roomsList.innerHTML = rooms.map(room => `
    <div class="item-card" data-room-id="${room.id}">
      <div class="item-content">
        <input 
          type="text" 
          class="item-input room-name-input" 
          value="${escapeHtml(room.name)}"
          data-room-id="${room.id}"
        >
      </div>
      <div class="item-actions">
        <button class="btn btn-success save-room-btn" data-room-id="${room.id}">Guardar</button>
        <button class="btn btn-danger delete-room-btn" data-room-id="${room.id}">Eliminar</button>
      </div>
    </div>
  `).join('');
  
  // Event listeners
  document.querySelectorAll('.save-room-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const roomId = parseInt(e.target.dataset.roomId);
      const input = document.querySelector(`.room-name-input[data-room-id="${roomId}"]`);
      saveRoom(roomId, input.value);
    });
  });
  
  document.querySelectorAll('.delete-room-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const roomId = parseInt(e.target.dataset.roomId);
      if (confirm('¿Estás seguro de eliminar esta habitación?')) {
        deleteRoom(roomId);
      }
    });
  });
}

addRoomBtn.addEventListener('click', () => {
  const name = prompt('Nombre de la nueva habitación:');
  if (name && name.trim()) {
    createRoom(name.trim());
  }
});

async function createRoom(name) {
  try {
    const response = await fetch('/api/admin/rooms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': sessionToken
      },
      body: JSON.stringify({ name })
    });
    
    if (!response.ok) {
      const data = await response.json();
      alert(data.error || 'Error al crear habitación');
      return;
    }
    
    loadRooms();
  } catch (error) {
    alert('Error al crear habitación');
  }
}

async function saveRoom(roomId, name) {
  if (!name || name.trim().length === 0) {
    alert('El nombre no puede estar vacío');
    return;
  }
  
  try {
    const response = await fetch(`/api/admin/rooms/${roomId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': sessionToken
      },
      body: JSON.stringify({ name: name.trim() })
    });
    
    if (!response.ok) {
      const data = await response.json();
      alert(data.error || 'Error al guardar habitación');
      return;
    }
    
    showSuccess('Habitación actualizada exitosamente');
    loadRooms();
  } catch (error) {
    alert('Error al guardar habitación');
  }
}

async function deleteRoom(roomId) {
  try {
    const response = await fetch(`/api/admin/rooms/${roomId}`, {
      method: 'DELETE',
      headers: {
        'X-Session-Token': sessionToken
      }
    });
    
    if (!response.ok) {
      const data = await response.json();
      alert(data.error || 'Error al eliminar habitación');
      return;
    }
    
    showSuccess('Habitación eliminada exitosamente');
    loadRooms();
  } catch (error) {
    alert('Error al eliminar habitación');
  }
}

// Mensajes Predefinidos
async function loadPredefinedMessages() {
  try {
    const response = await fetch('/api/admin/predefined-messages', {
      headers: {
        'X-Session-Token': sessionToken
      }
    });
    
    if (!response.ok) {
      throw new Error('Error al cargar mensajes predefinidos');
    }
    
    const messages = await response.json();
    renderPredefinedMessages(messages);
  } catch (error) {
    messagesList.innerHTML = '<div class="error-message">Error al cargar mensajes predefinidos</div>';
  }
}

function renderPredefinedMessages(messages) {
  if (messages.length === 0) {
    messagesList.innerHTML = '<div class="loading">No hay mensajes predefinidos. Agrega uno nuevo.</div>';
    return;
  }
  
  messagesList.innerHTML = messages.map(msg => `
    <div class="item-card" data-message-id="${msg.id}">
      <div class="item-content">
        <input 
          type="number" 
          class="item-order-input message-order-input" 
          value="${msg.display_order || 0}"
          data-message-id="${msg.id}"
          min="0"
        >
        <input 
          type="text" 
          class="item-input message-text-input" 
          value="${escapeHtml(msg.text)}"
          data-message-id="${msg.id}"
        >
      </div>
      <div class="item-actions">
        <button class="btn btn-success save-message-btn" data-message-id="${msg.id}">Guardar</button>
        <button class="btn btn-danger delete-message-btn" data-message-id="${msg.id}">Eliminar</button>
      </div>
    </div>
  `).join('');
  
  // Event listeners
  document.querySelectorAll('.save-message-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const messageId = parseInt(e.target.dataset.messageId);
      const textInput = document.querySelector(`.message-text-input[data-message-id="${messageId}"]`);
      const orderInput = document.querySelector(`.message-order-input[data-message-id="${messageId}"]`);
      savePredefinedMessage(messageId, textInput.value, parseInt(orderInput.value) || 0);
    });
  });
  
  document.querySelectorAll('.delete-message-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const messageId = parseInt(e.target.dataset.messageId);
      if (confirm('¿Estás seguro de eliminar este mensaje?')) {
        deletePredefinedMessage(messageId);
      }
    });
  });
}

addMessageBtn.addEventListener('click', () => {
  const text = prompt('Texto del nuevo mensaje:');
  if (text && text.trim()) {
    createPredefinedMessage(text.trim());
  }
});

async function createPredefinedMessage(text) {
  try {
    const response = await fetch('/api/admin/predefined-messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': sessionToken
      },
      body: JSON.stringify({ text, display_order: 0 })
    });
    
    if (!response.ok) {
      const data = await response.json();
      alert(data.error || 'Error al crear mensaje');
      return;
    }
    
    loadPredefinedMessages();
  } catch (error) {
    alert('Error al crear mensaje');
  }
}

async function savePredefinedMessage(messageId, text, displayOrder) {
  if (!text || text.trim().length === 0) {
    alert('El texto no puede estar vacío');
    return;
  }
  
  try {
    const response = await fetch(`/api/admin/predefined-messages/${messageId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': sessionToken
      },
      body: JSON.stringify({ text: text.trim(), display_order: displayOrder })
    });
    
    if (!response.ok) {
      const data = await response.json();
      alert(data.error || 'Error al guardar mensaje');
      return;
    }
    
    showSuccess('Mensaje actualizado exitosamente');
    loadPredefinedMessages();
  } catch (error) {
    alert('Error al guardar mensaje');
  }
}

async function deletePredefinedMessage(messageId) {
  try {
    const response = await fetch(`/api/admin/predefined-messages/${messageId}`, {
      method: 'DELETE',
      headers: {
        'X-Session-Token': sessionToken
      }
    });
    
    if (!response.ok) {
      const data = await response.json();
      alert(data.error || 'Error al eliminar mensaje');
      return;
    }
    
    showSuccess('Mensaje eliminado exitosamente');
    loadPredefinedMessages();
  } catch (error) {
    alert('Error al eliminar mensaje');
  }
}

// Cambiar contraseña
changePasswordBtn.addEventListener('click', async () => {
  const newPassword = newPasswordInput.value;
  
  if (!newPassword || newPassword.length < 4) {
    alert('La contraseña debe tener al menos 4 caracteres');
    return;
  }
  
  if (!confirm('¿Estás seguro de cambiar la contraseña?')) {
    return;
  }
  
  try {
    const response = await fetch('/api/admin/password', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': sessionToken
      },
      body: JSON.stringify({ password: newPassword })
    });
    
    if (!response.ok) {
      const data = await response.json();
      alert(data.error || 'Error al cambiar contraseña');
      return;
    }
    
    newPasswordInput.value = '';
    showSuccess('Contraseña actualizada exitosamente');
  } catch (error) {
    alert('Error al cambiar contraseña');
  }
});

// Utilidades
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showError(element, message) {
  element.textContent = message;
  element.style.display = 'block';
  setTimeout(() => {
    element.style.display = 'none';
  }, 5000);
}

function showSuccess(message) {
  const successDiv = document.createElement('div');
  successDiv.className = 'success-message';
  successDiv.textContent = message;
  adminPanel.querySelector('.admin-content').insertBefore(successDiv, adminPanel.querySelector('.admin-content').firstChild);
  setTimeout(() => {
    successDiv.remove();
  }, 3000);
}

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

