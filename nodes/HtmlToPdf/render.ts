import { execFile } from 'child_process';
import { existsSync } from 'fs';

const customFlags = new Set([
	'--disable-smart-shrinking', '--enable-smart-shrinking',
	'--print-media-type', '--no-print-media-type',
	'--grayscale', '--lowquality', '--background', '--no-background',
	'--images', '--no-images', '--no-pdf-compression',
]);

export function renderPdf(html: string, url: string, args: string[], customOptions: string): Promise<Buffer> {
	if (!html && !url) throw new Error('Either HTML Content or HTML URL must be provided');
	let source = '-';
	if (url) {
		const parsed = new URL(url);
		if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('HTML URL must use HTTP or HTTPS');
		source = parsed.href;
	}

	for (const flag of customOptions.trim().split(/\s+/).filter(Boolean)) {
		if (!customFlags.has(flag)) throw new Error('Unsupported custom option; see the documented rendering flags');
		args.push(flag);
	}
	const defaultPaths: Record<string, string> = {
		win32: 'C:\\Program Files\\wkhtmltopdf\\bin\\wkhtmltopdf.exe',
		linux: '/usr/bin/wkhtmltopdf',
		darwin: '/usr/local/bin/wkhtmltopdf',
	};
	const defaultPath = defaultPaths[process.platform];
	const command = process.env.WKHTMLTOPDF_PATH || (defaultPath && existsSync(defaultPath) ? defaultPath : 'wkhtmltopdf');
	return new Promise((resolve, reject) => {
		const child = execFile(command, [...args, source, '-'], {
			encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, timeout: 120_000, killSignal: 'SIGKILL',
		}, (error, pdf) => {
			if (error) {
				reject(new Error(`wkhtmltopdf failed (${error.code ?? error.signal ?? 'unknown error'})`));
			} else if (pdf.subarray(0, 5).toString() !== '%PDF-') {
				reject(new Error('wkhtmltopdf did not return a PDF'));
			} else {
				resolve(pdf);
			}
		});
		child.stdin.on('error', (error: NodeJS.ErrnoException) => {
			// Early process exit may close stdin before its completion callback reports the cause.
			if (error.code !== 'EPIPE') reject(error);
		});
		child.stdin.end(url ? undefined : html);
	});
}
