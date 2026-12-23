// The print button of a printable page
document.querySelectorAll('[data-print]').forEach((button) => button.addEventListener('click', () => window.print()));
