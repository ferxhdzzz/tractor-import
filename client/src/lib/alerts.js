import Swal from 'sweetalert2';

const GREEN = '#458638';
const RED = '#dc3545';
const GRAY = '#64706a';

// Un <dialog> abierto deja inactivo todo lo que está fuera de él, así que la alerta se muestra dentro.
const fire = (options) =>
  Swal.fire({
    target: [...document.querySelectorAll('dialog[open]')].pop() ?? document.body,
    heightAuto: false,
    scrollbarPadding: false,
    confirmButtonColor: GREEN,
    cancelButtonColor: GRAY,
    confirmButtonText: 'Aceptar',
    cancelButtonText: 'Cancelar',
    ...options,
  });

export const alertOpen = () => Swal.isVisible();

/** Espera a que se cierren formularios y ventanas antes de aparecer. */
export const alertSuccess = (title, text) =>
  setTimeout(() => fire({ icon: 'success', title, text, timer: 2200, timerProgressBar: true, showConfirmButton: false }), 60);

export const alertError = (text, title = 'Algo salió mal') => fire({ icon: 'error', title, text });
export const alertWarning = (title, text) => fire({ icon: 'warning', title, text });

export const confirmAction = async ({ title, text, action, cancel = 'Cancelar', danger = false, icon = 'warning' }) =>
  (await fire({
    icon, title, text, showCancelButton: true, reverseButtons: true, focusCancel: danger,
    confirmButtonText: action, cancelButtonText: cancel, confirmButtonColor: danger ? RED : GREEN,
  })).isConfirmed;

/** Confirma y ejecuta la acción sin cerrar la alerta hasta tener respuesta del servidor. */
export const confirmDelete = async ({ title, text, run }) =>
  (await fire({
    icon: 'warning', title, text, showCancelButton: true, reverseButtons: true, focusCancel: true,
    confirmButtonText: 'Sí, eliminar', confirmButtonColor: RED, showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(), allowEscapeKey: () => !Swal.isLoading(),
    preConfirm: () => run().then(() => true, (e) => { Swal.showValidationMessage(e.message.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)); return false; }),
  })).isConfirmed;
