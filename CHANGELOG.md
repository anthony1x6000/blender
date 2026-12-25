# Changelog

All notable changes to this project are documented in this file.

## Unreleased

- Raise the `blender_status` and analysis runtime probe timeout cap from 15 s to 60 s (still bounded by `timeoutMs` / `helperTimeoutMs`) so cold starts no longer falsely report `available: false`.
- Fold the Python version check into the single analysis runtime probe instead of spawning Python twice, report `Analysis Python timed out` for analysis probe timeouts, and guard missing `exec.signal` in `blender_status`.

## 0.2.5 - 2026-12-14

- Make this fork the canonical install source: document installing from `github:anthony1x6000/blender#main` (the fork's default branch), point `package.json` repository/homepage/bugs at the fork, and warn that the npm `dsh-blender` tarball is published by the upstream project and lacks fork fixes.
- Translate the Chinese README to English: merge its unique configuration, security-boundary, headless-verification, and validation sections into `README.md` and remove `README.zh-CN.md`. Intentional Unicode workspace-path fixtures in the helper tests are unchanged.
- Update for the latest DeepSeek Harness release (`0.3.0-rc.2`), keeping `0.2.2-rc.5` support: widen `@deepseek-ai/dsh-tools` and `@deepseek-ai/schemastery` peers, bump devDependencies to `0.3.0-rc.2` / `3.20.0`, raise the Node floor to the `0.3.0-rc.2` requirement (`^24.22.3 || >=26.13.1`), and run CI on Node 26. No `index.js` API changes were needed; `0.2.2-rc.5` install/start is verified in a live profile, while a full disposable-Profile smoke on `0.3.0-rc.2` remains pending (recorded as `unknown`).
- Update the test harnesses for current DSH APIs: the regression test asserts the compiled root `required` array from `defineTool`, and the Profile smoke uses batch tool execution and `getAll()` when `schemas()` is absent.
- `blender_helper_run` accepts `arguments` delivered as a JSON object string, which some providers send for untyped object parameters; malformed strings fail with a clear message.

## 0.2.4 - 2026-10-24

- Fix Unicode workspace/input/output paths in all OpenCV-based helpers by reading and writing image bytes through NumPy instead of OpenCV's filename APIs (#12).
- Run Python helpers in UTF-8 mode and explicitly encode their stdout/stderr as UTF-8 so Windows locale settings do not corrupt diagnostics.
- Exercise Chinese, accented, and emoji workspace paths, template analysis, mask output/re-read, and existing helper families; add Windows and Linux CI coverage.

## 0.2.3 - 2026-10-12

- Declare exact compatibility with DSH `0.2.0-rc.2`, `0.2.1-alpha.1`, and `0.2.1-alpha.2`, with disposable-Profile install/start/uninstall evidence; rollback remains unverified.
- Accept the current DSH Tools and Schemastery prerelease peer versions while continuing to reuse the host runtime as optional peers.
- Align the Node.js requirement with the current DSH CLI (`>=22.12.0`) and update both installation guides.
- Add a reproducible DSH Profile smoke check covering real tool dispatch, skills, analysis setup, modeling, preview, export/re-import, workspace path guards, and uninstall cleanup.

## 0.2.2 - 2026-09-16

- Clean up temporary directories and partially written payloads when Blender call preparation fails, including JSON serialization and file write errors (#7, #8).
- Add regression coverage for payload serialization and partial-write failures.

## 0.2.1 - 2026-08-14

- Declare DeepSeek Harness runtime packages as peer dependencies so profile installs reuse the host runtime without duplicate dependency trees or peer warnings.
- Normalize the published `dsh-blender-setup` binary path and polish public package metadata.

## 0.2.0 - 2026-08-14

- Register the complete 30-skill Blender capability stack in DeepSeek Harness.
- Expand the runtime to 13 workspace-scoped Blender tools for inspection, import, Python execution, preview, rendering, export, and validation.
- Expose all 26 upstream deterministic helpers through a strict catalog and runner; 23 modeling helpers are enabled by default and 3 maintenance helpers remain opt-in.
- Add an isolated Python analysis environment with OpenCV, NumPy, Pillow, and SciPy plus the `dsh-blender-setup` command.
- Add real Blender, helper, package, and dsh session integration validation.

## 0.1.0 - 2026-08-14

- Initial DeepSeek Harness Blender plugin with the top-level modeling skill and basic status, scene inspection, Python, render, and export tools.
