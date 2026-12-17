# Reporting security issues

This is experimental desktop software. Test the current source with fictional data. Do not run it elevated, disable operating system protections, or connect sensitive windows. Only grant permissions you intend to test.

If you find a problem with window isolation, approval reuse, captured data, downloads or the native bridge:

1. Stop the session and disconnect any affected window. Revoke access in your operating system if appropriate.
2. In the [project security area](https://github.com/ilmalabs/maityo-local/security), use **Report a vulnerability** if available. If it is unavailable, request a private reporting channel from the maintainers without sharing the vulnerability or personal data publicly.
3. Provide the version or commit, OS, permission state, expected and actual behavior, and a minimal reproduction with a disposable fixture. Never include credentials, private screenshots, customer content, raw microphone audio or full system logs.

There is no automatic security update service in this source preview. Review changes and rebuild from a trusted revision. For current testing limits see [the review](docs/REVIEW.md).
