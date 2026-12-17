# Download and check MAITYO Local

[0.2.0-preview.1](https://github.com/ilmalabs/maityo-local/releases/tag/v0.2.0-preview.1) · 17 December 2026 · [Ilma Labs](https://ilmalabs.com/)

**This is a testing preview.** Start with [Practice](EXAMPLE.md), not a sensitive document. No registration, model download or desktop access is needed for the typed example. This is not an App Store or Microsoft Store listing.

| Download | Size | SHA-256 |
| --- | ---: | --- |
| [Mac · Apple silicon · macOS 14+](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-mac-arm64.dmg) | 209.2 MiB | `9a56641e8423839daab47c8f573bb8321c429af4df0036349bda9344230fa99d` |
| [Windows 11 · x64 · testing only](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-setup-x64.exe) | 214.3 MiB | `492778103b89fde4311cd301b8c64a7f6aa53e5ffa80e792bc4561b49a3afc04` |
| [Source snapshot from Ilma Labs](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-0.2.0-preview.1-source.zip) | 5.4 MiB | `2fbe8c6f9e6840bf1f55bd0efedf41ff44261840e9a04fd1d5140b2925fd8dbf` |
| [Demo · vertical](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-24s-vertical.mp4) | 11.9 MiB | `120b075321d06b94a94e271191111ce7c2b136acb25f2ab5deb5633b27f36167` |
| [Demo · landscape](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-24s.mp4) | 9.4 MiB | `d09cde5b96e04ae525f1a480362cb0e5f95bf944b52bf60eda29b8ed29f0eb2c` |

We downloaded all five files from the public release without a login and compared them to the original [SHA256SUMS.txt](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/SHA256SUMS.txt). The two additional archives that GitHub creates automatically are different files. The named source ZIP is a snapshot of [the tagged code](https://github.com/ilmalabs/maityo-local/tree/v0.2.0-preview.1), not the subsequent documentation updates on the default branch.

The original release history and downloaded source archive passed a Gitleaks scan. We inspected the application archives inside both public installers for credential files and common key formats. The 40 text source files checked in each matched the published source. The desktop app does not need any paid provider credentials. These checks are not an independent security audit.

## Mac

In Terminal, from the download folder:

```sh
shasum -a 256 MAITYO-Local-0.2.0-preview.1-mac-arm64.dmg
spctl -a -vv -t open --context context:primary-signature MAITYO-Local-0.2.0-preview.1-mac-arm64.dmg
```

Compare the entire hash with the first row. Check for an accepted, notarized Developer ID from **Ilmalabs, LLC**. Open the DMG and drag the app to Applications. Both the Mac app and disk image were signed, notarized and stapled. The public disk image passed signature, Gatekeeper and ticket checks on our test Mac.

## Windows

**No one on the release team has completed a native Windows test of this build yet.** In PowerShell, from the download folder:

```powershell
$setup = '.\MAITYO-Local-0.2.0-preview.1-setup-x64.exe'
(Get-FileHash -Algorithm SHA256 -LiteralPath $setup).Hash
$signature = Get-AuthenticodeSignature -LiteralPath $setup
$signature.Status
$signature.SignerCertificate.Subject
```

Compare the entire hash with the Windows row (case does not matter). Check for **Valid** and the **Ilmalabs** publisher. We used Microsoft Artifact Signing. We checked the signatures and timestamps on Setup, the uninstaller, the app and its native helper, and matched all 251 packaged files to the build. Those checks do not replace Windows trust validation or an installation test. See the [Windows test plan](WINDOWS.md).

On either platform, stop if a signature, hash or publisher differs, or the operating system blocks the download. Don't turn off Gatekeeper or SmartScreen. Follow [security reporting instructions](../SECURITY.md). [What works offline](FAQ.md) · [What was tested](REVIEW.md) · [Source builds](BUILD.md)
