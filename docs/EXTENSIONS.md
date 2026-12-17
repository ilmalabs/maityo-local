# Optional local extensions

**Default: off.** A writing model is not a vision model. Use Practice or normal window controls if you don't want screen capture. With live reading, MAITYO samples only the chosen window roughly every 1.1 seconds for local OCR. Do not use it on private windows. The protection checks cannot identify every secret or account screen.

## One image at a time

1. Review [Ollama's local-only setting](https://docs.ollama.com/faq) and [the exact Qwen3-VL tag](https://ollama.com/library/qwen3-vl:2b-instruct). If you choose to install it, set `OLLAMA_NO_CLOUD=1` on the **server process**, restart it, and use `ollama pull qwen3-vl:2b-instruct` (separate model download, roughly 1.9 GB). Do not expose the server on your LAN.
2. Use **Voice & vision → Window vision → Check** before linking to test availability without sending a picture. The app checks for vision support and rejects reported remote aliases on the fixed IPv4 loopback Ollama port 11434. A local port alone does not prove the software behind it is trustworthy.
3. Link a non-sensitive test window. Choose **Start live reading → Voice & vision → Image questions → Enable for this view**. Wait for the current picture, then click **Describe image**. Each request sends a single reduced JPEG and your question to the [generate endpoint](https://docs.ollama.com/api/generate). It does not send the entire screen or a conversation. A changed or stale view can invalidate the answer.

## Live captions (experimental)

This needs an independently installed and checked [Studio local server](https://github.com/saadkamal/monstarx-studio/blob/main/docs/opensky.md) implementing the OpenSky local MiniCPM protocol. The app does not download or manage that service. It requires the local health marker and a full-duplex handshake on port 9060. Availability and resource requirements depend on your server and hardware.

From the same **Window vision** page choose **Live captions → Enable for this view**, then **Start captions + mic**. This is separate permission to send the selected view and microphone to the local extension. Once per second, **including during silence**, the service gets one checked JPEG and one second of mono 16 kHz float audio. It may use temporary files. Only spoken Stop is active for commands while captioning. Captions are display-only, not a source of instructions.

**End captions** stops this extension and microphone but leaves local OCR running. **End view** also stops the video. **Stop** ends the window session. Services must be re-enabled after disconnect; they cannot transfer to the next window. Do not expect erasing app state to delete data a separate service may have saved.

## Trouble starting

Use a steady window with ordinary visible text. A password hint, blocked window, outdated frame, interrupted model service or unsupported endpoint can end a request. If unavailable, use **Explain this window** with a local writer for an answer based on the visible labels and selection. No cloud service is substituted. The preview tests cover simulated services, not the model accuracy or hardware compatibility of these optional extensions.
