# Product and engineering decisions · 16 December 2026

**Product promise:** Choose a window, ask for help, correct the target, approve the exact change, and keep a file you can edit. Local commands should still work before you download a writer. No account or subscription should be required to start.

## Comparison with Skydive

OpenAI's [announcement](https://openai.com/index/meet-skydive/) and [release notes](https://learn.chatgpt.com/docs/changelog) describe a Mac experience that can process continuing video and speech as it works. The [user guide](https://learn.chatgpt.com/docs/features/skydive) and [Mac help](https://help.openai.com/en/articles/20001745-using-skydive-on-your-mac) distinguish showing a location, taking an action and taking back control. OpenAI's performance figures compare its own systems on specific tasks, not this app. We have neither reproduced the underlying model nor run a head-to-head benchmark.

| Need | What this preview actually provides | Intentional limit or gap |
| --- | --- | --- |
| Always within reach | Movable orb, tray, summon shortcut, voice and text | No wake word or hidden capture when minimized |
| Understand the screen | Accessible labels and selected text, pointer, optional English OCR and optional one-image Q&A or experimental live captions | One linked window; external local servers are separate opt-ins, not bundled reasoning or full desktop access |
| Point without acting | Numbered candidates, highlights, arrows, notes, alternate targets and corrections | A region read from pixels cannot become a click target |
| Act and adjust | Native low-risk controls and text operations, short-lived one-use review, re-read before and after | Explicit approval per operation; no cross-app plans, automatic login, terminal, purchases or sending |
| Interrupt | Stop button, spoken Stop, focused double Escape, keyboard shortcuts when registered, cancellation of pending work | Recognition is fallible; stop cannot recall an action already dispatched |
| Keep useful results | On-device drafting, named workflows, optional style notes and a five-format export | No live coediting, automatic paid workspace or silent cloud uploads |

The closest interaction is correcting a target before a change. This is **not** a Skydive-equivalent agent. Responsibility for ambiguous or consequential actions stays with the operator. [OpenAI's safety discussion](https://deploymentsafety.openai.com/gpt-6-1-terra/introducing-skydive) reinforces the importance of a separate action check. Here the local writer has no tool interface or approval capability.

## Alternatives evaluated

- [Freefall](https://github.com/walidboulanouar/freefall) separates stages of the control loop. Measure speech, observation, model load and native work independently; an aggregate speed claim hides the bottleneck.
- [Open Skydive](https://github.com/Valen-Team/open-skydive) shows why guidance and control should be separate. A scripted Linux demonstration is not evidence of reliable native actions on a Mac or Windows PC.
- [Opensky](https://github.com/saadkamal/opensky), [Fast Computer Use](https://github.com/Meliwat/fast-computer-use) and [Utter](https://github.com/sujaisubbanna/utter-assistant) illustrate fast local paths for common requests. We do not wait for an LLM to stop capture, cancel a draft or match a control label.

These are comparisons of public material, not audits or endorsements of those products. Their services and binaries are not required.

## What changed in 0.2

We used [OpenSky's command design](https://github.com/saadkamal/opensky/blob/63000cfaeb72cc02a8cfe634dbc13283d7ed93e9/docs/commands.md) as a reference for the compact bar, numbered targets, workflows and quick commands. MAITYO uses its own native bridge and editor. Approval still applies to one action on a rechecked window. The recipe format has a fixed vocabulary and no arbitrary code, API requests or automation imports.

The optional [local-service approach](https://github.com/saadkamal/opensky/blob/63000cfaeb72cc02a8cfe634dbc13283d7ed93e9/docs/local.md) inspired two explicitly separate modes: a question about one frame and an experimental microphone plus caption stream. Both accept text only as output. A session ends on disconnect, and linking the next window does not carry over permission. See [extension setup and limits](EXTENSIONS.md).

Following the stage separation seen in [Freefall](https://github.com/walidboulanouar/freefall), the app keeps recognition apart from model loading. Stable frames reuse OCR only after an exact digest match. New frames supersede queued work. The displayed draft stream de-duplicates overlapping chunks, while the final text is authoritative. The speech and writing checks are separate; neither is a benchmark of full computer use.

## How the choices fit together

1. **OS integration:** [Apple Accessibility](https://developer.apple.com/documentation/applicationservices/axuielement_h) and [Windows UI Automation](https://learn.microsoft.com/en-us/dotnet/framework/ui-automation/ui-automation-overview) offer roles, state and text operations. They are preferable to replaying coordinates after a window has moved. A native process accepts only a small protocol. Actions should fail when the target, revision, or permission changes. Neither labels nor an application's accessibility implementation should be assumed trustworthy.
2. **Optional perception:** The selected window is sampled through [Electron's capture APIs](https://www.electronjs.org/docs/latest/api/desktop-capturer). An English OCR worker supplies read-only evidence. The speech recognizer uses a [streaming Zipformer](https://huggingface.co/csukuangfj/sherpa-onnx-streaming-zipformer-en-2023-06-26) and [sherpa-onnx keyword bias](https://k2-fsa.github.io/sherpa/onnx/hotwords/index.html) with an explicit control group to check for invented commands. Partial recognition cannot authorize a change.
3. **Writer:** [node-llama-cpp](https://node-llama-cpp.withcat.ai/guide/electron) runs in a separate process. The catalog pins [quantized Qwen 3.5 9B](https://huggingface.co/unsloth/Qwen3.5-9B-GGUF) and alternatives by revision, bytes and digest. The model is for text, not screen control. A 4,096-token working context is a product choice to limit peak memory. Raw model file size is not the RAM requirement. The ranking in [download.mjs](../src/download.mjs) is conservative policy, not a throughput prediction; a GPU vendor check cannot measure actual free VRAM. The largest model is experimental and never the default.
4. **Boundary:** The renderer is isolated and sandboxed. Window selection, review and IPC live outside generated text. See [Electron permissions](https://www.electronjs.org/docs/latest/api/session) and [fuses](https://www.electronjs.org/docs/latest/tutorial/fuses). ASAR checks do not protect all native files or establish a trusted publisher. The public builds still require trusted distribution signing and [Mac notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution/).
5. **Business model:** keep local work free and usable independently. Start with a user-confirmed copy and browser handoff. A future account integration should require explicit login, named workspace, review of the exact material leaving the computer, a credit estimate, user approval and a server-side receipt. No entitlement decisions belong in the open-source client.
