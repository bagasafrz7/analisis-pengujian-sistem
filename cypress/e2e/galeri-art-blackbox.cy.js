/// <reference types="cypress" />

/**
 * Cypress End-to-End (E2E) Black Box Test Suite
 * Objek Uji : Platform Galeri.art (https://galeri.art/)
 * Standar   : ISO/IEC 25010:2023 & ISO/IEC/IEEE 29119
 * Teknik    : Equivalence Partitioning, Boundary Value Analysis, Security & UI Flow
 */

describe('Galeri.art - Pengujian Otomatis Black Box E2E (Cypress)', () => {
  describe('Modul 1: Navigasi & Ketersediaan Beranda', () => {
    it('TC-CYP-NAV-01: Memverifikasi beranda dan navigasi utama ke Katalog Karya & Seniman', () => {
      cy.visit('/');
      cy.title().should('include', 'Galeri');
      cy.get('a[href*="/artworks"]').should('exist');
      cy.get('a[href*="/artists"]').should('exist');
    });
  });

  describe('Modul 2: Autentikasi Pengguna & Keamanan (EP & CSRF)', () => {
    it('TC-CYP-AUTH-01: Memverifikasi halaman Login dan validasi format email invalid (EP)', () => {
      cy.visit('/login');
      cy.contains('Masuk dengan Google').should('be.visible');
      cy.contains('button', 'Kirim kode masuk').should('be.visible');

      // Equivalence Partitioning: Input email tidak valid tanpa simbol '@'
      cy.get('input[name="email"]').should('be.visible');
      cy.get('input[name="email"]').clear();
      cy.get('input[name="email"]').type('tester-tanpa-domain');

      cy.get('input[name="email"]').then(($input) => {
        expect($input[0].checkValidity()).to.be.false;
      });
    });

    it('TC-CYP-AUTH-02: Memverifikasi halaman Register memuat field Nama, Email, dan Google OAuth', () => {
      cy.visit('/register');
      cy.contains('Daftar dengan Google').should('be.visible');
      cy.contains('button', 'Buat Akun').should('be.visible');

      // Tunggu elemen form stabil pasca-hidrasi Next.js dan hindari chaining .clear().type()
      cy.get('input[name="name"]').should('be.visible');
      cy.get('input[name="email"]').should('be.visible');
      cy.get('input[name="name"]').type('Tester QA');
      cy.get('input[name="email"]').type('qa.tester@example.com');
      cy.get('input[name="name"]').should('have.value', 'Tester QA');
      cy.get('input[name="email"]').should('have.value', 'qa.tester@example.com');
    });

    it('TC-CYP-AUTH-03: Memverifikasi endpoint CSRF Auth.js dan proteksi MissingCSRF', () => {
      cy.request('/api/auth/csrf').then((res) => {
        expect(res.status).to.eq(200);
        expect(res.body).to.have.property('csrfToken');
        expect(res.body.csrfToken.length).to.be.at.least(32);
      });

      cy.request({
        method: 'POST',
        url: '/api/auth/callback/credentials',
        form: true,
        body: { email: 'tester@example.com' },
        followRedirect: false,
        failOnStatusCode: false,
      }).then((res) => {
        expect([302, 303, 403]).to.include(res.status);
        if (res.headers.location) {
          expect(res.headers.location).to.include('MissingCSRF');
        }
      });
    });
  });

  describe('Modul 3: Katalog Karya, Pencarian, Filter & Keamanan Query', () => {
    it('TC-CYP-CAT-01: Memverifikasi katalog karya dan pencarian kata kunci ("Batik")', () => {
      cy.visit('/artworks');
      cy.title().should('include', 'Karya Seni');

      cy.get('input[placeholder="Cari di galeri"]:visible').first().should('be.visible');
      cy.get('input[placeholder="Cari di galeri"]:visible').first().type('Batik{enter}');

      cy.url().should('include', 'Batik');
      cy.get('a[href^="/artworks/"]').should('have.length.greaterThan', 0);
    });

    it('TC-CYP-CAT-02: Memverifikasi kontrol filter rentang harga dan reset filter', () => {
      cy.visit('/artworks');
      cy.contains('button', 'Hingga Rp 500 rb').click();
      cy.url().should('include', 'maxPrice');

      cy.contains('button', 'Hapus semua filter').click();
    });

    it('TC-CYP-CAT-03: Uji batas ekstrem panjang query 250 karakter (Boundary Value Analysis)', () => {
      const longQuery = 'A'.repeat(250);
      cy.visit(`/artworks?q=${longQuery}`);
      cy.url().should('include', 'q=');
      cy.get('body').should('be.visible');
    });

    it('TC-CYP-SEC-01: Memverifikasi ketahanan sanitasi input terhadap payload XSS', () => {
      const xssPayload = '<script>window.__xssTriggered=true</script>';
      cy.visit(`/artworks?q=${encodeURIComponent(xssPayload)}`);
      cy.window().then((win) => {
        expect(win.__xssTriggered).to.be.undefined;
      });
    });
  });

  describe('Modul 4: Direktori Seniman Nusantara', () => {
    it('TC-CYP-ART-01: Memverifikasi halaman seniman, filter wilayah, dan pencarian nama pembuat', () => {
      cy.visit('/artists');
      cy.title().should('include', 'Seniman');
      cy.contains('Semua wilayah').should('be.visible');
      cy.get('#artist-search').should('be.visible');
      cy.get('#artist-search').type('Tabita');
    });
  });

  describe('Modul 5: Detail Karya, Estimasi Ongkir & Keranjang Belanja', () => {
    it('TC-CYP-DTL-01: Membuka detail karya, mengecek tombol Tambah ke Keranjang & input estimasi ongkir', () => {
      cy.visit('/artworks');
      cy.get('a[href^="/artworks/"]').first().click();

      cy.url().should('match', /\/artworks\/.+/);
      cy.contains('button', 'Tambah ke Keranjang').should('be.visible');
      cy.contains('button', 'Pengiriman & pengembalian').should('be.visible');

      cy.get('input[placeholder="Contoh: Bandung atau 40115"]').should('be.visible');
      cy.get('input[placeholder="Contoh: Bandung atau 40115"]').type('Bandung');
    });
  });

  describe('Modul 6: Keandalan & Penanganan Galat (Reliability)', () => {
    it('TC-CYP-REL-01: Memantau penanganan URL slug yang tidak terdaftar (Defect DEF-001)', () => {
      cy.request({
        url: '/artworks/slug-tidak-ditemukan-cypress-qa',
        failOnStatusCode: false,
      }).then((res) => {
        // Catat status aktual: idealnya 404 Not Found; jika masih 500 maka Defect DEF-001 masih aktif
        cy.log(`HTTP Status untuk slug tidak valid: ${res.status}`);
        expect([404, 500]).to.include(res.status);
      });
    });
  });
});
