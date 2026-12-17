export const pad2 = (value) => String(value).padStart(2, '0');

export const toDatetimeLocal = (date = new Date()) => {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export const toDatetimeLocalFromISOString = (isoString) => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return toDatetimeLocal(date);
};

const parseDateValue = (value) => {
  if (!value) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const getFechaPasadaError = (value, now = new Date()) => {
  if (!value) return '';
  const date = parseDateValue(value);
  if (!date) return 'Ingrese una fecha válida.';

  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const minimumDate = isDateOnly
    ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
    : new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        now.getHours(),
        now.getMinutes(),
      );

  return date < minimumDate
    ? 'La fecha no puede ser anterior a la fecha actual.'
    : '';
};

export const getFechaFinAntesInicioError = (fechaInicio, fechaFin) => {
  if (!fechaInicio || !fechaFin) return '';
  const inicio = parseDateValue(fechaInicio);
  const fin = parseDateValue(fechaFin);
  if (!inicio || !fin || fin >= inicio) return '';
  return 'La fecha de fin no puede ser anterior a la fecha de inicio.';
};

export const getDuracionDiasSolicitud = (fechaInicio, fechaFin) => {
  if (!fechaInicio || !fechaFin) return 0;
  const inicio = new Date(fechaInicio);
  const fin = new Date(fechaFin);
  if (
    Number.isNaN(inicio.getTime()) ||
    Number.isNaN(fin.getTime()) ||
    fin < inicio
  ) {
    return 0;
  }
  return Math.max(1, Math.ceil((fin.getTime() - inicio.getTime()) / 86400000));
};

export const getNivelAprobacion = (
  fechaInicioLocal,
  fechaSolicitudLocal = null,
  tipoSolicitudLocal = '',
  subtipoLocal = '',
) => {
  if (!fechaInicioLocal) return { codigo: '', texto: '' };
  const fechaInicio = new Date(fechaInicioLocal);
  if (Number.isNaN(fechaInicio.getTime())) return { codigo: '', texto: '' };
  const fechaSolicitud = fechaSolicitudLocal ? new Date(fechaSolicitudLocal) : new Date();
  const baseDate = Number.isNaN(fechaSolicitud.getTime()) ? new Date() : fechaSolicitud;
  const diffMs = fechaInicio.getTime() - baseDate.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  const tipo = String(tipoSolicitudLocal)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  const subtipo = String(subtipoLocal)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  if (tipo === 'transporte de personal' && subtipo === 'recurrente') {
    return { codigo: '1', texto: '1 - EMERGENCIA' };
  }

  let codigo = '3';
  if (diffHours <= 24) codigo = '1';
  else if (diffHours <= 72) codigo = '2';
  const nombres = {
    '1': 'EMERGENCIA',
    '2': 'Urgente',
    '3': 'Normal'
  };
  return { codigo, texto: `${codigo} - ${nombres[codigo]}` };
};
