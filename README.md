# Pathwise

Learn at your own pace. Grow with every problem.

A browser-only SEC101 practice workspace for first-year BCA students. Its 85 original questions follow the supplied **Problem Solving using C with Lab** syllabus.

## Run locally

Use Node.js 22.18 or later.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

With a C compiler installed, run `node --experimental-transform-types tests/check-references.mjs <compiler>` to compile the reference bank and verify its sample output and file fixtures. Pass the path to a GCC, Clang, or Zig executable.

## Deploy on Vercel

Import this directory as a Vite project. Use `npm run build` and the `dist` output directory. The included `vercel.json` sends SPA deep links such as `/practice/C-001` to the app. The deployment needs no environment variables.

## How practice works

Multiple choice, output predictions, and fill-in-the-blank exercises are evaluated locally. Code drafts are saved locally and use a guided manual self-check. The two reference tabs use portable C99. In Dev-C++, save the source with a `.c` extension and compile in C mode. File exercises use local fixtures described in their prompts.

Progress stays in the current browser. Settings provides JSON export and validated merge or replacement. Merge deduplicates submitted attempts, preserves bookmarked questions from either backup, and compares draft edits independently of other question activity. Existing version 1 backups and saved browser progress remain compatible. The course and its units live in `src/data/course.ts`. Exercises are split into five unit files and share the data model in `src/data/questions/model.ts`.
