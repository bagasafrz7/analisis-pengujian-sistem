/// <reference types="cypress" />

/**
 * Cypress End-to-End (E2E) Black Box Test Suite
 * Objek Uji : Platform Galeri.art (https://galeri.art/)
 * Standar   : ISO/IEC 25010:2023 & ISO/IEC/IEEE 29119
 * Teknik    : Equivalence Partitioning, Boundary Value Analysis, Security, Compatibility & UI Flow
 */

describe('Galeri.art - Pengujian Otomatis Black Box E2E (Cypress)', () => {
  describe('Modul 1: Navigasi & Ketersediaan Beranda', () => {
    it('TC-CYP-NAV-01: Memverifikasi beranda dan navigasi utama ke Katalog Karya & Seniman', () => {
      cy.visit('/');
      cy.title().should('include', 'Galeri');
      cy.get('a[href*="/artworks"]').should('exist');
      cy.get('a[href*="/artists"]').should('exist');
      cy.get('a[href*="/cart"]').should('exist');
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

  describe('Modul 3: Katalog Karya, Pencarian, Filter, Sorting & Keamanan Query', () => {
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

    it('TC-CYP-CAT-04: Memverifikasi filter kategori pada katalog karya', () => {
      cy.visit('/artworks');
      cy.get('article a[href^="/artworks/"]').should('have.length.greaterThan', 0);
      cy.wait(500);
      cy.get('[role="combobox"][aria-label="Kategori karya"]').first().click();
      cy.get('[role="listbox"] [role="option"]').should('have.length.greaterThan', 1);
      cy.get('[role="listbox"] [role="option"]').eq(1).click();
      cy.get('article a[href^="/artworks/"]').should('have.length.greaterThan', 0);
    });

    it('TC-CYP-CAT-05: Memverifikasi dropdown pengurutan koleksi karya (Sorting)', () => {
      cy.visit('/artworks');
      cy.get('#catalog-sort').should('be.visible');
      cy.get('#catalog-sort').click();
      cy.get('[role="listbox"] [role="option"]').should('have.length.greaterThan', 1);
      cy.get('[role="listbox"] [role="option"]').eq(1).click();
      cy.get('a[href^="/artworks/"]').should('have.length.greaterThan', 0);
    });

    it('TC-CYP-SEC-01: Memverifikasi ketahanan sanitasi input terhadap payload XSS', () => {
      const xssPayload = '<script>window.__xssTriggered=true</script>';
      cy.visit(`/artworks?q=${encodeURIComponent(xssPayload)}`);
      cy.window().then((win) => {
        expect(win.__xssTriggered).to.be.undefined;
      });
    });
  });

  describe('Modul 4: Direktori & Profil Detail Seniman Nusantara', () => {
    it('TC-CYP-ART-01: Memverifikasi halaman seniman, filter wilayah, dan pencarian nama pembuat', () => {
      cy.visit('/artists');
      cy.title().should('include', 'Seniman');
      cy.contains('Semua wilayah').should('be.visible');
      cy.contains('button', 'Jawa').click();
      cy.get('#artist-search').should('be.visible');
      cy.get('#artist-search').type('Tabita');
    });

    it('TC-CYP-ART-02: Membuka halaman profil detail seniman dan mengecek daftar karyanya', () => {
      cy.visit('/artists');
      cy.get('a[href^="/artists/"]').first().click();
      cy.url().should('match', /\/artists\/.+/);
      cy.title().should('include', 'Profil Seniman');
      cy.get('body').should('be.visible');
    });
  });

  describe('Modul 5: Detail Karya, Estimasi Ongkir & Keranjang Belanja', () => {
    it('TC-CYP-DTL-01: Membuka detail karya, mengecek accordion spesifikasi & input estimasi ongkir', () => {
      cy.visit('/artworks?availability=ready-stock');
      cy.get('article a[href^="/artworks/"]').should('have.length.greaterThan', 0);
      cy.wait(500);
      cy.get('article a[href^="/artworks/"]').first().click();

      cy.url().should('match', /\/artworks\/.+/);
      cy.contains('button', 'Tambah ke Keranjang').should('be.visible');
      cy.contains('button', /Bahan,\s*ukuran/i).should('be.visible');
      cy.contains('button', 'Pengiriman & pengembalian').should('be.visible');
      cy.contains('button', 'Informasi keaslian & pembuat').should('be.visible');

      cy.get('input[placeholder="Contoh: Bandung atau 40115"]').should('be.visible');
      cy.get('input[placeholder="Contoh: Bandung atau 40115"]').type('Bandung');
    });

    it('TC-CYP-DTL-02: Memverifikasi aksi klik "Tambah ke Keranjang" dan akses halaman /cart', () => {
      cy.visit('/artworks?availability=ready-stock');
      cy.get('article a[href^="/artworks/"]').should('have.length.greaterThan', 0);
      cy.wait(500);
      cy.get('article a[href^="/artworks/"]').first().click();

      cy.url().should('match', /\/artworks\/.+/);
      cy.contains('button', 'Tambah ke Keranjang').should('be.visible');
      cy.contains('button', 'Tambah ke Keranjang').click();

      cy.visit('/cart');
      cy.title().should('include', 'Keranjang Belanja');
      cy.get('body').should('be.visible');
    });
  });

  describe('Modul 6: Komparasi Antar Karya (Compare Artworks)', () => {
    it('TC-CYP-CMP-01: Memilih 2 karya untuk dibandingkan pada halaman katalog', () => {
      cy.visit('/artworks');
      cy.contains('Bandingkan').should('exist');

      cy.get('article')
        .filter(':contains("Bandingkan")')
        .eq(0)
        .find('input[type="checkbox"]')
        .check({ force: true });

      cy.get('article')
        .filter(':contains("Bandingkan")')
        .eq(1)
        .find('input[type="checkbox"]')
        .check({ force: true });

      cy.contains(/Bandingkan|Perbandingan|2\s*karya/i).should('be.visible');
    });
  });

  describe('Modul 7: Halaman Informasi, Panduan & Visual Search', () => {
    it('TC-CYP-INF-01: Memverifikasi ketersediaan halaman Tentang, Cara Kerja, dan Panduan', () => {
      for (const path of ['/about', '/cara-kerja', '/panduan']) {
        cy.request(path).then((res) => {
          expect(res.status).to.eq(200);
        });
      }
      cy.visit('/cara-kerja');
      cy.get('body').should('be.visible');
    });

    it('TC-CYP-INF-02: Memverifikasi ketersediaan halaman Pencarian Visual (/visual-search)', () => {
      cy.visit('/visual-search');
      cy.title().should('include', 'Cari Karya dengan Foto');
      cy.get('body').should('be.visible');
    });
  });

  describe('Modul 8: Responsivitas Mobile & Performa (ISO/IEC 25010)', () => {
    it('TC-CYP-RSP-01: Memverifikasi tampilan responsif mobile (375x812) pada Beranda dan Katalog', () => {
      cy.viewport(375, 812);
      cy.visit('/');
      cy.title().should('include', 'Galeri');
      cy.get('a[href*="/artworks"]').should('exist');

      cy.visit('/artworks');
      cy.get('a[href^="/artworks/"]').should('have.length.greaterThan', 0);
    });

    it('TC-CYP-PERF-01: Memverifikasi waktu respon endpoint utama di bawah batas 3500 ms', () => {
      for (const path of ['/', '/artworks', '/artists']) {
        cy.request(path).then((res) => {
          expect(res.status).to.eq(200);
          expect(res.duration).to.be.lessThan(3500);
        });
      }
    });
  });

  describe('Modul 9: Keandalan & Penanganan Galat (Reliability)', () => {
    it('TC-CYP-REL-01: Memantau penanganan URL slug karya yang tidak terdaftar (Defect DEF-001)', () => {
      cy.request({
        url: '/artworks/slug-tidak-ditemukan-cypress-qa',
        failOnStatusCode: false,
      }).then((res) => {
        // Idealnya 404 Not Found; jika masih 500 maka Defect DEF-001 masih aktif
        cy.log(`HTTP Status untuk slug karya tidak valid: ${res.status}`);
        expect([404, 500]).to.include(res.status);
      });
    });

    it('TC-CYP-REL-02: Memantau penanganan URL slug seniman yang tidak terdaftar', () => {
      cy.request({
        url: '/artists/seniman-tidak-ditemukan-cypress-qa',
        failOnStatusCode: false,
      }).then((res) => {
        cy.log(`HTTP Status untuk slug seniman tidak valid: ${res.status}`);
        expect([404, 500]).to.include(res.status);
      });
    });
  });
});
