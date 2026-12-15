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
| `Cargo.toml` | Manifest paket Rust (`cdylib` untuk menghasilkan library dinamis `.dll`/`.so` yang dibungkus menjadi `.node`), pin exact versi `napi`, `napi-derive`, `napi-build`, dan profil release (`lto = true`, `strip = "symbols"`). |
| `Cargo.lock` | Lockfile versi dependensi transitif Rust agar build di lokal, Docker, dan CI 100% reproducible. |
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
- **Persyaratan Vercel Preview (Linux x64 GNU):**
  1. Binary yang disertakan wajib `linux-x64-gnu` (jangan pernah mengirim binary Windows `.win32-x64-msvc.node` ke Vercel).
  2. Image build standar Vercel Node.js **tidak** menyediakan `rustc`/`cargo` secara bawaan. Oleh karena itu, agar addon native tersedia di Vercel Preview, kita harus memilih salah satu dari:
     - Mengunduh artifact binary `linux-x64-gnu` prebuilt hasil CI saat `build:vercel` dan menyertakannya ke `includeFiles` (mis. `dist-vercel/**` atau `native/rag-engine/*.node`), **atau**
     - Mempublikasikan optional npm package `@manualmechanic/rag-engine-native-linux-x64-gnu` ke registry privat/GitHub Packages.
  3. Tidak ada public debugging endpoint yang ditambahkan dan TypeScript tetap menjadi default engine.
