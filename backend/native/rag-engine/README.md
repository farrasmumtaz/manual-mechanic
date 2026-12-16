# ManualMechanic Minimal NAPI-RS PoC (`backend/native/rag-engine`)

Proof of Concept (PoC) minimal untuk memverifikasi interoperabilitas **Rust + NAPI-RS v3** dengan **Node.js 24**, CI Linux x64 GNU, Docker, dan Vercel Preview sebelum implementasi RAG engine Group B.

> **Status Production:** TypeScript (`backend/src/rag/rag.service.ts`) tetap menjadi engine default di production. Modul native ini belum diaktifkan di production.

## 1. Versi Dependensi & Kompatibilitas

- **MSRV (Minimum Supported Rust Version):** `1.88`
- **Node-API ABI:** `napi9` (didukung penuh oleh Node.js 22 LTS & Node.js 24)
- **Target Platform:** `x86_64-pc-windows-msvc` (lokal Windows), `x86_64-unknown-linux-gnu` (CI, Docker, Vercel)
- **Exact Versions:**
  - `@napi-rs/cli`: `3.11.1` (npm `devDependencies`)
  - `napi`: `3.17.0` (`default-features = false`, `features = ["napi9"]`)
  - `napi-derive`: `3.8.0`
  - `napi-build`: `2.7.0` (`build-dependencies`)

## 2. Penjelasan Struktur File

| File | Fungsi |
| --- | --- |
| `rust-toolchain.toml` | Mengunci versi Rust `1.88.0` beserta komponen `rustfmt` dan `clippy` di tingkat project tanpa mengubah default toolchain global. |
| `Cargo.toml` | Manifest paket Rust (`cdylib` untuk menghasilkan library dinamis `.dll`/`.so` yang dibungkus menjadi `.node`), pin exact versi `napi`, `napi-derive`, `napi-build`, dan profil release (`lto = true`, `strip = "symbols"`). |
| `Cargo.lock` | Lockfile versi dependensi transitif Rust agar build di lokal, Docker, dan CI 100% reproducible (`--locked`). |
| `build.rs` | Script build-time Rust yang memanggil `napi_build::setup()` untuk mengonfigurasi linker N-API pada Windows/Linux/macOS. |
| `src/lib.rs` | Kode Rust dengan makro `#[napi]` untuk mengekspor 5 fungsi PoC (`add`, `engineVersion`, `normalizeLabel`, `splitKeywords`, `validateNonEmpty`) + unit test `#[cfg(test)]`. |
| `package.json` | Konfigurasi `@napi-rs/cli` v3 (`napi.binaryName`, `napi.packageName`, `napi.targets`) dan script `build` / `test:smoke`. |
| `index.js` & `index.d.ts` | Loader CommonJS dan definisi tipe TypeScript yang di-generate oleh `napi build`. |
| `*.node` (gitignored) | Binary native hasil kompilasi per OS/arsitektur (`rag-engine.win32-x64-msvc.node` / `rag-engine.linux-x64-gnu.node`). **Tidak di-commit ke Git.** |

## 3. Strategi Packaging & Distribusi Artifact

1. **Jangan commit file `*.node` atau `target/` ke Git** (sudah di-ignore via `.gitignore`).
2. Setiap platform target dikompilasi di environment aslinya (Windows MSVC lokal untuk dev, Ubuntu `x86_64-unknown-linux-gnu` di GitHub Actions CI / Docker untuk Linux).
3. Untuk distribusi multi-platform tahap lanjut, NAPI-RS mendukung `napi prepublish` / optional platform packages (`@manualmechanic/rag-engine-native-linux-x64-gnu`) atau artifact release dari GitHub Actions.

## 4. Analisis Kompatibilitas Vercel (`backend/scripts/build-vercel.ts` & `backend/vercel.json`)

- **`build-vercel.ts`:** Menggunakan `esbuild` (`platform: 'node'`, `target: 'node24'`, `format: 'esm'`, `packages: 'external'`) dengan banner `createRequire(import.meta.url)` — kompatibel untuk memuat modul CJS `index.js` dari NAPI-RS selama binary `.node` Linux tersedia di runtime.
- **`vercel.json`:** Saat ini mengatur `includeFiles: "{assets/**,knowledge/**,certs/**,package.json,dist-vercel/**}"`.
- **Evaluasi Mekanisme Distribusi Binary Linux untuk Vercel Preview:**
  1. **Build Rust langsung di environment build Vercel:** Image standar Vercel Node.js tidak menyediakan `rustc`/`cargo`. Menginstal `rustup` saat build Vercel menambah waktu build, risiko timeout/kuota disk, dan tidak ideal untuk serverless deployment cepat.
  2. **Prebuilt artifact distribution dengan versi & checksum SHA-256:** Artifact GitHub Actions tidak otomatis tersedia pada native Git deployment Vercel. Untuk pendekatan ini, binary `rag-engine.linux-x64-gnu.node` perlu dipublikasikan ke GitHub Release (berversi + file `SHA256SUMS`) dan diunduh + diverifikasi checksum-nya saat `build:vercel` lalu masuk ke `includeFiles`.
  3. **Platform-specific npm package (`@manualmechanic/rag-engine-native-linux-x64-gnu`):** NAPI-RS secara native mendukung penerbitan optional package per platform (`optionalDependencies`) sehingga `npm ci` di Vercel otomatis hanya mengunduh binary Linux x64 GNU tanpa compiler Rust.
- **Pilihan Paling Sederhana & Reproducible:** Untuk fase PoC, CI GitHub Actions memverifikasi build Linux x64 GNU (`--locked`). Untuk Vercel Preview tahap implementasi nanti, **prebuilt artifact berversi + verifikasi SHA-256** (atau **optional npm platform package** pada registry) adalah opsi paling reproducible tanpa kompilasi Rust di Vercel.
- **Aturan Ketat:** Jangan pernah menyertakan binary Windows (`*.win32-x64-msvc.node`) pada deployment Linux Vercel, jangan menambahkan public debugging endpoint, dan jangan mengaktifkan Rust sebagai default engine di production.
