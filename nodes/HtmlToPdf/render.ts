import { execFile } from 'child_process';
import { existsSync, promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';

const run = promisify(execFile);

const customFlags = new Set([
	'--disable-smart-shrinking', '--enable-smart-shrinking',
	'--print-media-type', '--no-print-media-type',
	'--grayscale', '--lowquality', '--background', '--no-background',
	'--images', '--no-images', '--no-pdf-compression',
]);

export async function renderPdf(html: string, url: string, args: string[], customOptions: string, customPath: string): Promise<Buffer> {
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
	const defaultPaths: Record<string, string[]> = {
		win32: ['C:\\Program Files\\wkhtmltopdf\\bin\\wkhtmltopdf.exe'],
		linux: ['/usr/bin/wkhtmltopdf', '/usr/local/bin/wkhtmltopdf', '/opt/wkhtmltopdf/bin/wkhtmltopdf'],
		darwin: ['/usr/local/bin/wkhtmltopdf', '/opt/homebrew/bin/wkhtmltopdf', '/usr/bin/wkhtmltopdf'],
	};
	const paths = [process.env.WKHTMLTOPDF_PATH, ...(defaultPaths[process.platform] ?? [])].filter(Boolean);
	const command = customPath.trim() || process.env.WKHTMLTOPDF_PATH || paths.find(existsSync) || 'wkhtmltopdf';
	if (command !== 'wkhtmltopdf' && !paths.includes(command)) {
		throw new Error('Set WKHTMLTOPDF_PATH on the worker to authorize this custom renderer path');
	}

	// Some Qt builds reopen /dev/stdout, which fails on Node's Linux socket-backed pipes.
	const directory = await fs.mkdtemp(join(tmpdir(), 'n8n-html-render-'));
	try {
		const output = join(directory, 'render.pdf');
		const conversion = run(command, [...args, source, output], {
			maxBuffer: 1024 * 1024, timeout: 120_000, killSignal: 'SIGKILL',
		});
		const stdin = conversion.child.stdin;
		let writeError: Error;
		stdin.on('error', (error: NodeJS.ErrnoException) => {
			if (error.code !== 'EPIPE') writeError = error;
		});
		stdin.end(url ? undefined : html);
		try {
			await conversion;
		} catch (error) {
			// Raw exec errors contain the command line, possibly including URL credentials.
			// eslint-disable-next-line preserve-caught-error
			throw new Error(`wkhtmltopdf failed (${error.code ?? error.signal ?? 'unknown error'})`);
		}
		if (writeError) throw writeError;
		if ((await fs.stat(output)).size > 64 * 1024 * 1024) throw new Error('PDF exceeds 64 MiB');
		const pdf = await fs.readFile(output);
		if (pdf.subarray(0, 5).toString() !== '%PDF-') throw new Error('wkhtmltopdf did not return a PDF');
		return pdf;
	} finally {
		await fs.rm(directory, { recursive: true, force: true });
	}
}
