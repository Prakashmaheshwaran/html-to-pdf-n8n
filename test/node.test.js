const assert = require('node:assert/strict');
const { test } = require('node:test');
const { promises: fs } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = process.env.TEST_PACKAGE_ROOT || path.resolve(__dirname, '..');
const manifest = require(path.join(root, 'package.json'));
const entry = path.join(root, manifest.n8n.nodes[0]);
const node = new (require(entry).HtmlToPdf)();
const defaults = Object.fromEntries(node.description.properties.map(p => [p.name, p.default]));

function execute(rows, continueOnFail = false) {
	return node.execute.call({
		getInputData: () => rows.map(() => ({ json: { original: true }, binary: { other: {} } })),
		getNodeParameter: (key, index) => rows[index][key] ?? defaults[key],
		getNode: () => ({ name: 'HTML to PDF', parameters: {} }),
		continueOnFail: () => continueOnFail,
		helpers: {
			prepareBinaryData: async (bytes, fileName, mimeType) => ({
				data: bytes.toString('base64'), fileName, mimeType,
			}),
		},
	});
}

test('published manifest, module entry, and relative icon resolve', async () => {
	assert.equal(require(root).nodes[0].HtmlToPdf, node.constructor);
	await fs.access(path.join(path.dirname(entry), node.description.icon.slice(5)));
});

test('literal input, option mapping, output contracts, and per-item failure', async t => {
	const storage = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf-test-'));
	const executable = path.join(storage, 'renderer');
	const previous = process.env.WKHTMLTOPDF_PATH;
	t.after(async () => {
		if (previous === undefined) delete process.env.WKHTMLTOPDF_PATH;
		else process.env.WKHTMLTOPDF_PATH = previous;
		await fs.rm(storage, { recursive: true, force: true });
	});
	// Echo received arguments and literal stdin in a PDF-shaped fixture.
	await fs.writeFile(executable, `#!/usr/bin/env node
const fs = require('fs');
const html = fs.readFileSync(0, 'utf8');
if (html === 'renderer failure') process.exit(2);
fs.writeFileSync(process.argv.at(-1), '%PDF-' + JSON.stringify([process.argv.slice(2, -1), html]));
`, { mode: 0o700 });
	process.env.WKHTMLTOPDF_PATH = executable;
	const literal = 'https://example.invalid/literal';
	const [rows] = await execute([
		{ htmlContent: literal, outputFormat: 'base64', customOptions: '--grayscale' },
		{ htmlUrl: 'https://example.invalid/', htmlContent: 'ignored', enableJavaScript: true },
		{ htmlContent: 'renderer failure' },
		{ htmlContent: 'ok', outputFilename: '../outside' },
		{ htmlUrl: 'file:///not-a-page' },
		{ htmlContent: 'ok', customOptions: '--enable-local-file-access' },
	], true);
	const decode = bytes => JSON.parse(Buffer.from(bytes, 'base64').toString().slice(5));
	const [args, stdin] = decode(rows[0].json.pdf);
	assert.equal(stdin, literal);
	assert.deepEqual(args.slice(-2), ['--grayscale', '-']);
	assert.ok(args.includes('--disable-javascript'));
	assert.ok(args.includes('--disable-local-file-access'));
	const [urlArgs, empty] = decode(rows[1].binary.pdf.data);
	assert.equal(empty, '');
	assert.ok(urlArgs.includes('--enable-javascript'));
	assert.equal(urlArgs.at(-1), 'https://example.invalid/');
	assert.deepEqual(rows[1].json, { original: true });
	assert.ok(rows[1].binary.other);
	for (const [i, row] of rows.entries()) {
		assert.deepEqual(row.pairedItem, { item: i });
		if (i >= 2) assert.ok(row.json.error);
	}
	const file = { outputFormat: 'filepath', outputFilename: 'same', htmlContent: 'benign' };
	const [files] = await execute([file, file]);
	for (const { json } of files) {
		t.after(() => fs.rm(path.dirname(json.filePath), { recursive: true, force: true }));
		assert.equal(json.fileName, 'same.pdf');
		assert.equal((await fs.stat(json.filePath)).size, json.size);
	}
	assert.notEqual(files[0].json.filePath, files[1].json.filePath);
	const previousTemp = process.env.TMPDIR;
	process.env.TMPDIR = storage;
	try {
		const [[failedWrite]] = await execute([{ ...file, outputFilename: 'a'.repeat(300) }], true);
		assert.ok(failedWrite.json.error);
		assert.deepEqual(await fs.readdir(storage), ['renderer']);
	} finally {
		if (previousTemp === undefined) delete process.env.TMPDIR;
		else process.env.TMPDIR = previousTemp;
	}
	process.env.WKHTMLTOPDF_PATH = path.join(storage, 'missing');
	await assert.rejects(execute([file]), { name: 'NodeOperationError' });
});

test('real renderer produces a readable landscape Letter PDF', { skip: !process.env.TEST_REAL_PDF }, async () => {
	const [[row]] = await execute([{
		htmlContent: '<html><body><h1>Benign conversion check</h1></body></html>',
		outputFormat: 'base64', pageSize: 'Letter', orientation: 'Landscape',
	}]);
	const pdf = Buffer.from(row.json.pdf, 'base64');
	assert.equal(pdf.length, row.json.size);
	assert.match(execFileSync('pdftotext', ['-', '-'], { input: pdf }).toString(), /Benign conversion check/);
	assert.match(execFileSync('pdfinfo', ['-'], { input: pdf }).toString(), /792 x 612 pts/);
});
