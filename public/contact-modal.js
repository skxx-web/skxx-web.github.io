(() => {
  'use strict';

  const dialog = document.querySelector('#contact-modal');
  const form = dialog && dialog.querySelector('[data-contact-form]');
  if (!dialog || !form || typeof dialog.showModal !== 'function') return;

  const openers = document.querySelectorAll('[data-open-contact-modal]');
  const closeButton = dialog.querySelector('[data-close-contact-modal]');
  const submitButton = form.querySelector('[type="submit"]');
  const pendingMessage = dialog.querySelector('[data-form-pending]');
  const successMessage = dialog.querySelector('[data-form-success]');
  const errorMessage = dialog.querySelector('[data-form-error]');
  let returnFocusTo = null;

  function openDialog(event) {
    event.preventDefault();
    returnFocusTo = event.currentTarget;
    dialog.showModal();
    const nameField = form.elements.namedItem('name');
    if (nameField) nameField.focus();
  }

  openers.forEach((opener) => opener.addEventListener('click', openDialog));
  closeButton?.addEventListener('click', () => dialog.close());

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener('close', () => {
    if (returnFocusTo && returnFocusTo.isConnected) returnFocusTo.focus();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    pendingMessage.hidden = false;
    successMessage.hidden = true;
    errorMessage.hidden = true;
    submitButton.disabled = true;
    submitButton.setAttribute('aria-busy', 'true');

    try {
      const endpoint = new URL(form.action);
      endpoint.pathname = `/ajax${endpoint.pathname}`;
      const payload = Object.fromEntries(new FormData(form).entries());
      const response = await fetch(endpoint.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => null);
      const rejected = result && (
        result.error ||
        result.success === false ||
        String(result.success).toLowerCase() === 'false'
      );

      if (!response.ok || rejected) throw new Error('Form delivery failed');

      pendingMessage.hidden = true;
      successMessage.hidden = false;
      form.reset();
    } catch (_) {
      pendingMessage.hidden = true;
      errorMessage.hidden = false;
    } finally {
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
    }
  });
})();
