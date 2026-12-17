# Turn one reviewed paragraph into five files

This is the text companion to the 24-second **MAITYO Local** demo by Ilma Labs. The outdoor journal is a fictional example built into [Practice](../src/pad.mjs). No external document, sign-in, microphone or writing model is needed after [setup](BUILD.md).

[Play on GitHub](https://github.com/ilmalabs/maityo-local/releases/tag/v0.2.0-preview.1) · [Landscape MP4](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-24s.mp4) · [Vertical MP4](https://github.com/ilmalabs/maityo-local/releases/download/v0.2.0-preview.1/MAITYO-Local-24s-vertical.mp4)

## Follow the demo

| Time | On screen | Try it yourself |
| --- | --- | --- |
| 0:00 | One brief. Five files. | Open the desktop panel. The folded blue orb in the film is a motion graphic. |
| 0:03 | Pick a paragraph | In **Practice**, choose **Show numbers**. Pick **4 · Paragraph 2** while the badges are visible. If they disappear, show numbers again. |
| 0:08 | Review the edit | Choose **Shorten it**. Check the proposed wording. **Cancel** leaves it alone; **Apply once** changes it. |
| 0:12 | Save all five | Select **Make a file → All**. Check the source text. Choose **Save ZIP** and pick a folder. |
| 0:16 | Field Notes.zip | Extract the archive. The five colored cards in the film illustrate the file formats, not an additional screen. |
| 0:20 | MAITYO Local | Read [what works offline](FAQ.md) before connecting a real window. |

## What should change?

Before:

> We are delighted to announce that the coastal edition launches on June 8 for $24. It includes a pocket map.

After **Apply once**:

> The coastal edition launches on June 8 for $24. It includes a pocket map.

[The local editing rule](../src/intent.mjs) removes the introductory phrase. It doesn't research or verify the claim. The first paragraph, including **64 waterproof pages**, remains unchanged. Using an optional writing model instead can produce different text.

## What should be in the ZIP?

| File | What to inspect |
| --- | --- |
| Field Notes.docx | A Word brief with the title and two paragraphs of editable text. |
| Field Notes.pptx | A widescreen PowerPoint deck with a cover and a slide for each of these two short paragraphs. |
| Field Notes.xlsx | An Excel sheet named **Tracker**. The paragraphs appear in rows; the status column has a dropdown. |
| Field Notes.pdf | A print layout with the reviewed wording. This is not the editable source. |
| Field Notes.md | A Markdown heading and the same two paragraphs as plain text. |

Check **June 8**, **$24** and **pocket map** in each file, then search for **delighted**. It should be gone. The export reuses one text snapshot; it doesn't invent five different analyses or keep the files synchronized after saving.

[Export code](../src/office.mjs) · [Format tests](../tests/office.test.mjs) · [Back to the project](../README.md)

Music in the separate 24-second film: [Sascha Ende](https://ende.app/), “Happy Beats / Business Moves Vol. 12” ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); excerpt, trimmed and mixed). Sound effects: [Kenney](https://kenney.nl/), CC0. The code license does not relicense that music. The silent preview uses MAITYO artwork and a fictional example.
