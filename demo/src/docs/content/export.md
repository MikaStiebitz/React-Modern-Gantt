# Export

Save the whole chart as an image or PDF, including the parts that are not visible right now.

```example export

```

The export needs two packages that are not installed by default. They are loaded when someone exports for the first time:

```bash
npm install html2canvas jspdf
```

`jspdf` is only needed for PDF files.

## Options

```tsx
await exportAsPdf("plan", {
  scale: 2,
  padding: 20,
  backgroundColor: "#ffffff",
  pdfOptions: { orientation: "landscape", pageSize: "a4", fitToPage: true },
});
```

With `fitToPage: false`, the chart keeps its size and is spread over several pages.

## Today in the file

The line for today is right on the screen, but often not in a file that people open weeks later. `includeToday: false` leaves out the line and its highlight in the dates. With `true` they are in the file even if the chart does not show them.

```tsx
await exportAsPng("plan", { includeToday: false });
```

## Without a download

| Function            | Result                                       |
| ------------------- | -------------------------------------------- |
| `getDataUrl("png")` | The image as text, for example for a preview |
| `getBlob("pdf")`    | The file, for example to upload it           |
| `copyToClipboard()` | Copies the image                             |

Export functions do not throw. `exportAsPng` and `exportAsPdf` return `{ success, error }`, so you can show what went wrong.
