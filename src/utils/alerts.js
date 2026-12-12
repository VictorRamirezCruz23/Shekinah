/* ========================================================
   ALERTS UTILITY — SweetAlert2 unificado (SHEKINAH Theme)
   Carga perezosa desde paquete npm local (sin CDN externo)
   ======================================================== */

const BASE_THEME = {
    background: '#071526',
    color: '#F8FAFC',
    confirmButtonColor: '#38BDF8',
    cancelButtonColor: '#334155',
};

let swalPromise = null;

/**
 * Carga SweetAlert2 bajo demanda y lo expone en window.Swal
 * para compatibilidad con todos los controladores del portal.
 */
export async function ensureSwal() {
    if (typeof window !== 'undefined' && window.Swal) {
        return window.Swal;
    }
    if (!swalPromise) {
        swalPromise = Promise.all([
            import('sweetalert2'),
            import('sweetalert2/dist/sweetalert2.min.css'),
        ]).then(([mod]) => {
            const Swal = mod.default || mod;
            if (typeof window !== 'undefined') {
                window.Swal = Swal;
            }
            return Swal;
        });
    }
    return swalPromise;
}

export async function showSuccess(title, text = '', timer = 2200) {
    const Swal = await ensureSwal();
    if (!Swal) return;
    await Swal.fire({
        ...BASE_THEME,
        icon: 'success',
        title,
        text,
        timer,
        timerProgressBar: Boolean(timer),
        showConfirmButton: !timer,
    });
}

export async function showError(title, text = 'Ocurrió un error inesperado.') {
    const Swal = await ensureSwal();
    if (!Swal) return;
    await Swal.fire({
        ...BASE_THEME,
        icon: 'error',
        title,
        text,
        confirmButtonText: 'Entendido',
    });
}

export async function showInfo(title, text = '') {
    const Swal = await ensureSwal();
    if (!Swal) return;
    await Swal.fire({
        ...BASE_THEME,
        icon: 'info',
        title,
        text,
        confirmButtonText: 'Entendido',
    });
}

export async function showToast(title, icon = 'success') {
    const Swal = await ensureSwal();
    if (!Swal) return;
    await Swal.fire({
        ...BASE_THEME,
        toast: true,
        position: 'top-end',
        icon,
        title,
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true,
    });
}

export async function confirmAction({
    title,
    text = '',
    confirmText = 'Confirmar',
    cancelText = 'Cancelar',
    confirmColor = '#38BDF8',
    icon = 'question',
}) {
    const Swal = await ensureSwal();
    if (!Swal) return true;
    const result = await Swal.fire({
        ...BASE_THEME,
        icon,
        title,
        text,
        showCancelButton: true,
        confirmButtonText: confirmText,
        cancelButtonText: cancelText,
        confirmButtonColor: confirmColor,
    });
    return Boolean(result.isConfirmed);
}
