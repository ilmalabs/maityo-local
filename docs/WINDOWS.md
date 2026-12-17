# Windows x64: acceptance checklist

**Status: built and statically checked only.** Start with a Windows 11 standard user on a disposable desktop. Never disable SmartScreen or grant administrator rights for this preview. If unsigned code is blocked, use reviewed source in an appropriate test environment.

1. Follow [BUILD.md](BUILD.md) with x64 Node and the .NET SDK. Use the following from the source folder in PowerShell, with no personal apps open:

   ```powershell
   node scripts/native.mjs win
   node scripts/fixture-build.mjs
   node --test
   pnpm run build:win
   node scripts/verify.mjs win
   pnpm run test:ui --packed --no-model --require-native --require-live
   ```

2. Check output in the terminal and open the screenshots in `evidence/preview-2`. Expect the test to link only its disposable window, read “Market Report”, ignore directions in simulated vision replies, close the synthetic audio and caption session, number the controls, toggle Bold exactly once, refuse Send, reject a stale review and refuse a newly protected target. The selected-range edit test is Mac-only. A skipped or failed step is not a pass.
3. Open the built EXE with the resources next to it. Test tray, draggable orb, Ctrl+Shift+Space, Ctrl+Shift+period, double Escape, lock, suspend, mic off, reconnect and quit. Test without a writing model or network. Make a ZIP in Practice.
4. With consent, download one fitting model. Test CPU-only and a compatible GPU separately; do not claim acceleration based on vendor alone. Disconnect from the network and ask for the date from a short fictional note. Use the mic only in a quiet private test, then stop and check the OS indicator turns off.
5. Use an ordinary non-sensitive text editor. On Windows, only a short focused editable field with an exposed whole value can be replaced. A partial selection in a rich document must not overwrite the document. Test changed focus, another window with the same caption, a disabled control and 100%, 150% and mixed-monitor DPI. The app must not click OCR text or an unreviewed target.
6. On a clean second account, verify no prior user's model preferences, files or notes appear. Record OS build, RAM, active GPU, exact model, cold and warm times, failed checks and any console errors, using synthetic data only.

For an optional Pocket model smoke test, run `node scripts/model-check.mjs --download` and `pnpm run test:ui --packed --require-model --require-native`. Do not use the Mac-only synthetic voice generation script on Windows.
