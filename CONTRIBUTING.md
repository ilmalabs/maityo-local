# Contributing to MAITYO Local

Start by [building from source](docs/BUILD.md), then run the [Field Notes example](docs/EXAMPLE.md). A useful contribution can be a reproducible bug report, a Windows test result or a small improvement to one workflow.

1. Reproduce with fictional data in Practice or a disposable test window. Record the version, OS, hardware class, input method, exact command, expected result and observed result.
2. Make a focused change and add a regression test. Keep text and model output separate from authority to act. Preserve one-window scope, review before changes and immediate Stop.
3. Run `node --test tests/*.test.mjs`. For UI or native changes, use the [isolated test harness](docs/BUILD.md). Report skips, simulated inputs and untested operating systems explicitly.
4. Review the diff before opening a pull request. Do not submit local credentials, private documents, recordings, model weights, installer builds or real window captures. Keep licensing and attribution with any new dependencies.

Especially welcome: [Windows validation](docs/WINDOWS.md), keyboard-only usability, export fidelity, and reproducible speech recognition failures using synthetic samples. For sensitive reports, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
