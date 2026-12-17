# MAITYO Local

**An open-source, on-device desktop assistant for working with text in one window at a time.** Pick a paragraph, review an edit and save the approved text as Word, PowerPoint, Excel, PDF and Markdown in one ZIP. No account or API key is required.

[Build from source](docs/BUILD.md) · [Try a real example](docs/EXAMPLE.md) · [Offline use and privacy](docs/FAQ.md) · [Test results](docs/REVIEW.md) · [Contribute](CONTRIBUTING.md)

![MAITYO Local: one brief, five files, on your computer.](docs/one-brief.png)

**Developer preview 0.2.0-preview.1 by [Ilma Labs](https://github.com/ilmalabs).** Source only. Tested on Apple Silicon. Windows 11 x64 is a cross-built target awaiting [on-device validation](docs/WINDOWS.md). No signed installers, unattended control or paid MAITYO services are included.

## Try it on your computer

Use Node 22.22 or later, pnpm 11.29.0 and the [native build prerequisites](docs/BUILD.md). Setup downloads dependencies and an English speech pack. A writing model is optional.

```sh
git clone https://github.com/ilmalabs/maityo-local.git
cd maityo-local
pnpm install --frozen-lockfile --ignore-scripts
node node_modules/electron/install.js
node scripts/voice-pack.mjs
node scripts/native.mjs
node --test tests/*.test.mjs
pnpm start
```

## A one-minute demo

Open **Practice**, choose **Show numbers**, then pick the paragraph about the coastal edition. Choose **Shorten it**. The proposed edit keeps *June 8*, *$24* and *a pocket map*. Check the two versions before clicking **Apply once**. Choose **Make a file → All → Save ZIP**. This exercise uses built-in editing rules and needs no writing model, microphone, screen access or control of another app.

![Practice desk showing the original paragraph, the shorter version, Cancel and Apply once.](docs/practice-review.png)

The [walkthrough and text transcript](docs/EXAMPLE.md) include the actual output and a checklist for all five formats. The active window and the system tray give you ways to stop. A local language model can propose other wording; it cannot approve an action.

## Other things to try

1. Open the app. Click **Practice**. No Accessibility, Screen Recording or microphone permission is required for typed practice.
2. Type “Show the first paragraph”, “Shorten it”, then “No, the other one”. The highlight should move. Until you select **Apply once**, the text will not change. Try **Undo edit**.
3. Choose **Make a file**, **All**, then **Save ZIP**. A single, reviewed brief becomes an editable Word document, slide deck, tracker, printable PDF and Markdown file. The built-in templates reuse your text. They don't silently generate five different versions.
4. Open **Models** for a hardware recommendation. The app asks before downloading weights. With a writing model installed, use **Draft locally** to propose a revision, then **Use draft** or **Keep notes**. Compare names, dates, quantities and meaning. A numeric difference warning is not a fact checker.
5. Use **Link window** and choose a disposable, non-sensitive document. Try “List controls”, say a number or select a label, “Circle Bold”, “Add a note: Start here”, then “Clear”. “Press it” proposes an allowed operation; it never authorizes it. Unsupported actions stay manual.
6. Paste “Shorten this: A very small studio opens on June 8.” Try “Uppercase it”, expand **Compare original**, then type “Make a PDF”. Revisions of a displayed answer are drafts, not permission to edit an application. The previous version is available for comparison until you move on.
7. Voice is optional. Wait for **Listening**, then speak one short English command at a time. For “What's under my pointer?”, leave the pointer over the linked window. Select text first to rewrite it. “Explain this window” sends a bounded set of labels and selected text to the local model, not a screenshot or every field. Expand the evidence to see its source.

| Action | Mac | Windows |
| --- | --- | --- |
| Open or collapse to the draggable orb | Cmd + Shift + Space | Ctrl + Shift + Space |
| Stop and disconnect, when registered | Cmd + Shift + . | Ctrl + Shift + . |
| Toggle microphone inside the panel | Cmd + D | Ctrl + D |
| Stop from the focused panel | Esc twice within one second | Esc twice within one second |
| Submit / add a line in the command box | Return / Shift + Return | Enter / Shift + Enter |

The tray menu can reopen, stop or quit. Collapsing, hiding, locking or suspending ends the session. Stop cannot undo a change already delivered to another app. Voice is fallible: use the visible Stop button or a keyboard shortcut if it misses a command.

## Shortcuts and workflows

- **Compact bar** keeps the command box within reach. It expands for guidance and review. It is different from the floating orb, which disconnects the window and stops capture.
- **Show numbers** places up to 32 badges. “Two” points; “click two” requests a review, not a click. Numbers expire after 20 seconds and cannot be reused after the target changes. **Clear numbers** dismisses them. OCR-only text can be pointed out but never clicked.
- Try **Zoom in**, **Go back** or **Next tab** where a corresponding accessible control is visible. These commands do not send global shortcuts. After an approved and verified scroll, **A bit more** within 15 seconds proposes a shorter step in the same direction. Every step still requires confirmation.
- Open **Workflows** or say **Show workflows**. Select one short passage in the linked window, or use Practice. **Quick edit** and **Brief pack** do not need a model. **Slide outline** and **Action list** need a downloaded writer. Use **Customize** or **+ New** to save up to 24 named recipes of 1–5 steps each. Say “Run workflow Weekly update” for a recipe called Weekly update. No scripts, shell commands, automatic saves or unattended clicks. Review the output; a changed-number warning is not a fact checker.

## Voice and optional vision

From **Preferences → Voice & vision**:

1. Built-in **English commands** work immediately. The optional **Whisper Base** download (161 MB) adds multilingual, editable transcription and **Enhanced English**. Choose a language if auto-detection struggles with short phrases. Most Whisper input waits in the command box for review; Stop and a small set of display commands can run directly. The interface and most commands are English. Enhanced English can use a second pass on uncertain shortcuts. Pause after a short phrase. Continuous speech over 20 seconds is discarded.
2. **Window vision** is optional. Linking a window does not share its pixels. **Start live reading** separately enables built-in English OCR. No external vision service is required for it. **End view** stops images and any attached caption mic; **Stop** disconnects the window as well.
3. For optional image questions or live captions, see [local extensions](docs/EXTENSIONS.md) first. Only enable an installation you trust. Neither service comes bundled. The app does not install a visual model behind your back, and the writing model alone cannot see your screen.

## Installation and privacy

- **Mac:** macOS 14 or later on Apple Silicon. The local archive has an ad-hoc signature only. It is not notarized. Prefer building from reviewed source for external testing. Don't disable Gatekeeper.
- **Windows:** target Windows 11 x64 with .NET Framework 4.8 or later. Extract the full folder and keep the executable with its resources. This is an unsigned, cross-built preview, not a tested Windows installer. Do not run it elevated.
- Microphone, window control and optional live reading are separate. macOS may require granting Accessibility for the relevant app or helper, plus Screen Recording only if you start live reading. Only grant what you actually use. Windows uses UI Automation on ordinary windows. Avoid accounts, passwords, financial apps and confidential windows. Detection can miss protected content.
- Built-in speech and OCR run locally. There is no app conversation log or cloud inference fallback. After separate consent, a local extension may receive images or audio and has its own data handling. Notes, appearance, saved workflow names and steps, models, OS-managed app data and exports can persist. **Writing preferences and workflow definitions are plain text.** Leave secrets out. Chat and draft text remain in process memory until replaced or quit. This is not a forensic erasure guarantee.
- Data directory: macOS `~/Library/Application Support/MAITYO Local`, Windows `%APPDATA%\MAITYO Local`. Weights are under `models`. Switch to Built-in only and quit before manually removing a model you no longer want. An invalid checksum blocks model loading.
- **Open in MAITYO** is optional and online. After a separate confirmation it copies the displayed draft and opens the website in your browser. You choose whether and where to paste. Clipboard synchronization is controlled by your OS. No account is linked or charged by the desktop app. No background sync, public upload, or automatic cloud handoff.

## Model selection

The app uses physical memory, free disk and a conservative accelerator check. Minimum RAM in GiB; file sizes in decimal GB. Windows GPU detection is a candidate, not a VRAM guarantee. Leave room for other apps.

| Tier | Weights | RAM | Download |
| --- | --- | ---: | ---: |
| Pocket | Qwen 3.5 0.8B | 5 | 0.53 GB |
| Light | Qwen 3.5 2B | 8 | 1.28 GB |
| Daily | Qwen 3.5 4B | 14 | 2.74 GB |
| Studio | Qwen 3.5 9B | 22 | 5.68 GB |
| Max | Qwen 3.8 27B | 46 | 16.56 GB |

The recommendation tops out at 9B for Apple Silicon, 4B for a Windows NVIDIA/AMD Vulkan candidate, and 2B for CPU-first machines. The 27B option is manual and untested. A new installation needs the exact weight size plus 2 GiB free. Weights are not included in the app ZIP. Download, digest check, cancellation and retry are built in; if the connection drops, the current download tries to resume up to twice. The host must return the exact requested range. A manual retry after cancellation or quitting starts over. See [the pinned catalog](src/catalog.json) and [notices](THIRD_PARTY.md).

## When you want an online workspace

[MAITYO on the web](https://maityo.com/) is a separate hosted product for documents, presentations, spreadsheets, websites, apps and media. You do not need it to run MAITYO Local.

To continue a draft online, choose **Open in MAITYO** and review the prompt. Once confirmed, the app copies the displayed text to your clipboard and opens the website. You choose the workspace and paste it yourself. It does not upload the linked window, send your draft automatically or sync the files. Your device's clipboard settings may allow cross-device sync. [Read the handoff code](src/application.mjs).

## Build and test

See [BUILD.md](docs/BUILD.md) for clean setup and [REVIEW.md](docs/REVIEW.md) for test evidence, benchmarks and limitations. [Product comparison and engineering decisions](docs/RESEARCH.md).

Original code: MIT. See [LICENSE](LICENSE) and [third-party scope and marks](THIRD_PARTY.md). Forks should replace the brand artwork.
