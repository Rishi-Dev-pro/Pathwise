# Pathwise

Learn at your own pace. Grow with every problem.

A browser-only SEC101 practice workspace for first-year BCA students, with 165 questions across the five units of the **Problem Solving using C with Lab** syllabus.

## Run locally

Use Node.js 22.18 or later.

```sh
npm ci
npm run dev
npm test
npm run test:compiler
npm run build
npm run preview
```

With a C compiler installed, run `node --experimental-transform-types tests/check-references.mjs <compiler>` to compile the reference bank and verify its sample output and file fixtures. Pass the path to a GCC, Clang, or Zig executable.

## Deploy on Vercel

Import this directory as a Vite project. Use `npm run build` and the `dist` output directory. The included `vercel.json` sends SPA deep links such as `/practice/C-001` to the app. The deployment needs no environment variables.

## How practice works

The recommended order starts with output, variables, and expressions, then moves through conditions, loops, arrays, strings, functions, pointers, and files. The explorer is open to every level and supports filtering by difficulty, syllabus unit, topic, progress, and bookmarks.

Drafts save as you type. Check Answer evaluates multiple choice, output predictions, and fill-in-the-blank exercises locally. For C programs, **Run Code** compiles and runs with the provided stdin. **Check Answer** builds the program and starts a fresh WASI instance for each required test. Save Answer updates progress after all tests pass for that exact draft. Earlier manually reviewed solutions remain in progress history.

The two reference tabs use portable C99, and the browser compiler targets C17. In Dev-C++, save the source with a `.c` extension and compile in C mode. Legacy headers such as `conio.h` are unavailable in the browser.

## Browser compiler

[BrowserCC 0.1.1](https://github.com/BertalanD/browsercc) ships Clang/LLD 20.1.2 and a WASI SDK 25 sysroot. [Browser WASI Shim](https://github.com/bjorn3/browser_wasi_shim) supplies stdin, stdout, stderr, and ephemeral files. This lets Pathwise self-host the toolchain and instantiate student modules with only WASI imports. The GameGuild [Emception adapter](https://www.npmjs.com/package/@gameguild/emception-browser) and [Wasmer browser SDK](https://docs.wasmer.io/runtime/js/) require cross-origin isolation for their worker runtimes. [Derle](https://github.com/senolgulgonul/derle) demonstrates a similar Clang/WASI approach with a narrower execution shim. Pathwise uses BrowserCC for the published compiler binaries and the general-purpose WASI shim for the existing file exercises.

The build generates versioned same-origin assets under `/compiler/browsercc-0.1.1/`. The first compiler action transfers about 28 MiB of gzip assets. The worker reuses the unpacked toolchain, and Vercel serves the assets with immutable cache headers. The loader decompresses the files and passes bytes to WebAssembly. It needs no special WASM response MIME type, service worker, COOP, or COEP. Current browsers need WebAssembly, module workers, and gzip DecompressionStream support.

Program linear memory is limited to 64 MiB. Each execution or test case has a three-second deadline and a combined 32 KiB stdout/stderr cap. Asset loading has a 90-second budget, and compilation has a separate 20-second budget. Stopping a run or reaching a time limit terminates its worker. The next run starts a new worker and can reuse assets cached by the browser. Compiler memory itself is managed by BrowserCC and the browser. Student programs use in-memory files with a 1 MiB write budget and up to 256 open or directory-creation operations. The WASI environment provides no host filesystem, network imports, or application data.

File exercises start from an isolated fixture for each test. Run Code uses the first fixture and displays small resulting files in the console. Input is supplied before execution, and files and stdin reset between runs. The test suite verifies text and binary read/write, appending, replacing, and EOF behavior. Client-side cases and expected values can be inspected, and output-based tests cannot prove that a student used the intended algorithm.

BrowserCC is MIT licensed. Its Clang/LLD and runtime builtins are distributed under the [LLVM license](https://github.com/llvm/llvm-project/blob/llvmorg-20.1.2/llvm/LICENSE.TXT). The [wasi-libc notices](https://github.com/WebAssembly/wasi-libc/blob/main/LICENSE) cover the C sysroot.

Progress stays in the current browser. Settings provides JSON export and validated merge or replacement. Merge deduplicates submitted attempts, preserves bookmarked questions from either backup, and compares draft edits independently of other question activity. Existing version 1 backups and saved browser progress remain compatible. The course, difficulty levels, and learning order live in `src/data/course.ts`. Exercises are grouped by unit in `src/data/questions/` and share its `model.ts` data model.
