# MAITYO Local

**An open-source, on-device desktop assistant for working with text in one window at a time.** Pick a paragraph, review an edit and save the approved text as Word, PowerPoint, Excel, PDF and Markdown in one ZIP. No account or API key is required.

**[Download for Mac · Apple silicon](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-mac-arm64.dmg)**　 **[Windows x64 · testing preview](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-setup-x64.exe)**　 [Source ZIP](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-source.zip)　 [Checksums](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/SHA256SUMS.txt)

[0.2.0-preview.1](https://github.com/ilmalabs/maityo-local/releases/tag/v0.2.0-preview.1) · macOS 14+ and Windows 11 x64 · [Ilma Labs](https://ilmalabs.com/) · [MAITYO online](https://maityo.com/?utm_source=github&utm_medium=readme&utm_campaign=local)

The Mac app and DMG are signed and notarized. The Windows installer is signed, but has not yet been run on a Windows PC. [Verify your download](docs/RELEASE.md) · [Windows checklist](docs/WINDOWS.md)

https://github.com/user-attachments/assets/bc65be15-b5c9-4737-8337-ac553e884d5e

[Watch the 24-second demo](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-24s.mp4) · [Vertical video](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-24s-vertical.mp4) · [Transcript & credits](docs/EXAMPLE.md) · [Animated preview](docs/preview.gif)

[Build from source](docs/BUILD.md) · [Offline use and privacy](docs/FAQ.md) · [Test results](docs/REVIEW.md) · [Contribute](CONTRIBUTING.md)

### Guides in 20 languages

[English](docs/guide-en.md) · [한국어](docs/guide-ko.md) · [日本語](docs/guide-ja.md) · [简体中文](docs/guide-zh-cn.md) · [繁體中文](docs/guide-zh-tw.md) · [Español](docs/guide-es.md) · [Français](docs/guide-fr.md) · [Deutsch](docs/guide-de.md) · [Português](docs/guide-pt-br.md) · [हिन्दी](docs/guide-hi.md) · [العربية](docs/guide-ar.md) · [Bahasa Indonesia](docs/guide-id.md) · [Tiếng Việt](docs/guide-vi.md) · [Русский](docs/guide-ru.md) · [Italiano](docs/guide-it.md) · [Nederlands](docs/guide-nl.md) · [Türkçe](docs/guide-tr.md) · [Polski](docs/guide-pl.md) · [বাংলা](docs/guide-bn.md) · [ไทย](docs/guide-th.md)

The guides are translated. This preview’s interface and commands are in English. [Web sign-in](https://maityo.com/?auth=login) is optional and separate from this app.

## When is an offline assistant a better fit?

Imagine a launch date changes while you're on a flight. Edit the paragraph once and make the new memo, slides, tracker, PDF and Markdown together. After setup, these exports use local templates, with no sign-in, API key, internet connection or writing model. You still review the facts. Setup and optional model downloads require a connection.

### MAITYO Local vs OpenAI Skydive, Claude Cowork and Google Gemini

| Tool | Choose it for | How you work |
| --- | --- | --- |
| **[MAITYO Local](docs/EXAMPLE.md)** | Reviewing a short brief offline and exporting five matching files. | Try Practice without desktop access. Link one supported window for reviewed actions. Inspect or change the MIT-licensed code. |
| [OpenAI Skydive](https://help.openai.com/en/articles/20001745-using-skydive-on-your-mac) | Real-time guidance while you work on a Mac. | Ask ChatGPT by voice or text to point out a control or carry out a task, subject to your permissions. |
| [Anthropic Claude Cowork](https://support.claude.com/en/articles/14128542-let-claude-use-your-computer-in-cowork) | Delegating multi-step desktop work across supported apps. | Give Claude access to selected apps. Its computer-use feature can use screenshots to navigate. |
| [Google Gemini](https://support.google.com/gemini/answer/18956635?hl=en) | Working across Mac apps and [creating files in Gemini chats](https://support.google.com/gemini/answer/13275745?hl=en). | Grant access to the apps where Gemini should navigate menus, click, type and scroll. |

Workflow comparison based on product guides reviewed 17 December 2026. Not a speed or security benchmark. MAITYO Local is independent of OpenAI, Anthropic and Google. [Limits and safety model](docs/RESEARCH.md) · [What stays on this computer?](docs/FAQ.md)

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

- **Mac:** macOS 14 or later on Apple silicon. Open the [notarized DMG](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-mac-arm64.dmg) and drag MAITYO Local to Applications. The separate development script only signs ad hoc. Keep Gatekeeper enabled.
- **Windows:** Windows 11 x64 with .NET Framework 4.8 or later. The [signed setup EXE](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-setup-x64.exe) targets a standard account. Only static checks have been completed; [validation on Windows](docs/WINDOWS.md) is pending. Do not run elevated or bypass SmartScreen.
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

[MAITYO on the web](https://maityo.com/) is a separate hosted product for documents, presentations, spreadsheets, websites, apps and media. You do not need it to run MAITYO Local. [Sign in to MAITYO](https://maityo.com/?auth=login) in your browser. This preview has no in-app login or stored MAITYO session.

To continue a draft online, choose **Open in MAITYO** and review the prompt. Once confirmed, the app copies the displayed text to your clipboard and opens the website. You choose the workspace and paste it yourself. It does not upload the linked window, send your draft automatically or sync the files. Your device's clipboard settings may allow cross-device sync. [Read the handoff code](src/application.mjs).

## Build and test

See [BUILD.md](docs/BUILD.md) for clean setup and [REVIEW.md](docs/REVIEW.md) for test evidence, benchmarks and limitations. [Product comparison and engineering decisions](docs/RESEARCH.md).

Original code: MIT. See [LICENSE](LICENSE) and [third-party scope and marks](THIRD_PARTY.md). Forks should replace the brand artwork.
