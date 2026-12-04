# Build & Packaging Guide

## Production build

To compile both the React frontend and the Electron main process:

```bash
npm run build
```

This performs:
1. TypeScript type checking (`tsc`).
2. Vite production bundling into `dist/`.
3. Compilation of the Electron main process and preload script into `dist-electron/`.

Run the built app with:

```bash
npm start
```

---

## Packaging for Windows

```bash
npm run package
```

`electron-builder` (configured in `electron-builder.yml`) produces the following in `release/`:

| Output | Description |
| :--- | :--- |
| `Al-Alaa-POS-Setup-<version>.exe` | NSIS installer |
| `Al-Alaa-POS-Portable-<version>.exe` | Portable executable (no installation) |
| `win-unpacked/` | Unpacked application folder |

### Installer configuration

- Architecture: Windows x64.
- Lets the user choose the installation directory.
- Creates Desktop and Start Menu shortcuts ("Al-Alaa POS").
- Fully offline: the SQLite WebAssembly engine (`sql-wasm.wasm`) is bundled as an extra resource.
