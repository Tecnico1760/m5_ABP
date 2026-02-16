const state = {
  reclamos: [],
  personales: [],
  seleccionadoEjecutivo: null,
  seleccionadoSupervisor: null
};

/**
 * INICIALIZACIÓN
 * Lo primero que se ejecuta al cargar la página.
 */
async function init() {
  await fetchPersonal();
  loadFromStorage();
  renderUI();
}

/**
 * Carga de Personal desde la API
 */
async function fetchPersonal() {
  const container = document.getElementById('listaEjecutivos');
  try {
    const res = await fetch('https://jsonplaceholder.typicode.com/users?_limit=6');
    if (!res.ok) throw new Error('Error en API');
    state.personales = await res.json();
  } catch (err) {
    console.warn('API falló, usando datos de respaldo');
    state.personales = [
      { id: 1, name: "Ana Martínez", email: "ana@seguros.cl" },
      { id: 2, name: "Roberto Silva", email: "roberto@seguros.cl" },
      { id: 3, name: "Lucía Méndez", email: "lucia@seguros.cl" }
    ];
  }
  renderPersonal();
}

/* EJECUTIVOS */

function renderPersonal() {
  const container = document.getElementById('listaEjecutivos');
  if (!container) return;
  
  container.innerHTML = state.personales.map(p => `
    <div class="ejecutivo-item ${isSelected(p) ? 'selected' : ''}" onclick="selectPerson(${p.id})">
      <h4>${p.name}</h4>
      <p>${p.email}</p>
      <small class="badge">${getRoleLabel(p)}</small>
    </div>
  `).join('');
}

function renderUI() {
  const container = document.getElementById('listaReclamos');
  const totalEl = document.getElementById('totalCount');
  const overdueEl = document.getElementById('overdueCount');

  if (!container || !totalEl || !overdueEl) return;

  totalEl.innerText = state.reclamos.length;
  
  // Contar vencidos
  let overdue = 0;
  const hoy = new Date();

  if (state.reclamos.length === 0) {
    container.innerHTML = '<p style="color: #888;">No hay reclamos registrados aún.</p>';
    overdueEl.innerText = 0;
    return;
  }

  container.innerHTML = state.reclamos.map(r => {
    const diasRestantes = calculateDays(r.deadline);
    if (diasRestantes <= 0 && r.status !== 'resuelto') overdue++;

    return `
      <div class="reclamo-card estado-${r.status}">
        <div class="reclamo-info">
          <span class="badge">#${r.id}</span>
          <h4>${r.description}</h4>
          <div class="reclamo-meta">
            <strong>Asignado:</strong> ${r.ejecutivo.name} <br>
            <strong>Supervisor:</strong> ${r.supervisor.name} <br>
            <strong>Fecha Límite:</strong> ${formatDate(r.deadline)} 
            ${diasRestantes <= 2 && r.status !== 'resuelto' ? `<span style="color:red"> (⏳ ${diasRestantes} días)</span>` : ''}
          </div>
        </div>
        <div class="actions">
          ${r.status === 'pendiente' ? `<button class="btn-sm bg-orange" onclick="changeStatus(${r.id}, 'procesando')">Procesar</button>` : ''}
          ${r.status !== 'resuelto' ? `<button class="btn-sm bg-green" onclick="changeStatus(${r.id}, 'resuelto')">Finalizar</button>` : ''}
          <button class="btn-sm bg-red" onclick="deleteClaim(${r.id})">Eliminar</button>
        </div>
      </div>
    `;
  }).join('');

  overdueEl.innerText = overdue;
}

/**
 * LÓGICA DE EVENTOS
 */

function selectPerson(id) {
  const person = state.personales.find(p => p.id === id);
  
  if (!state.seleccionadoEjecutivo) {
    state.seleccionadoEjecutivo = person;
    showToast(`Ejecutivo: ${person.name}`, 'var(--primary)');
  } else if (!state.seleccionadoSupervisor && state.seleccionadoEjecutivo.id !== id) {
    state.seleccionadoSupervisor = person;
    showToast(`Supervisor: ${person.name}`, 'var(--success)');
  } else {
    // Reiniciar selección
    state.seleccionadoEjecutivo = person;
    state.seleccionadoSupervisor = null;
    showToast(`Reiniciado. Ejecutivo: ${person.name}`, 'var(--primary)');
  }
  renderPersonal();
}

const formReclamo = document.getElementById('formReclamo');
if (formReclamo) {
  formReclamo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const descInput = document.getElementById('desc');
    
    if (!state.seleccionadoEjecutivo || !state.seleccionadoSupervisor) {
      return showToast('Debe seleccionar Ejecutivo y Supervisor en la lista', 'var(--danger)');
    }

    // Animación de carga (Simulada)
    const form = e.target;
    form.classList.add('is-loading');
    
    setTimeout(() => {
      const nuevoReclamo = {
        id: Date.now(),
        description: descInput.value,
        status: 'pendiente',
        ejecutivo: state.seleccionadoEjecutivo,
        supervisor: state.seleccionadoSupervisor,
        deadline: getFutureDate(5),
        created: new Date().toISOString()
      };

      state.reclamos.unshift(nuevoReclamo);
      saveAndRefresh();
      
      // Reset
      descInput.value = '';
      form.classList.remove('is-loading');
      showToast('Reclamo creado con éxito');
    }, 1000);
  });
}

function changeStatus(id, newStatus) {
  const claim = state.reclamos.find(r => r.id === id);
  if (claim) {
    claim.status = newStatus;
    saveAndRefresh();
  }
}

function deleteClaim(id) {
  if (!confirm('¿Seguro que desea eliminar este reclamo?')) return;
  state.reclamos = state.reclamos.filter(r => r.id !== id);
  saveAndRefresh();
  showToast('Reclamo eliminado', 'var(--danger)');
}

/**
 * UTILIDADES
 */

function saveAndRefresh() {
  localStorage.setItem('claims_db', JSON.stringify(state.reclamos));
  renderUI();
}

function loadFromStorage() {
  const saved = localStorage.getItem('claims_db');
  if (saved) state.reclamos = JSON.parse(saved);
}

function isSelected(person) {
  return (state.seleccionadoEjecutivo?.id === person.id) || 
         (state.seleccionadoSupervisor?.id === person.id);
}

function getRoleLabel(person) {
  if (state.seleccionadoEjecutivo?.id === person.id) return 'EJECUTIVO';
  if (state.seleccionadoSupervisor?.id === person.id) return 'SUPERVISOR';
  return 'Disponible';
}

function getFutureDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function formatDate(isoStr) {
  return new Date(isoStr).toLocaleDateString('es-CL');
}

function calculateDays(isoStr) {
  const diff = new Date(isoStr) - new Date();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function showToast(msg, color = 'var(--success)') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.innerText = msg;
  toast.style.backgroundColor = color;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// Iniciar todo
init();
