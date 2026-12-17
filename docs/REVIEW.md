# MAITYO Local · 0.2.0-preview.1

**17 December 2026 · [Signed testing preview](RELEASE.md).** The Mac and Windows installers are available. Native testing has been on Apple silicon only. This is an independent local companion, not a drop-in replacement for Skydive or an unattended agent. No cloud account is needed.

The clean source suite passed 66 tests. We compared anonymous downloads against the release hashes. Signing and notarization establish provenance, not a guarantee of safety or compatibility. The earlier evidence below describes the development builds that preceded the installer checks.

## 17 December 2026 · Source preview recheck

The source preview adds session and file-safety tests. The Mac smoke run used an isolated profile, a synthetic window and no writing model. It exercised selection, OCR, duplicate approvals, protected controls, cancel, undo and the five local export formats. No real microphone or private document was used. The first repackaged run timed out on its initial permission probe; the retry passed. Read-only status queries now get the same 15 seconds as window listings. The 4.8-second action timeout is unchanged. These checks do not certify a signed installer or substitute for an independent security review.

## Evidence from the 16 December build cycle

| Check | What happened |
| --- | --- |
| Automated tests | 59 passed, zero skipped. Includes single-use approval, stopped/stale edits, protected controls, label versus instruction handling, model sizing, transfer integrity, number expiry, scroll repeat, recipe validation, voice segments, frame refresh, service isolation, draft stream offsets, numeric changes and document structures. Full and production pnpm advisory checks reported zero known vulnerabilities after scoped dependency upgrades. This is not a security certification. |
| Machine | Apple Silicon M5 Max, 64 GiB, macOS 26.7.3. Qwen 3.5 9B Q4_K_M, 5,680,522,464 bytes. Matched pinned SHA-256. A direct inference check reported Metal. |
| Scope | The 0.2 Mac application code and bundled dependencies ran from the packaged ASAR inside Electron's QA host. The existing running desktop session was left alone. This is not a new notarized-install or first-launch test. |
| Mac UI harness | In separate QA profiles, tested with the installed model and with no writing model. Practiced correction, one-use review, interrupt, undo, light theme, model settings, direct local draft comparison and file creation. Tested the packaged code from ASAR as well as the development path. See [BUILD.md](BUILD.md) for the distinction. |
| Local writing | The packaged 9B model path answered the fictional date question in 10.1 seconds including weight verification and cold initialization. Development runs ranged from 6.3 to 23.1 seconds. These are observations, not a latency guarantee. A model-assisted outline retained 64 pages, June 8 and $24. The app opened the slide editor for review without saving. The document UI preserved notes through cancel, review, accept and restore. |
| Workflows | A custom recipe was created and run. Quick edit was canceled without touching its source, Brief pack opened a ZIP proposal and the local model wrote a slide outline. An earlier test exposed a false warning for generated slide numbering. Only whole, consecutive generated labels are now stripped. Numeric checks are review cues, not factual validation. |
| Native Mac fixture | The app found a disposable window by process and unique title, read “Market Report” from capture, stopped the stream, highlighted and annotated a control, refused Send, toggled Bold after approval, denied replay, rejected a changed target, verified a selected text edit and refused a window with a password field. This does not validate every app's accessibility implementation. |
| Selection reliability | One run saw unexpected text in the original foreground test fixture. Root cause was not proven. The test now uses a background window, ignores ordinary keys and checks exact content before selection, before approval and after application. Three consecutive isolated reruns passed, followed by a full packaged-code pass. |
| Optional vision | A real disposable-window screenshot reached a simulated Ollama responder; a loopback WebSocket fixture received checked JPEGs and synthetic mono audio in 64,000-byte seconds. Both returned text including “Click Bold”. Nothing clicked or queued. Ending the view closed the stream, cleared the current image and stopped the synthetic mic. **No real Qwen3-VL or MiniCPM inference was tested.** |
| Exports | Generated a synthetic Field Notes DOCX, XLSX, PPTX, PDF, Markdown and ZIP. Inspected archive integrity, Office XML, source text, PDF signature, and all five ZIP members. The save dialog is stubbed in QA. Not a visual certification in Microsoft Office or Apple iWork. |
| Packaging | Built arm64 macOS and x64 Windows. Compared every shipped application source file to the working copy, checked binary architecture, speech hashes, required runtime files, executable fuses and notices. Ad-hoc Mac signing passed deep strict validation. Windows includes CPU and Vulkan bindings, but the executable has not run on Windows. |
| Clean setup | Extracted source into a separate temporary folder, installed the frozen lockfile with scripts disabled using the local package cache, installed Electron, compiled the Mac helper and fixture, re-validated cached speech resources, and ran the no-writer GUI test. The build used caches; it was not an empty-cache internet install. |

## Speech: what the numbers mean

Synthetic macOS voices Samantha, Daniel and Rishi; English, mono 16 kHz. No real microphone or human recordings. These sets were used in development. They are not an independent accuracy benchmark. Intent agreement counts the recognized command, not automatic execution: a recognized command can still require review.

| Set | Built-in intent | Enhanced intent | Built-in verbatim | Enhanced verbatim |
| --- | ---: | ---: | ---: | ---: |
| First | 22 / 24 | 24 / 24 | 18 / 24 | 18 / 24 |
| Additional, including 24 neutral | 20 / 24 | 23 / 24 | 40 / 48 | 19 / 48 |
| Shortcuts | 19 / 36 | 32 / 36 | 14 / 36 | 12 / 36 |
| Total commands | 61 / 84 | 79 / 84 | | |

Both modes recognized 6/6 Stop samples and produced no command from the 24 neutral examples. Enhanced English is optional and needs the Whisper pack. Verbatim comparison counts changes in capitalization and punctuation. A synthetic multilingual “show numbers” probe mapped 3/7 correctly (Spanish, French, Japanese); German and Korean attempts missed. Do not promise reliable multilingual control. Use transcription review and typed commands as a fallback.

The strict first-set verbatim test returns nonzero. Examples of misses include “scroll up”, “click bold”, and “make a spreadsheet”. An unrecognized phrase is not permission to click. The first partial transcript appeared after about 0.82–0.85 seconds of supplied audio on average, not a wall-clock response benchmark. A separate Web Audio exercise routed generated samples through the real audio worklet, reached an edit review, stopped by voice and verified the track had ended without applying the edit. Use the visible Stop button or keyboard as a fallback.

## Before calling the preview stable

1. Run the [Windows checklist](WINDOWS.md) in a normal logged-in session on x64 hardware. Verify scaling, UI Automation, media, low-memory handling and CPU fallback. Do not rely on cross-compilation as an acceptance test.
2. Test physical mics with real accents, background voices and speaker feedback. Recheck real apps, revoking permissions, lock/suspend, multiple monitors, battery use and low-memory pressure. Benchmark the other model tiers before making performance claims.
3. Inspect all data flows under network isolation and capture traffic in a controlled test. This is not an independent privacy or security audit. Model downloads and a user-triggered browser handoff require a connection. Test the optional vision extensions on real local servers and validate service logging, retention, permissions and performance before advertising them.
4. Recheck licenses, native helpers, permissions, publisher identity and the update path. Repeat the [installer checks](RELEASE.md) on clean computers. Don't bypass system warnings.
5. Keep connected MAITYO a separate opt-in product path. This preview has only a confirmed copy and browser handoff, not authentication, paid entitlements, direct upload or billing.
