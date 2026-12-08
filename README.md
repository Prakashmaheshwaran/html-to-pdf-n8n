# HTML to PDF n8n Node

A custom n8n node for converting HTML content to PDF using wkhtmltopdf.

## Features

- Convert HTML content to PDF
- Convert HTML from URL to PDF
- Multiple output formats (Base64, Binary, File Path)
- Configurable page size and orientation
- Customizable margins
- JavaScript execution support
- Custom wkhtmltopdf options

## Prerequisites

This node requires wkhtmltopdf 0.12.6 on the self-hosted n8n execution worker. Set `WKHTMLTOPDF_PATH` to its executable, or use the platform default below. The node also searches `PATH` when the default file is absent.

- **Windows**: `C:\Program Files\wkhtmltopdf\bin\wkhtmltopdf.exe`
- **Linux**: `/usr/bin/wkhtmltopdf`
- **macOS**: `/usr/local/bin/wkhtmltopdf`

The [renderer is archived](https://github.com/wkhtmltopdf/wkhtmltopdf); see its [security guidance](https://wkhtmltopdf.org/status.html).
Render only trusted HTML, URLs and subresources. HTTP(S) pages, redirects, and embedded assets can reach the worker's network.
Isolate the worker and restrict its outbound access. Disabling JavaScript and local file access does not sandbox the archived engine.

## Installation

1. Clone this repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the node:
   ```bash
   npm run build
   ```
4. Install in your n8n instance

## Usage

1. Add the "HTML to PDF" node to your workflow
2. Configure the input (HTML content or URL)
3. Set your preferred output format and options
4. Execute the workflow

## Configuration Options

- **HTML Content**: Direct HTML content to convert
- **HTML URL**: HTTP(S) URL of a webpage to convert; takes precedence over HTML Content
- **Output Format**: Choose between Base64, Binary, or File Path
- **Page Size**: A4, A3, A5, Letter, Legal
- **Orientation**: Portrait or Landscape
- **Margins**: Top, Right, Bottom, Left margins
- **Enable JavaScript**: Off by default. Local file access is always disabled.
- **Custom Options**: Space-separated flags: `--disable-smart-shrinking`, `--enable-smart-shrinking`, `--print-media-type`, `--no-print-media-type`, `--grayscale`, `--lowquality`, `--background`, `--no-background`, `--images`, `--no-images`, `--no-pdf-compression`. Some require patched Qt.
- **Custom wkhtmltopdf Path**: Existing custom paths must be standard renderer locations or match the worker's `WKHTMLTOPDF_PATH`.
- **File Path**: Returns a file in a private temporary directory on the executing worker. After consumption, remove the file and its directory. All modes remove their private rendering scratch directory after conversion.
- **Limits**: Rendering times out after two minutes. PDFs larger than 64 MiB are rejected before loading them into memory.

## License

MIT
