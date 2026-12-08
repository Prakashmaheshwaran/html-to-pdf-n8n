# 2.0.0

- Local file access is always disabled. URL inputs accept HTTP(S); JavaScript defaults to off. Render only trusted HTML, URLs and assets.
- Arbitrary custom options are rejected. Use the README flag allowlist and a standard renderer path or the administrator-configured `WKHTMLTOPDF_PATH`.
- Rendering times out after two minutes; PDFs over 64 MiB are rejected. File-path output belongs to the caller: remove both the output and its private directory after consumption.
- The worker now passes HTML via stdin, isolates temporary files, and returns linked items and the packed icon correctly.
- Packed conversion verified on Node 22.23.5, Debian Bookworm, wkhtmltopdf 0.12.6. The renderer is archived; isolate it and restrict outbound access. Disabling JavaScript and file access does not provide a sandbox.
