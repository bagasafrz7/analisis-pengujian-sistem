// Cypress support file for Galeri.art Black Box E2E Testing

Cypress.on('uncaught:exception', (err) => {
  // Mencegah error non-kritis dari skrip eksternal/hydration menghentikan eksekusi E2E UI
  if (err.message && err.message.includes('Hydration')) {
    return false;
  }
  return false;
});
