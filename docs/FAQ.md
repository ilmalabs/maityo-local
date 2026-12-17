# MAITYO Local: offline use, privacy and compatibility

**MAITYO Local** is the open-source desktop project published by [Ilma Labs](https://ilmalabs.com/). This page describes **0.2.0-preview.1**, a signed [testing preview](RELEASE.md). [Start with the demo](EXAMPLE.md) or [build the app](BUILD.md).

## Can I use a desktop assistant without a subscription or API key?

Yes. After setup, Practice, rule-based edits and five-format export work without a subscription, sign-in or writing model. For example, a product manager can review a launch paragraph once, save the memo and slides for colleagues, and get a tracker for follow-up. The app creates the files; it does not distribute them.

## Which features work offline?

| Task | What it uses | Connection needed |
| --- | --- | --- |
| Try Practice and shorten the sample | Built-in commands | No, after setup |
| Export DOCX, PPTX, XLSX, PDF and Markdown | Local templates and rendering | No, after setup |
| Dictate an English command | Local speech pack and microphone permission | The build downloads the pack |
| Draft with a local language model | A separately downloaded writing model | Download first, then local inference |
| Identify controls in a window | macOS Accessibility or Windows UI Automation | No cloud service required |
| Read visible text in a chosen window | Opt-in capture and local OCR | No cloud service required |
| Use an optional local vision service | A separate compatible service on this computer | Depends on how you configure that service |
| Continue in online MAITYO | An explicit copy and browser handoff | Yes |

“Local” describes where the core work happens. It is not a guarantee that the OS, every dependency or an optional extension never accesses a network. Review [extensions](EXTENSIONS.md) and the [test boundaries](REVIEW.md) before using real data.

## Can it operate my whole computer?

No. **Link window** targets a single supported window. The assistant can point at a control, propose certain supported operations and ask for review. OCR text alone is not a clickable control. It does not take a blanket authorization for all future clicks or execute arbitrary shell commands. Practice is the best starting point.

Keep password managers, payments, private conversations and sensitive documents out of the test. If a proposed action looks wrong, choose **Cancel**. Use **Stop** to disconnect. Stop cannot reverse an action that another app has already accepted.

## Do I need a GPU or a large model to create documents?

No. Try [Field Notes](EXAMPLE.md) without downloading any writing model. For optional local drafting, open **Models** to see an estimate based on memory, disk and acceleration. The catalog includes a 0.53 GB pocket model and a 5.68 GB studio model. A recommendation is not a speed guarantee. See the [pinned weights](../src/catalog.json) and [observed test results](REVIEW.md).

## Does an export contain five different AI-generated stories?

No. One approved text feeds five local layouts. A spreadsheet is a tracker, not financial analysis. A slide deck is an editable outline, not a researched pitch. A PDF is for reading or print. Edit the original and re-export if all five need to change. Review names, dates, claims and amounts yourself.

## Which computers are supported?

The [Mac download](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-mac-arm64.dmg) requires macOS 14 or newer on Apple silicon. Only developers building from source need Xcode Command Line Tools. The [Windows 11 x64 installer](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-setup-x64.exe) has been cross-built and signed; [real Windows validation](WINDOWS.md) is pending. [Verify the files](RELEASE.md) before running. Linux, Intel Macs and mobile are not targets of this preview.

## What is stored?

Saved preferences, workflows, downloaded models, OS-managed data and exports can persist. Some settings are plain text. Do not put credentials in them. A separate service can retain data independently of the desktop app. See [installation and privacy](../README.md#installation-and-privacy) and [reporting a security issue](../SECURITY.md).

## Is this the hosted MAITYO product?

No. The local project is separate from [hosted MAITYO](https://maityo.com/). The local app does not include the cloud backend, paid credits, connected account access or automatic workspace sync. The original code is [MIT licensed](../LICENSE); brand assets, dependencies and third-party models have [separate terms](../THIRD_PARTY.md).
