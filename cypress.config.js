const { defineConfig } = require('cypress');

module.exports = defineConfig({
  projectId: 'p6ing8',
  e2e: {
    baseUrl: 'https://galeri.art',
    specPattern: 'cypress/e2e/**/*.cy.{js,jsx,ts,tsx}',
    supportFile: 'cypress/support/e2e.js',
    viewportWidth: 1280,
    viewportHeight: 800,
    defaultCommandTimeout: 10000,
    pageLoadTimeout: 30000,
    video: false,
    screenshotOnRunFailure: true,
    chromeWebSecurity: false,
    setupNodeEvents(on, config) {
      return config;
    },
  },
});
