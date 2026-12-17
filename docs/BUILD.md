# Build the MAITYO Local preview

Run these commands from the extracted **maityo-local** directory, not its parent. The reference build uses Node 22.22.3 and pnpm 11.29.0. Use an ordinary user account. The Mac build needs a current Apple Silicon Mac with Xcode Command Line Tools, Swift and macOS 14+. Windows x64 requires the .NET SDK during the build and .NET Framework 4.8 at runtime. The native project targets net48 and restores pinned reference assemblies from NuGet. No server, browser extension, Python, API key, or MAITYO login is required.

## Development

```sh
pnpm install --frozen-lockfile --ignore-scripts
node node_modules/electron/install.js
node scripts/voice-pack.mjs
node scripts/native.mjs
node --test tests/*.test.mjs
pnpm start
```

Run all pnpm steps with the same package store and permissions. The install command skips dependency lifecycle hooks. The next command installs the pinned Electron runtime for your host. The voice step downloads and checks the English recognition model and builds the speech vocabulary in `.cache/voice`. The native command selects the host bridge. Network access is needed to fetch initial dependencies and models, not for local commands. These steps do not install a writing model. Click **Models** to review the recommended tier, file size and hardware fit before downloading one. Keep native packages and the hoisted layout as pinned in the workspace configuration.

## Checks

```sh
node scripts/fixture-build.mjs
pnpm run test:ui --no-model --require-native
```

Run in an interactive desktop session on the target OS. This opens an isolated test profile and disposable window. It uses Accessibility (Mac) or UI Automation (Windows); real input is exercised only in the test window. Allow Accessibility on the Mac only if you understand and trust the build. Screen access is separate. Pass `--require-live` in addition to `--require-native` to fail instead of skipping when capture is unavailable. When capture works, the test uses the fixture's real pixels, a synthetic audio source, simulated Ollama replies and a simulated Studio service on a temporary loopback port. No model is needed for these checks. Do not switch windows or type during the automated exercise. Screenshots and synthetic exports go to `evidence/preview-2/`. Check stage output for skips or failures. This harness does not test a physical mic.

Optional real inference test, with a separate 533 MB Pocket download in `.cache/qa-models`:

```sh
node scripts/model-check.mjs --download
pnpm run test:ui --require-model --require-native
```

Use `--installed-model` in place of `--require-model` to read the recommended model already installed by the normal app. This does not read your writing preferences. Use `--packed` after packaging to exercise the archive's application code, native bridge, and resources inside a development Electron test process. This is not a substitute for opening the distributed executable.

On macOS with the Samantha, Daniel and Rishi system voices and ffmpeg available:

```sh
node scripts/speech-check.mjs --extended
node scripts/speech-check.mjs --extended --holdout
node scripts/speech-check.mjs --extended --shortcuts
node scripts/voice-eval.mjs
node scripts/voice-eval.mjs --holdout
node scripts/voice-eval.mjs --shortcuts
pnpm run test:ui --no-model --voice --require-native
```

Run each command separately. The speech-check commands create the audio and report a nonzero exit for **any** nonverbatim transcript. Record mismatches; the command-level checks are a separate metric. The last command feeds synthetic samples through the audio path. Do not confuse this with a live microphone or false-positive test in an actual office.

Optional: after installing Whisper from Voice & vision, replace `/absolute/path/to/whisper-base` below with the directory containing the three files. Use the same flags with `--holdout` or without a set flag for the other examples. The language check needs installed system voices for each language.

```sh
node scripts/whisper-check.mjs "/absolute/path/to/whisper-base" --languages
node scripts/voice-eval.mjs --shortcuts "--whisper=/absolute/path/to/whisper-base" --enhanced
pnpm run test:ui --installed-model --voice "--whisper=/absolute/path/to/whisper-base" --require-native --require-live
```

## Packages

```sh
pnpm run build:mac
node scripts/verify.mjs mac
```

or, with the Windows helper built:

```sh
node scripts/native.mjs win
pnpm run build:win
node scripts/verify.mjs win
```

Use `MAITYO_BUILD_DOTNET` for a non-default SDK executable if needed. For cross-building the Windows helper and fixture on Mac, use the explicit win command above and `node scripts/fixture-build.mjs --win`. Test the resulting program on a real Windows machine. Optionally set `MAITYO_ELECTRON_DIST` to a local directory with the two original Electron ZIPs named for their version and architecture. The build checks those files against the installed Electron package's checksums.

Outputs are `out/0.2.0-preview.1/mac/mac-arm64/MAITYO Local.app` and `out/0.2.0-preview.1/win/win-unpacked/MAITYO Local.exe`. The latter requires the entire unpacked directory. Both packages include English speech and OCR resources; neither contains Whisper, writing or vision weights or user settings.

To assemble only the open-source candidate, use `node scripts/release.mjs --source-only`. To assemble both built targets together on a Mac, run `node scripts/release.mjs` and, from `out/0.2.0-preview.1/release`, run `shasum -a 256 -c SHA256SUMS`. Keep the hashes with that particular build. Archives are not expected to be byte-identical across builds. The script never publishes, notarizes, uploads, or issues a trusted signature. Do not present these development builds as authenticated downloads.
