import { createRouter, createWebHistory } from "vue-router";
import { usarEstadoAutenticacion } from "@/stores/auth";

// two simple views: create request and see list
const Login = () => import("@/views/Login.vue");
const Tabla = () => import("@/views/Solicitudes.vue");
const PlanDashboard = () => import("@/views/PlanDashboard.vue");
const Administracion = () => import("@/views/Administracion.vue");
const Sesiones = () => import("@/views/Sesiones.vue");
const Auditoria = () => import("@/views/Auditoria.vue");
const Historico = () => import("@/views/Historico.vue");
const NoAutorizado = () => import("@/views/NoAutorizado.vue");
const TransportePersonal = () => import("@/components/TransportePersonal.vue");
const MovimientoUnidadesMayores = () => import("@/components/MovimientoUnidadesMayores.vue");
const SuministroLacustre = () => import("@/components/SuministroLacustre.vue");
const EvaluacionServicio = () => import("@/components/EvaluacionServicio.vue");
const Estadisticas = () => import("@/views/Estadisticas.vue");

const routes = [
  { path: "/", redirect: "/iniciar-sesion" },
  { path: "/iniciar-sesion", name: "login", component: Login },
  {
    path: "/solicitudes",
    name: "tabla",
    component: Tabla,
    meta: { roles: ["Solicitante", "Aprobador", "Administrador"] },
  },
  {
    path: "/administracion",
    name: "administracion",
    component: Administracion,
    meta: { roles: ["Administrador"] },
  },
  {
    path: "/administracion/sesiones",
    name: "sesiones",
    component: Sesiones,
    meta: { roles: ["Administrador"] },
  },
  {
    path: "/administracion/auditoria",
    name: "auditoria",
    component: Auditoria,
    meta: { roles: ["Administrador"] },
  },
  {
    path: "/plan",
    name: "plan",
    component: PlanDashboard,
    meta: { roles: ["Solicitante", "Aprobador", "Administrador"] },
  },
  {
    path: "/historico",
    name: "historico",
    component: Historico,
    meta: { roles: ["Solicitante", "Aprobador", "Administrador"] },
  },
  {
    path: "/crear/transporte-personal",
    name: "transporte-personal",
    component: TransportePersonal,
    meta: { roles: ["Solicitante"] },
  },
  {
    path: "/crear/movimiento-unidades-mayores",
    name: "movimiento-unidades-mayores",
    component: MovimientoUnidadesMayores,
    meta: { roles: ["Solicitante"] },
  },
  {
    path: "/crear/suministro-lacustre",
    name: "suministro-lacustre",
    component: SuministroLacustre,
    meta: { roles: ["Solicitante"] },
  },
  {
    path: "/evaluacion",
    name: "evaluacion",
    component: EvaluacionServicio,
    meta: { roles: ["Solicitante"] },
  },
  {
    path: "/estadisticas",
    name: "estadisticas",
    component: Estadisticas,
    meta: { roles: ["Aprobador", "Administrador"] },
  },
  {
    path: "/no-autorizado",
    name: "no-autorizado",
    component: NoAutorizado,
  },
  {
    path: "/:catchAll(.*)",
    redirect: "/dashboard",
  },
];

const router = createRouter({
  history: createWebHistory('/soal/'),
  routes,
});

router.beforeEach((to, from) => {
  const auth = usarEstadoAutenticacion();

  if (to.name === "login") {
    if (auth.isAuthenticated.value) {
      return { name: "dashboard" };
    }
    return true;
  }

  if (!auth.isAuthenticated.value) {
    return { name: "login" };
  }

  const requiredRoles = to.meta?.roles;
  if (
    requiredRoles &&
    requiredRoles.length > 0 &&
    !auth.tieneAlgunoDeLosRoles(requiredRoles)
  ) {
    return { name: "no-autorizado" };
  }

  return true;
});

export default router;
