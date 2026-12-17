<template>
  <h4 class="text-primary mb-4">{{ titulo }}</h4>
  <div class="bg-white p-4 shadow-sm rounded">
    <form @submit.prevent="enviar">
      <fieldset class="border p-3 mb-4 rounded">
        <legend class="w-auto px-2 fs-5 text-primary">
          Detalles de la Solicitud
        </legend>
        <div class="row g-3">
          <div class="col-md-12">
            <label class="form-label">Descripción</label>
            <textarea
              v-model="form.descripcion"
              class="form-control form-control-sm"
              rows="2"
              required
            ></textarea>
          </div>
          <div></div>
          <div class="col-md-6">
            <label class="form-label">Origen</label>
            <div class="position-relative">
              <input
                v-model="searchOrigen"
                type="text"
                class="form-control form-control-sm"
                placeholder="Buscar ubicación..."
                required
                @input="mostrarDropdownOrigen = true"
              />
              <div
                v-if="
                  mostrarDropdownOrigen && ubicacionesFiltradasOrigen.length > 0
                "
                class="dropdown-menu show w-100"
                style="max-height: 200px; overflow-y: auto"
              >
                <button
                  v-for="(loc, index) in ubicacionesFiltradasOrigen"
                  :key="index"
                  type="button"
                  class="dropdown-item"
                  @click="seleccionarOrigen(loc)"
                >
                  <strong>{{ loc.LOCATION }}-</strong><br />
                  <small>{{ loc.DESCRIPTION }}</small>
                </button>
              </div>
            </div>
          </div>
          <div class="col-md-6">
            <label class="form-label">Descripción Origen</label>
            <input
              v-model="form.descripcionOrigen"
              class="form-control form-control-sm"
              rows="2"
              readonly
            ></input>
          </div>
          <div class="col-md-6">
            <label class="form-label">Destino</label>
            <div class="position-relative">
              <input
                v-model="searchDestino"
                type="text"
                class="form-control form-control-sm"
                placeholder="Buscar ubicación..."
                required
                @input="mostrarDropdownDestino = true"
              />
              <div
                v-if="
                  mostrarDropdownDestino &&
                  ubicacionesFiltradasDestino.length > 0
                "
                class="dropdown-menu show w-100"
                style="max-height: 200px; overflow-y: auto"
              >
                <button
                  v-for="(loc, index) in ubicacionesFiltradasDestino"
                  :key="index"
                  type="button"
                  class="dropdown-item"
                  @click="seleccionarDestino(loc)"
                >
                  <strong>{{ loc.LOCATION }}</strong
                  ><br />
                  <small>{{ loc.DESCRIPTION }}</small>
                </button>
              </div>
            </div>
          </div>
          <div class="col-md-6">
            <label class="form-label">Descripción Destino</label>
            <input
              v-model="form.descripcionDestino"
              class="form-control form-control-sm"
              rows="2"
              readonly
            ></input>
          </div>
          <div class="col-md-6">
            <label class="form-label">Fecha Requerida de Inicio</label>
            <div class="date-time-field-wrapper">
              <input
                v-model="form.fechaInicio"
                type="datetime-local"
                class="form-control form-control-sm"
                :class="{ 'is-invalid': fechaInicioError }"
                required
                @dblclick="seleccionarFechaHora"
              />
              <button
                type="button"
                class="btn btn-sm date-time-select-button"
                @click="seleccionarFechaHora"
              >
                Elegir fecha
              </button>
            </div>
            <div v-if="fechaInicioError" class="invalid-feedback d-block">
              {{ fechaInicioError }}
            </div>
          </div>
          <div class="col-md-6">
            <label class="form-label">Fecha Requerida de Finalización</label>
            <div class="date-time-field-wrapper">
              <input
                v-model="form.fechaFin"
                type="datetime-local"
                class="form-control form-control-sm"
                :class="{ 'is-invalid': fechaFinError }"
                required
                @dblclick="seleccionarFechaHora"
              />
              <button
                type="button"
                class="btn btn-sm date-time-select-button"
                @click="seleccionarFechaHora"
              >
                Elegir fecha
              </button>
            </div>
            <div v-if="fechaFinError" class="invalid-feedback d-block">
              {{ fechaFinError }}
            </div>
          </div>
          <div class="col-md-6">
            <label class="form-label">Organización</label>
            <div class="position-relative">
              <input
                v-model="searchOrganizacion"
                type="text"
                class="form-control form-control-sm"
                placeholder="Buscar empresa..."
                required
                @input="mostrarDropdownEmpresa = true"
              />
              <div
                v-if="mostrarDropdownEmpresa && companiesFiltradas.length > 0"
                class="dropdown-menu show w-100"
                style="max-height: 200px; overflow-y: auto"
              >
                <button
                  v-for="(company, index) in companiesFiltradas"
                  :key="index"
                  type="button"
                  class="dropdown-item"
                  @click="seleccionarEmpresa(company)"
                >
                  <strong>{{ company.name }}</strong
                  ><br />
                  <small>{{ company.company }}</small>
                </button>
              </div>
            </div>
          </div>
          <div class="col-md-6">
            <label class="form-label">Código Organización</label>
            <input
              v-model="form.codigoOrganizacion"
              type="text"
              class="form-control form-control-sm"
              readonly
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Centro de costo CC/OI</label>
            <CentroCostoAutocomplete
              v-model="form.organizacionCcOi"
              :required="true"
              :company-code="form.codigoOrganizacion"
              :company-name="form.organizacion"
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Tipo de Servicio</label>
            <!-- <input v-model="form.tipoServicio" class="form-control form-control-sm" rows="2" required></input> -->
            <select
              v-model="form.tipoServicio"
              class="form-control form-control-sm"
              required
            >
              <option value="">Seleccione un tipo de servicio</option>
              <option
                v-for="type in serviceTypes"
                :key="type.valdesc"
                :value="type.value"
              >
                {{ type.valdesc }}
                {{ type.value }}
              </option>
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label">Nombre de quien realiza el envío</label>
            <input
              v-model="form.personaEnvia"
              type="text"
              class="form-control form-control-sm"
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Cédula de quien realiza el envío</label>
            <input
              v-model="form.descripcionPersonaEnvia"
              type="text"
              class="form-control form-control-sm"
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Nombre de quien recibe</label>
            <input
              v-model="form.personaRecibe"
              type="text"
              class="form-control form-control-sm"
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Cédula de quien recibe</label>
            <input
              v-model="form.descripcionPersonaRecibe"
              type="text"
              class="form-control form-control-sm"
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Aprobador</label>
            <select
              v-model="form.aprobador"
              @change="actualizarAprobador"
              class="form-select form-select-sm"
              :disabled="!nivelAprobacionInfo.codigo || loadingAprobadores"
              required
            >
              <option value="" disabled hidden>Seleccione un aprobador</option>
              <option
                v-for="approver in aprobadoresDisponibles"
                :key="approver.pagepin"
                :value="approver.name"
              >
                {{ approver.name }} - {{ approver.laborcode }}
              </option>
            </select>
            <div class="form-text text-muted" v-if="loadingAprobadores">
              Cargando aprobadores...
            </div>
            <div
              class="form-text text-danger"
              v-else-if="
                nivelAprobacionInfo.codigo &&
                aprobadoresDisponibles.length === 0
              "
            >
              No hay aprobadores disponibles para el nivel
              {{ nivelAprobacionInfo.codigo }}.
            </div>
          </div>
          <div class="col-md-6">
            <label class="form-label">Correo</label>
            <input
              v-model="form.correo"
              type="text"
              maxlength="50"
              class="form-control form-control-sm bg-light"
              readonly
              required
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Teléfono</label>
            <input
              v-model="form.telefono"
              type="text"
              class="form-control form-control-sm bg-light"
              readonly
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Gerencia</label>
            <input
              v-model="form.gerencia"
              type="text"
              class="form-control form-control-sm bg-light"
              readonly
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Solicitante</label>
            <input
              v-model="form.solicitante"
              type="text"
              class="form-control form-control-sm"
              readonly
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Cédula Solicitante</label>
            <input
              v-model="form.cedulaSolicitante"
              type="text"
              class="form-control form-control-sm"
              readonly
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Fecha</label>
            <input
              v-model="form.fecha"
              type="datetime-local"
              class="form-control form-control-sm"
              readonly
            />
          </div>
          <div class="col-md-6">
            <label class="form-label">Nivel de Aprobación</label>
            <input
              :value="nivelAprobacionTexto"
              type="text"
              class="form-control form-control-sm bg-light"
              readonly
            />
          </div>
        </div>
      </fieldset>

      <fieldset class="border p-3 mb-4 rounded">
        <legend class="w-auto px-2 fs-5 text-primary">
          Materiales a Transportar
        </legend>
        <div
          v-for="(mat, index) in form.materiales"
          :key="index"
          class="border p-3 mb-3 rounded"
        >
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label">Material</label>
              <div class="position-relative">
                <input
                  v-model="mat.searchQuery"
                  type="text"
                  class="form-control form-control-sm"
                  placeholder="Buscar material..."
                  @input="buscarMaterial(index)"
                  autocomplete="off"
                  required
                />
                <div
                  v-if="mat.searchResults && mat.searchResults.length > 0"
                  class="dropdown-menu show w-100"
                  style="max-height: 220px; overflow-y: auto; z-index: 1000"
                >
                  <button
                    v-for="item in mat.searchResults"
                    :key="item.itemnum"
                    type="button"
                    class="dropdown-item"
                    @click="seleccionarMaterial(index, item)"
                  >
                    <strong>{{ item.itemnum + " " }}</strong> -
                    {{ item.description + " " }} -
                    <strong class="text-muted">{{ item.stocktype }}</strong>
                    <!-- <span v-if="item.issueunit">({{ item.issueunit }})</span> -->
                  </button>
                </div>
              </div>
              <div
                class="form-text text-muted"
                v-if="mat.searchQuery && !mat.materialId"
              >
                Escribe al menos 2 caracteres para buscar.
              </div>
              <!-- <div class="form-text" v-if="mat.materialId">
                Seleccionado: <strong>{{ mat.descripcion }}</strong>
              </div> -->
              <!--
              <select v-model="mat.materialId" class="form-control form-control-sm" @change="selectMaterial(index)">
                <option value="">Seleccionar material</option>
                <option v-for="m in materiales" :key="m.id" :value="m.id">{{ m.descripcion }} ({{ m.renglon }})</option>
              </select>
              -->
            </div>
            <div class="col-md-3">
              <label class="form-label">Cantidad</label>
              <input
                v-model.number="mat.cantidad"
                type="number"
                class="form-control form-control-sm"
                required
              />
            </div>
            <div class="col-md-3">
              <label class="form-label">Fecha Entrega en Muelle</label>
              <div class="date-time-field-wrapper">
                <input
                  v-model="mat.fechaEntregaMuelle"
                  type="datetime-local"
                  class="form-control form-control-sm"
                  :class="{
                    'is-invalid': fechaEntregaError(mat.fechaEntregaMuelle),
                  }"
                  required
                  @dblclick="seleccionarFechaHora"
                />
                <button
                  type="button"
                  class="btn btn-sm date-time-select-button"
                  @click="seleccionarFechaHora"
                >
                  Elegir fecha
                </button>
              </div>
              <div
                v-if="fechaEntregaError(mat.fechaEntregaMuelle)"
                class="invalid-feedback d-block"
              >
                {{ fechaEntregaError(mat.fechaEntregaMuelle) }}
              </div>
            </div>
            <div class="col-md-11">
              <label class="form-label">Observación</label>
              <textarea
                v-model="mat.observacion"
                class="form-control form-control-sm"
                rows="2"
              ></textarea>
            </div>
            <div class="col-md-1 d-flex align-items-end">
              <button
                type="button"
                class="btn btn-sm btn-outline-danger"
                @click="removeMaterial(index)"
              >
                X
              </button>
            </div>
          </div>
        </div>
        <button
          type="button"
          class="btn btn-sm btn-outline-primary"
          @click="addMaterial"
        >
          Agregar Material
        </button>
      </fieldset>

      <div class="d-flex justify-content-end">
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="loading || loadingLocations || !fechasValidas"
        >
          <span
            v-if="loading"
            class="spinner-border spinner-border-sm me-2"
          ></span>
          Enviar Solicitud
        </button>
      </div>
    </form>
  </div>
</template>

<script>
import { postSuministroLacustre } from "@/services/postSuministroLacustre";
// import { getMateriales } from '@/services/getMateriales';
import { getBasicItems } from "@/services/getBasicItems";
import { usarEstadoAutenticacion } from "@/stores/auth";
import { getLocations } from "@/services/getLocations";
import { getServiceTypes } from "@/services/getServiceTypes";
import { getCompanies } from "@/services/getCompanies";
import { getAprobadoresLabor } from "@/services/getAprobadoresLabor";
import CentroCostoAutocomplete from "@/components/CentroCostoAutocomplete.vue";
import {
  toDatetimeLocal,
  getNivelAprobacion,
  getFechaPasadaError,
  getFechaFinAntesInicioError,
} from "@/utils/dateTime";
import { obtenerIndicadorCorreo } from "@/utils/correo";
import {
  notifyError,
  showSolicitudSummary,
} from "@/utils/alertService";
import { openDateTimePicker } from "@/utils/dateTimePicker";

export default {
  name: "SuministroLacustre",
  components: {
    CentroCostoAutocomplete,
  },
  data() {
    return {
      form: {
        descripcion: "",
        origen: "",
        descripcionOrigen: "",
        destino: "",
        descripcionDestino: "",
        fechaInicio: "",
        fechaFin: "",
        organizacionCcOi: "",
        organizacion: "",
        codigoOrganizacion: "",
        tipoServicio: "",
        personaEnvia: "",
        descripcionPersonaEnvia: "",
        personaRecibe: "",
        descripcionPersonaRecibe: "",
        aprobador: "",
        cedulaAprobador: "",
        correo: "",
        telefono: "",
        gerencia: "",
        solicitante: "",
        cedulaSolicitante: "",
        fecha: "",
        tipoSolicitud: "Suministro Lacustre",
        subtipo: "Ocasional",
        materiales: [],
      },
      materiales: [],
      loading: false,

      // Lógica de ubicaciones
      locations: [],
      loadingLocations: false,
      searchOrigen: "",
      searchDestino: "",

      // Tipos de servicio
      serviceTypes: [],
      companies: [],
      loadingCompanies: false,
      searchOrganizacion: "",
      aprobadoresDisponibles: [],
      loadingAprobadores: false,
      // Timers para debounce en búsqueda de materiales
      searchTimers: {},

      mostrarDropdownOrigen: false,
      mostrarDropdownDestino: false,
      mostrarDropdownEmpresa: false,
      fechaValidacionActual: new Date(),
      fechaValidacionTimer: null,
    };
  },
  created() {
    this.fechaValidacionTimer = setInterval(() => {
      this.fechaValidacionActual = new Date();
    }, 30000);
  },
  beforeUnmount() {
    clearInterval(this.fechaValidacionTimer);
  },
  mounted() {
    if (this.$route.query.subtipo) {
      this.form.subtipo = this.$route.query.subtipo;
    }
    // this.form.fecha = new Date().toISOString().split('T')[0];
    this.form.fecha = toDatetimeLocal();
    const authStore = usarEstadoAutenticacion();
    const user = authStore.user?.value;
    if (user) {
      this.form.solicitante =
        `${user.nombres || user.username || ""} ${user.apellidos || ""}`.trim();
      this.form.cedulaSolicitante = user.cedula || "";
      this.form.personaEnvia = this.form.solicitante;
      this.form.descripcionPersonaEnvia = this.form.cedulaSolicitante;
      this.form.correo = obtenerIndicadorCorreo(user.correo || user.email || user.username);
      this.form.telefono = user.telefono || user.extension || "";
      this.form.gerencia = user.gerencia || "";
    }
    // this.loadMateriales();
    this.cargarUbicaciones();
    this.cargarCompanies();
    this.cargarServiceTypes();
  },
  computed: {
    titulo() {
      return `Crear Solicitud - Suministro Lacustre`;
    },
    companiesFiltradas() {
      const term = this.searchOrganizacion.trim().toLowerCase();
      if (term.length < 2) return [];
      return this.companies
        .filter(
          (company) =>
            (company.name || "").toLowerCase().includes(term) ||
            (company.company || "").toLowerCase().includes(term),
        )
        .slice(0, 50);
    },
    ubicacionesFiltradasOrigen() {
      const term = this.searchOrigen.trim().toLowerCase();
      if (term.length < 2) return [];
      return this.locations
        .filter(
          (loc) =>
            loc.LOCATION.toLowerCase().includes(term) ||
            loc.DESCRIPTION.toLowerCase().includes(term),
        )
        .slice(0, 50);
    },
    ubicacionesFiltradasDestino() {
      const term = this.searchDestino.trim().toLowerCase();
      if (term.length < 2) return [];
      return this.locations
        .filter(
          (loc) =>
            loc.LOCATION.toLowerCase().includes(term) ||
            loc.DESCRIPTION.toLowerCase().includes(term),
        )
        .slice(0, 50);
    },
    nivelAprobacionInfo() {
      return getNivelAprobacion(
        this.form.fechaInicio,
        this.form.fecha,
        this.form.tipoSolicitud,
        this.form.subtipo,
      );
    },
    fechaInicioError() {
      return getFechaPasadaError(
        this.form.fechaInicio,
        this.fechaValidacionActual,
      );
    },
    fechaFinError() {
      return (
        getFechaPasadaError(this.form.fechaFin, this.fechaValidacionActual) ||
        getFechaFinAntesInicioError(this.form.fechaInicio, this.form.fechaFin)
      );
    },
    fechasValidas() {
      return (
        !this.fechaInicioError &&
        !this.fechaFinError &&
        this.form.materiales.every(
          (material) =>
            !getFechaPasadaError(
              material.fechaEntregaMuelle,
              this.fechaValidacionActual,
            ),
        )
      );
    },
    nivelAprobacionTexto() {
      return this.nivelAprobacionInfo.texto;
    },
  },
  watch: {
    "form.fechaInicio": {
      immediate: true,
      handler() {
        this.cargarAprobadores();
      },
    },
  },
  methods: {
    /*
    async loadMateriales() {
      try {
        this.materiales = await getMateriales();
      } catch (error) {
        console.error('Error cargando materiales:', error);
      }
    },
    */
    async cargarUbicaciones() {
      this.loadingLocations = true;
      try {
        this.locations = await getLocations();
      } catch (error) {
        console.error("Error cargando locaciones", error);
      } finally {
        this.loadingLocations = false;
      }
    },
    async cargarServiceTypes() {
      try {
        this.serviceTypes = await getServiceTypes("SUBTYPESL");
      } catch (error) {
        console.error("Error cargando tipos de servicio", error);
      }
    },
    async cargarCompanies() {
      this.loadingCompanies = true;
      try {
        this.companies = await getCompanies();
      } catch (error) {
        console.error("Error cargando compañías:", error);
      } finally {
        this.loadingCompanies = false;
      }
    },
    seleccionarEmpresa(company) {
      this.form.organizacion = company.name || "";
      this.form.codigoOrganizacion = company.company || "";
      this.form.organizacionCcOi = "";
      this.searchOrganizacion = company.name || "";
      this.mostrarDropdownEmpresa = false;
    },
    seleccionarOrigen(loc) {
      this.form.origen = loc.LOCATION;
      this.form.descripcionOrigen = loc.DESCRIPTION;
      this.searchOrigen = loc.LOCATION;
      this.mostrarDropdownOrigen = false;
    },
    seleccionarDestino(loc) {
      this.form.destino = loc.LOCATION;
      this.form.descripcionDestino = loc.DESCRIPTION;
      this.searchDestino = loc.LOCATION;
      this.mostrarDropdownDestino = false;
    },
    buscarMaterial(index) {
      const material = this.form.materiales[index];
      if (!material) return;
      const query = (material.searchQuery || "").trim();

      // debounce por índice
      if (this.searchTimers[index]) {
        clearTimeout(this.searchTimers[index]);
      }

      this.searchTimers[index] = setTimeout(async () => {
        material.materialId = "";
        material.renglon = "";
        material.descripcion = "";
        material.unidadMedida = "";
        material.searchResults = [];

        if (query.length < 2) {
          material.searchResults = [];
          return;
        }

        material.searching = true;
        try {
          const results = await getBasicItems(query);
          material.searchResults = Array.isArray(results)
            ? results.slice(0, 50)
            : [];
        } catch (error) {
          console.error("Error buscando materiales:", error);
          material.searchResults = [];
        } finally {
          material.searching = false;
        }
      }, 300);
    },
    seleccionarMaterial(index, item) {
      const material = this.form.materiales[index];
      material.materialId = item.itemnum;
      material.renglon = item.itemnum;
      material.descripcion = item.description;
      // material.unidadMedida = item.issueunit || "";
      material.searchQuery = `${item.itemnum} - ${item.description}`;
      material.searchResults = [];
    },
    seleccionarFechaHora(event) {
      const wrapper = event.currentTarget.closest(".date-time-field-wrapper");
      const input = wrapper
        ? wrapper.querySelector('input[type="datetime-local"]')
        : null;
      return openDateTimePicker(input);
    },
    addMaterial() {
      this.form.materiales.push({
        materialId: "",
        renglon: "",
        descripcion: "",
        unidadMedida: "",
        cantidad: 1,
        fechaEntregaMuelle: "",
        observacion: "",
        searchQuery: "",
        searchResults: [],
        searching: false,
      });
    },
    removeMaterial(index) {
      this.form.materiales.splice(index, 1);
    },
    selectMaterial(index) {
      const mat = this.form.materiales[index];
      const selected = this.materiales.find((m) => m.id === mat.materialId);
      if (selected) {
        mat.renglon = selected.renglon;
        mat.descripcion = selected.descripcion;
      }
    },
    fechaEntregaError(fecha) {
      return getFechaPasadaError(fecha, this.fechaValidacionActual);
    },
    validarFechas() {
      this.fechaValidacionActual = new Date();
      return this.fechasValidas;
    },
    async enviar() {
      if (!this.validarFechas()) return;
      if (this.form.materiales.length === 0) {
        notifyError("Debe agregar al menos un material");
        return;
      }
      if (!this.form.codigoOrganizacion.trim()) {
        notifyError("Debe seleccionar una organización");
        return;
      }
      this.loading = true;
      try {
        const dataToSend = {
          ...this.form,
          nivelAprobacion: this.nivelAprobacionInfo.codigo,
        };
        // Map materiales to include renglon y descripcion
        dataToSend.materiales = dataToSend.materiales.map((m) => ({
          renglon: m.renglon,
          descripcion: m.descripcion,
          unidadMedida: m.unidadMedida,
          cantidad: m.cantidad,
          fechaEntregaMuelle: m.fechaEntregaMuelle,
          observacion: m.observacion,
        }));
        const solicitudCreada = await postSuministroLacustre(dataToSend);
        await showSolicitudSummary({
          title: "Solicitud creada exitosamente",
          solicitud: solicitudCreada,
        });
        this.resetForm();
      } catch (error) {
        notifyError("Error al enviar solicitud: " + error.statusText);
      } finally {
        this.loading = false;
      }
    },
    async cargarAprobadores() {
      const nivel = this.nivelAprobacionInfo.codigo;
      if (!nivel) {
        this.aprobadoresDisponibles = [];
        this.form.aprobador = "";
        return;
      }

      this.loadingAprobadores = true;
      try {
        const results = await getAprobadoresLabor(nivel);
        this.aprobadoresDisponibles = Array.isArray(results) ? results : [];
        if (
          !this.aprobadoresDisponibles.some(
            (a) => a.name === this.form.aprobador,
          )
        ) {
          this.form.aprobador = "";
          this.form.cedulaAprobador = "";
        }
        const aprobador = this.aprobadoresDisponibles.find(
          (item) => item.name === this.form.aprobador,
        );
        this.form.cedulaAprobador = aprobador?.laborcode || "";
      } catch (error) {
        console.error("Error cargando aprobadores:", error);
        this.aprobadoresDisponibles = [];
        this.form.aprobador = "";
        this.form.cedulaAprobador = "";
      } finally {
        this.loadingAprobadores = false;
      }
    },

    resetForm() {
      const currentSolicitante = this.form.solicitante;
      const currentCedula = this.form.cedulaSolicitante;
      const currentCorreo = this.form.correo;
      const currentTelefono = this.form.telefono;
      const currentGerencia = this.form.gerencia;
      const currentSubtipo = this.form.subtipo;
      const currentFecha = toDatetimeLocal();
      Object.assign(this.form, {
        descripcion: "",
        origen: "",
        descripcionOrigen: "",
        destino: "",
        descripcionDestino: "",
        fechaInicio: "",
        fechaFin: "",
        organizacionCcOi: "",
        organizacion: "",
        codigoOrganizacion: "",
        tipoServicio: "",
        personaEnvia: currentSolicitante,
        descripcionPersonaEnvia: currentCedula,
        personaRecibe: "",
        descripcionPersonaRecibe: "",
        aprobador: "",
        cedulaAprobador: "",
        correo: currentCorreo,
        telefono: currentTelefono,
        gerencia: currentGerencia,
        solicitante: currentSolicitante,
        cedulaSolicitante: currentCedula,
        fecha: currentFecha,
        tipoSolicitud: "Suministro Lacustre",
        subtipo: currentSubtipo,
        materiales: [],
      });
      this.searchOrigen = "";
      this.searchDestino = "";
      this.searchOrganizacion = "";

      this.mostrarDropdownOrigen = false;
      this.mostrarDropdownDestino = false;
      this.mostrarDropdownEmpresa = false;
    },
    actualizarAprobador() {
      const aprobador = this.aprobadoresDisponibles.find(
        (item) => item.name === this.form.aprobador,
      );
      this.form.cedulaAprobador = aprobador?.laborcode || "";
    },
  },
};
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1050;
}
.modal-content {
  background: white;
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  border-radius: 8px;
  overflow: hidden;
}
.list-container {
  max-height: 400px;
  overflow-y: auto;
}
</style>
