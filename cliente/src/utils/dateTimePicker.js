import Swal from "sweetalert2";

export const openDateTimePicker = async (input) => {
  if (!input) return;

  const result = await Swal.fire({
    title: "Seleccionar fecha y hora",
    input: "datetime-local",
    inputValue: input.value,
    inputAttributes: {
      step: "60",
      "aria-label": "Fecha y hora",
    },
    inputValidator: (value) =>
      value ? undefined : "Seleccione una fecha y hora.",
    showCancelButton: true,
    confirmButtonText: "Aceptar fecha",
    cancelButtonText: "Cancelar",
    customClass: { popup: "swal2-borderless" },
  });

  if (!result.isConfirmed || !result.value) return;

  input.value = result.value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
};
