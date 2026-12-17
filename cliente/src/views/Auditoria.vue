<template>
  <section class="container-fluid px-0 auditoria-view">
    <header
      class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3"
    >
      <div>
        <h1 class="h3 mb-1">Auditoría del sistema</h1>
        <p class="text-muted small mb-0">
          Acciones realizadas por los usuarios y sus datos de conexión
        </p>
      </div>
      <button
        class="btn btn-outline-secondary d-inline-flex align-items-center gap-2"
        type="button"
        :disabled="cargando"
        @click="cargarAuditoria(1)"
      >
        <i
          class="bi bi-arrow-clockwise"
          :class="{ spin: cargando }"
          aria-hidden="true"
        ></i>
        <span>Actualizar</span>
      </button>
    </header>

    <div class="card mb-3 border-0 shadow-sm bg-light">
      <div class="card-body p-3">
        <div class="row g-2 align-items-center">
          <div class="col-12 col-md-4">
            <div class="input-group">
              <span class="input-group-text bg-white border-end-0">
                <i class="bi bi-search text-muted"></i>
              </span>
              <input
                v-model="busqueda"
                type="search"
                class="form-control border-start-0 ps-0"
                placeholder="Buscar usuario, acción, IP o ruta..."
                @keyup.enter="ejecutarFiltro"
              />
            </div>
          </div>

          <div class="col-12 col-sm-6 col-md-3">
            <select
              v-model="filtroAccion"
              class="form-select"
              @change="ejecutarFiltro"
            >
              <option value="">Todas las acciones</option>
              <option value="solicitudes">Solicitudes</option>
              <option value="usuarios">Usuarios y contraseñas</option>
              <option value="sesiones">Sesiones</option>
              <option value="otras">Otras acciones</option>
            </select>
          </div>

          <div class="col-6 col-sm-3 col-md-2">
            <input
              v-model="fechaDesde"
              type="date"
              class="form-control"
              title="Fecha desde"
              @change="ejecutarFiltro"
            />
          </div>

          <div class="col-6 col-sm-3 col-md-2">
            <input
              v-model="fechaHasta"
              type="date"
              class="form-control"
              title="Fecha hasta"
              @change="ejecutarFiltro"
            />
          </div>

          <div class="col-12 col-md-1 text-end">
            <button
              v-if="hayFiltrosActivos"
              class="btn btn-link text-danger text-decoration-none p-0 small"
              type="button"
              @click="limpiarFiltros"
            >
              <i class="bi bi-x-circle me-1"></i>Limpiar
            </button>
          </div>
        </div>
      </div>
    </div>

    <div
      v-if="error"
      class="alert alert-danger d-flex align-items-center"
      role="alert"
    >
      <i class="bi bi-exclamation-triangle-fill me-2"></i>
      <div>{{ error }}</div>
    </div>

    <div v-else-if="cargando" class="text-center py-5">
      <div class="spinner-border text-primary" role="status">
        <span class="visually-hidden">Cargando...</span>
      </div>
      <p class="text-muted mt-2 mb-0">Cargando auditoría...</p>
    </div>

    <div
      v-else-if="!eventos.length"
      class="text-center py-5 bg-light rounded border"
    >
      <i class="bi bi-inbox fs-1 text-muted d-block mb-2"></i>
      <p class="text-muted mb-0">
        No se encontraron acciones para los filtros seleccionados.
      </p>
    </div>

    <template v-else>
      <div class="table-responsive rounded border">
        <table
          class="table table-hover table-striped align-middle mb-0 w-100 table-layout-auto"
        >
          <thead class="table-light text-nowrap">
            <tr>
              <th scope="col">N.º</th>
              <th scope="col">Indicador</th>
              <th scope="col">Usuario</th>
              <th scope="col">Fecha</th>
              <th scope="col">Acción</th>
              <th scope="col">IP</th>
              <th scope="col">Conexión</th>
              <th scope="col">Desconexión</th>
              <th scope="col">Método / Ruta</th>
              <th scope="col">Equipo / Navegador</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="evento in eventos" :key="evento.id">
              <td class="fw-semibold text-secondary">{{ evento.id }}</td>
              <td><code class="text-dark">{{ evento.indicador || "-" }}</code></td>
              <td class="fw-medium">{{ evento.nombreUsuario || "-" }}</td>
              <td class="text-nowrap small">{{ mostrarFecha(evento.fecha) }}</td>
              <td>
                <span class="badge" :class="claseAccion(evento.accion)">
                  {{ evento.accion || "Actividad registrada" }}
                </span>
              </td>
              <td>
                <span class="font-monospace fs-7">
                  {{ evento.ipAddress || "-" }}
                </span>
              </td>
              <td class="text-nowrap small">
                {{ mostrarFecha(evento.fechaConexion) }}
              </td>
              <td class="text-nowrap small">
                {{ mostrarFecha(evento.fechaDesconexion) }}
              </td>
              <td
                class="small route-cell"
                :title="(evento.metodo || '') + ' ' + (evento.ruta || '')"
              >
                <span class="font-monospace">{{ evento.metodo || "" }}</span>
                <span class="ms-1">{{ evento.ruta || "-" }}</span>
              </td>
              <td
                class="user-agent text-truncate"
                :title="evento.userAgent || ''"
              >
                {{ evento.userAgent || "-" }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer
        class="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-3"
      >
        <div class="text-muted small">
          Mostrando {{ eventos.length }} de {{ total }} registros
        </div>

        <nav
          v-if="totalPaginas > 1"
          class="d-flex align-items-center gap-2"
          aria-label="Paginación"
        >
          <button
            class="btn btn-sm btn-outline-secondary"
            :disabled="pagina <= 1 || cargando"
            @click="cargarAuditoria(pagina - 1)"
          >
            <i class="bi bi-chevron-left me-1"></i>Anterior
          </button>
          <span class="small text-muted px-2">
            Página {{ pagina }} de {{ totalPaginas }}
          </span>
          <button
            class="btn btn-sm btn-outline-secondary"
            :disabled="pagina >= totalPaginas || cargando"
            @click="cargarAuditoria(pagina + 1)"
          >
            Siguiente<i class="bi bi-chevron-right ms-1"></i>
          </button>
        </nav>
      </footer>
    </template>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { consultarAuditoria } from "@/services/auth";
import { usarEstadoAutenticacion } from "@/stores/auth";

const auth = usarEstadoAutenticacion();
const eventos = ref([]);
const pagina = ref(1);
const total = ref(0);
const totalPaginas = ref(0);
const cargando = ref(false);
const error = ref("");
const busqueda = ref("");
const filtroAccion = ref("");
const fechaDesde = ref("");
const fechaHasta = ref("");

let debounceTimer = null;

const hayFiltrosActivos = computed(
  () =>
    Boolean(busqueda.value) ||
    Boolean(filtroAccion.value) ||
    Boolean(fechaDesde.value) ||
    Boolean(fechaHasta.value),
);

async function cargarAuditoria(paginaSolicitada = 1) {
  if (auth.user.value?.rol !== "Administrador") {
    error.value = "Acceso reservado para administradores.";
    eventos.value = [];
    return;
  }

  cargando.value = true;
  error.value = "";
  try {
    const respuesta = await consultarAuditoria({
      pagina: paginaSolicitada,
      q: busqueda.value.trim() || undefined,
      accion: filtroAccion.value || undefined,
      desde: fechaDesde.value || undefined,
      hasta: fechaHasta.value || undefined,
    });
    if (respuesta.statusCode !== 200) {
      throw new Error(respuesta.statusText || "No fue posible cargar auditoría.");
    }

    eventos.value = respuesta.result.eventos || [];
    pagina.value = respuesta.result.pagina;
    total.value = respuesta.result.total;
    totalPaginas.value = respuesta.result.totalPaginas;
  } catch (err) {
    error.value =
      err.response?.data?.statusText ||
      err.message ||
      "No fue posible cargar auditoría.";
    eventos.value = [];
  } finally {
    cargando.value = false;
  }
}

watch(busqueda, () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => cargarAuditoria(1), 400);
});

function ejecutarFiltro() {
  cargarAuditoria(1);
}

function limpiarFiltros() {
  busqueda.value = "";
  filtroAccion.value = "";
  fechaDesde.value = "";
  fechaHasta.value = "";
  cargarAuditoria(1);
}

function mostrarFecha(valor) {
  if (!valor) return "-";
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? "-" : fecha.toLocaleString("es-VE");
}

function claseAccion(accion) {
  if (String(accion || "").startsWith("Falló")) {
    return "bg-danger-subtle text-danger border border-danger-subtle";
  }
  if (["Inicio de sesión", "Creó solicitud", "Aprobó solicitud"].includes(accion)) {
    return "bg-success-subtle text-success border border-success-subtle";
  }
  return "bg-primary-subtle text-primary border border-primary-subtle";
}

onMounted(() => cargarAuditoria());
onBeforeUnmount(() => clearTimeout(debounceTimer));
</script>

<style scoped>
.auditoria-view {
  width: 100%;
}

.route-cell {
  min-width: 220px;
  max-width: 360px;
  overflow-wrap: anywhere;
}

.user-agent {
  max-width: 220px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

.fs-7 {
  font-size: 0.85rem;
}
</style>
