<template>
  <div class="administracion-container">
    <h1>Administración de Usuarios</h1>

    <div class="row mb-3">
      <div class="col-9">
        <input v-model="search" class="form-control" placeholder="Buscar usuarios por nombre, apellido, usuario, cedula..." @keyup.enter="doSearch" />
      </div>
      <div class="col-3 d-flex">
        <button class="btn btn-primary me-2" @click="doSearch">Buscar</button>
        <button class="btn btn-secondary" @click="clearSearch">Limpiar</button>
      </div>
    </div>

    <div v-if="error" class="alert alert-danger">{{ error }}</div>

    

    <table v-if="usuarios.length" class="table table-bordered table-hover">
      <thead>
        <tr>
          <th>ID</th>
          <th>Usuario</th>
          <th>Correo</th>
          <th>Nombres</th>
          <th>Apellidos</th>
          <th>Cedula</th>
          <th>Rol</th>
          <th>Nivel Aprobación</th>
          <th>Estado</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="u in usuarios" :key="u.id">
          <td>{{ u.id }}</td>
          <td>{{ u.username }}</td>
          <td>{{ u.correo || '-' }}</td>
          <td>{{ u.nombres }}</td>
          <td>{{ u.apellidos }}</td>
          <td>{{ u.cedula }}</td>
          <td>{{ u.rol }}</td>
          <td>{{ u.nivelAprobacion || '-' }}</td>
          <td>{{ u.activo ? 'Activo' : 'Inactivo' }}</td>
          <td>
            <button class="btn btn-sm btn-outline-primary me-1" @click="editUser(u)">Editar</button>
            <button v-if="u.activo" class="btn btn-sm btn-outline-danger" @click="deactivateUser(u.id)">Inactivo</button>
            <button v-else class="btn btn-sm btn-outline-success" @click="activateUser(u.id)">Activar</button>
          </td>
        </tr>
      </tbody>
    </table>

    <div v-else class="mb-3">No se encontraron usuarios.</div>

    <hr />
    <h2>{{ editing.id ? 'Editar usuario' : 'Crear nuevo usuario' }}</h2>

    <form @submit.prevent="saveUser">
      <div class="row">
        <div class="col-md-4">
          <label>Usuario</label>
          <input class="form-control" v-model="editing.username" required />
        </div>
        <div class="col-md-4">
          <label>Contraseña</label>
          <input class="form-control" v-model="editing.password" :required="!editing.id" type="password" />
        </div>
        <div class="col-md-4">
          <label>Rol</label>
          <select class="form-control" v-model="editing.rol" required>
            <option value="Solicitante">Solicitante</option>
            <option value="Aprobador">Aprobador</option>
            <option value="Administrador">Administrador</option>
          </select>
        </div>
      </div>

      <div class="row mt-2">
        <div class="col-md-4"><label>Correo</label><input class="form-control" v-model="editing.correo" type="email" :readonly="!editing.id" /></div>
        <div class="col-md-4"><label>Nombres</label><input class="form-control" v-model="editing.nombres" required /></div>
        <div class="col-md-4"><label>Apellidos</label><input class="form-control" v-model="editing.apellidos" required /></div>
      </div>
      <div class="row mt-2">
        <div class="col-md-4"><label>Cédula</label><input class="form-control" v-model="editing.cedula" required /></div>
      </div>

      <div class="row mt-2">
        <div class="col-md-4"><label>Teléfono</label><input class="form-control" v-model="editing.telefono" /></div>
        <div class="col-md-4">
          <label>Gerencia</label>
          <div class="position-relative">
            <input
              v-model="editing.gerencia"
              class="form-control"
              placeholder="Buscar gerencia..."
              autocomplete="off"
              :required="editing.rol !== 'Administrador'"
              @input="mostrarDropdownGerencia = true"
              @focus="mostrarDropdownGerencia = true"
              @blur="mostrarDropdownGerencia = false"
            />
            <div
              v-if="mostrarDropdownGerencia"
              class="dropdown-menu show w-100"
              style="max-height: 200px; overflow-y: auto; z-index: 1000"
            >
              <span v-if="loadingCompanies" class="dropdown-item text-muted">
                Cargando gerencias...
              </span>
              <span
                v-else-if="companiesError"
                class="dropdown-item text-danger"
              >
                {{ companiesError }}
              </span>
              <span
                v-else-if="(editing.gerencia || '').trim().length < 2"
                class="dropdown-item text-muted"
              >
                Ingresa al menos 2 caracteres para buscar.
              </span>
              <span
                v-else-if="companiesFiltradas.length === 0"
                class="dropdown-item text-muted"
              >
                No se encontraron gerencias.
              </span>
              <button
                v-for="company in companiesFiltradas"
                :key="company.company || company.name"
                type="button"
                class="dropdown-item"
                @mousedown.prevent="seleccionarGerencia(company)"
              >
                <strong>{{ company.name }}</strong>
                <br />
                <small>{{ company.company }}</small>
              </button>
            </div>
          </div>
        </div>
        <div class="col-md-4"><label>Departamento</label><input class="form-control" v-model="editing.departamento" /></div>
      </div>

      <div class="row mt-2" v-if="editing.rol === 'Aprobador'">
        <div class="col-md-4">
          <label>Nivel de aprobación</label>
          <select class="form-control" v-model="editing.nivelAprobacion" required>
            <option value="">Seleccione nivel</option>
            <option value="1">1 - Emergencia</option>
            <option value="2">2 - Urgente</option>
            <option value="3">3 - Normal</option>
          </select>
        </div>
      </div>

      <div class="mt-3">
        <button type="submit" class="btn btn-success">{{ editing.id ? 'Actualizar' : 'Crear' }}</button>
        <button type="button" class="btn btn-secondary ms-2" @click="resetForm">Limpiar</button>
      </div>
    </form>

    <!-- Modal de éxito -->
    <div class="modal fade" id="successModal" tabindex="-1" aria-labelledby="successModalLabel" aria-hidden="true">
      <div class="modal-dialog">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title" id="successModalLabel">Éxito</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            {{ successMessage }}
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-primary" data-bs-dismiss="modal">Aceptar</button>
          </div>
        </div>
      </div>
    </div>
    <section class="card card-body border-0 mb-4 w-100">
      <h2>Listado de personal por gerencia</h2>
      <div class="row g-3 align-items-end">
        <div class="col-md-5">
          <label for="report-gerencia" class="form-label">Gerencia</label>
          <select
            id="report-gerencia"
            v-model="reportGerencia"
            class="form-select"
            :disabled="loadingCompanies || companies.length === 0"
          >
            <option value="">Seleccione una gerencia</option>
            <option
              v-for="company in companies"
              :key="company.company || company.name"
              :value="company.name"
            >
              {{ company.name }} ({{ company.company }})
            </option>
          </select>
        </div>
        <div class="col-md-4">
          <label for="report-rol" class="form-label">Personal a mostrar</label>
          <select id="report-rol" v-model="reportRol" class="form-select">
            <option value="Solicitante">Solicitantes</option>
            <option value="Aprobador">Aprobadores</option>
            <option value="Ambos">Ambos</option>
          </select>
        </div>
        <div class="col-md-3">
          <button
            type="button"
            class="btn btn-primary w-100"
            :disabled="!reportGerencia || loadingReport"
            @click="buscarPersonalPorGerencia"
          >
            <span
              v-if="loadingReport"
              class="spinner-border spinner-border-sm me-2"
              aria-hidden="true"
            ></span>
            Consultar personal
          </button>
        </div>
      </div>

      <div v-if="reportError" class="alert alert-danger mt-3 mb-0">
        {{ reportError }}
      </div>

      <div v-if="reportLoaded" class="mt-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h3 class="h5 mb-0">
            {{ reportGerencia }} — {{ etiquetaRolReporte }}
            <span class="text-muted">({{ personalReporte.length }})</span>
          </h3>
          <div class="d-flex gap-2">
            <button
              type="button"
              class="btn btn-outline-danger"
              :disabled="personalReporte.length === 0"
              @click="exportarPersonalPdf"
            >
              Exportar PDF
            </button>
            <button
              type="button"
              class="btn btn-outline-success"
              :disabled="personalReporte.length === 0"
              @click="exportarPersonalExcel"
            >
              Exportar Excel
            </button>
          </div>
        </div>

        <div v-if="personalReporte.length" class="table-responsive">
          <table class="table table-bordered table-hover">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Nombres</th>
                <th>Apellidos</th>
                <th>Cédula</th>
                <th>Correo</th>
                <th>Teléfono</th>
                <th>Departamento</th>
                <th>Rol</th>
                <th>Nivel de aprobación</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="person in personalReporte" :key="person.id">
                <td>{{ person.username }}</td>
                <td>{{ person.nombres }}</td>
                <td>{{ person.apellidos }}</td>
                <td>{{ person.cedula }}</td>
                <td>{{ person.correo || '-' }}</td>
                <td>{{ person.telefono || '-' }}</td>
                <td>{{ person.departamento || '-' }}</td>
                <td>{{ person.rol }}</td>
                <td>{{ person.nivelAprobacion || '-' }}</td>
                <td>{{ person.activo ? 'Activo' : 'Inactivo' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="text-muted mb-0">
          No se encontró personal para la gerencia y el tipo seleccionados.
        </p>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, watch, computed, onMounted } from 'vue'
import { searchUsuarios, createUsuario, updateUsuario } from '@/services/usuarios'
import { getCompanies } from '@/services/getCompanies'
import { completarCorreo } from '@/utils/correo'
import { confirmAction, notifyError, showUsuarioSummary } from '@/utils/alertService'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const search = ref('')
const usuarios = ref([])
const error = ref('')
const editing = ref({})
const successMessage = ref('')
const showModal = ref(false)
const companies = ref([])
const loadingCompanies = ref(false)
const companiesError = ref('')
const mostrarDropdownGerencia = ref(false)
const reportGerencia = ref('')
const reportRol = ref('Solicitante')
const personalReporte = ref([])
const loadingReport = ref(false)
const reportLoaded = ref(false)
const reportError = ref('')

const etiquetaRolReporte = computed(() => {
  if (reportRol.value === 'Ambos') return 'Solicitantes y aprobadores'
  return reportRol.value === 'Aprobador' ? 'Aprobadores' : 'Solicitantes'
})

const companiesFiltradas = computed(() => {
  const termino = (editing.value.gerencia || '').trim().toLowerCase()
  if (termino.length < 2) return []

  return companies.value
    .filter(
      (company) =>
        (company.name || '').toLowerCase().includes(termino) ||
        (company.company || '').toLowerCase().includes(termino),
    )
    .slice(0, 50)
})

async function cargarCompanies() {
  loadingCompanies.value = true
  companiesError.value = ''
  try {
    companies.value = await getCompanies()
  } catch (err) {
    console.error('Error cargando gerencias:', err)
    companiesError.value = 'No se pudieron cargar las gerencias.'
  } finally {
    loadingCompanies.value = false
  }
}

function seleccionarGerencia(company) {
  editing.value.gerencia = company.name || ''
  mostrarDropdownGerencia.value = false
}

onMounted(cargarCompanies)

async function buscarPersonalPorGerencia() {
  if (!reportGerencia.value) return

  loadingReport.value = true
  reportError.value = ''
  reportLoaded.value = false
  personalReporte.value = []

  try {
    const response = await searchUsuarios(reportGerencia.value)
    if (response.statusCode !== 200) {
      throw new Error(response.statusText || 'Error consultando personal')
    }

    const rolesPermitidos =
      reportRol.value === 'Ambos'
        ? ['Solicitante', 'Aprobador']
        : [reportRol.value]
    const gerenciaBuscada = reportGerencia.value.trim().toLocaleLowerCase()

    personalReporte.value = (response.result || [])
      .filter(
        (person) =>
          (person.gerencia || '').trim().toLocaleLowerCase() ===
            gerenciaBuscada && rolesPermitidos.includes(person.rol),
      )
      .sort((a, b) =>
        `${a.apellidos || ''} ${a.nombres || ''}`.localeCompare(
          `${b.apellidos || ''} ${b.nombres || ''}`,
          'es',
        ),
      )
    reportLoaded.value = true
  } catch (err) {
    console.error('Error consultando personal por gerencia:', err)
    reportError.value = err.message || 'No se pudo consultar el personal.'
  } finally {
    loadingReport.value = false
  }
}

const columnasReporte = [
  ['Usuario', 'username'],
  ['Nombres', 'nombres'],
  ['Apellidos', 'apellidos'],
  ['Cédula', 'cedula'],
  ['Correo', 'correo'],
  ['Teléfono', 'telefono'],
  ['Gerencia', 'gerencia'],
  ['Departamento', 'departamento'],
  ['Rol', 'rol'],
  ['Nivel de aprobación', 'nivelAprobacion'],
  ['Estado', 'activo'],
]

const obtenerValorReporte = (person, key) =>
  key === 'activo' ? (person.activo ? 'Activo' : 'Inactivo') : person[key] || ''

const obtenerDatosReporte = () =>
  personalReporte.value.map((person) =>
    Object.fromEntries(
      columnasReporte.map(([label, key]) => [
        label,
        obtenerValorReporte(person, key),
      ]),
    ),
  )

function nombreArchivoReporte(extension) {
  const gerencia = reportGerencia.value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
  return `personal_${gerencia}_${reportRol.value.toLowerCase()}.${extension}`
}

function exportarPersonalExcel() {
  const worksheet = XLSX.utils.json_to_sheet(obtenerDatosReporte())
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Personal')
  XLSX.writeFile(workbook, nombreArchivoReporte('xlsx'))
}

function exportarPersonalPdf() {
  const document = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter' })
  document.setFontSize(14)
  document.text(`Personal - ${reportGerencia.value}`, 14, 15)
  document.setFontSize(10)
  document.text(etiquetaRolReporte.value, 14, 22)
  autoTable(document, {
    startY: 28,
    head: [columnasReporte.map(([label]) => label)],
    body: personalReporte.value.map((person) =>
      columnasReporte.map(([, key]) => obtenerValorReporte(person, key) || '-'),
    ),
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [39, 68, 105] },
  })
  document.save(nombreArchivoReporte('pdf'))
}

watch(editing, (newValue) => {
  if (newValue.rol !== 'Aprobador') {
    editing.value.nivelAprobacion = null
  }
}, { deep: true })

watch(() => editing.value.username, (username) => {
  if (!editing.value.id) {
    editing.value.correo = completarCorreo(username)
  }
})

async function doSearch() {
  try {
    error.value = ''
    const resp = await searchUsuarios(search.value)
    if (resp.statusCode !== 200) {
      error.value = resp.statusText || 'Error en búsqueda'
      usuarios.value = []
      return
    }
    usuarios.value = resp.result || []
  } catch (err) {
    console.error(err)
    error.value = 'Fallo la consulta al servidor'
    usuarios.value = []
  }
}

function clearSearch() {
  search.value = ''
  usuarios.value = []
  error.value = ''
}

function editUser(user) {
  editing.value = { ...user, password: '' }
  mostrarDropdownGerencia.value = false
}

async function deactivateUser(id) {
  try {
    error.value = ''
    const resp = await updateUsuario(id, { activo: false })
    if (resp.statusCode !== 200) throw new Error(resp.statusText)
    await doSearch()
    successMessage.value = 'Usuario puesto inactivo exitosamente.'
    // Trigger Bootstrap modal
    const modal = new bootstrap.Modal(document.getElementById('successModal'))
    modal.show()
  } catch (err) {
    console.error(err)
    error.value = err.message || 'Error desactivando usuario'
  }
}

async function activateUser(id) {
  try {
    error.value = ''
    const resp = await updateUsuario(id, { activo: true })
    if (resp.statusCode !== 200) throw new Error(resp.statusText)
    await doSearch()
    successMessage.value = 'Usuario activado exitosamente.'
    // Trigger Bootstrap modal
    const modal = new bootstrap.Modal(document.getElementById('successModal'))
    modal.show()
  } catch (err) {
    console.error(err)
    error.value = err.message || 'Error activando usuario'
  }
}

async function saveUser() {
  try {
    error.value = ''
    const payload = { ...editing.value }

    if (!payload.username || !payload.nombres || !payload.apellidos || !payload.cedula || !payload.rol) {
      error.value = 'Complete campos obligatorios'
      return
    }

    if (['Solicitante', 'Aprobador'].includes(payload.rol) && !(payload.gerencia || '').trim()) {
      error.value = 'La gerencia es obligatoria para solicitantes y aprobadores'
      return
    }

    if (payload.rol !== 'Aprobador') {
      delete payload.nivelAprobacion
    }

    const isEditing = Boolean(payload.id)
    if (isEditing) {
      if (!payload.password) delete payload.password
    } else {
      if (!payload.password) {
        error.value = 'La contraseña es obligatoria para nuevo usuario'
        return
      }
      payload.correo = completarCorreo(payload.correo || payload.username)
    }

    const confirmacion = await confirmAction({
      title: isEditing ? '¿Confirmar actualización del usuario?' : '¿Confirmar creación del usuario?',
      text: `Se ${isEditing ? 'actualizará' : 'creará'} el usuario ${payload.username}.`,
      confirmButtonText: 'Confirmar guardado',
      cancelButtonText: 'Revisar datos',
      customClass: { popup: 'swal2-borderless' },
    })
    if (!confirmacion.isConfirmed) return

    if (isEditing) {
      const resp = await updateUsuario(payload.id, payload)
      if (resp.statusCode !== 200) throw new Error(resp.statusText)
      await doSearch()
      await showUsuarioSummary({
        title: 'Usuario actualizado exitosamente',
        usuario: payload,
      })
    } else {
      const resp = await createUsuario(payload)
      if (resp.statusCode !== 201) throw new Error(resp.statusText)
      await doSearch()
      await showUsuarioSummary({
        title: 'Usuario creado exitosamente',
        usuario: payload,
      })
    }

    resetForm()
  } catch (err) {
    console.error(err)
    error.value = err.message || 'Error guardando usuario'
    await notifyError(error.value)
  }
}

function resetForm() {
  editing.value = {}
  mostrarDropdownGerencia.value = false
}
</script>

<style scoped>
.administracion-container { max-width: 1100px; margin: auto; }
</style>
