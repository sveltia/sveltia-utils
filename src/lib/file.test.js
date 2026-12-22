// cspell:disable

import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  decodeBase64,
  decodeFilePath,
  encodeBase64,
  encodeFilePath,
  getBlobRegex,
  getDataURL,
  getPathInfo,
  isTextFileType,
  isValidFileType,
  readAsText,
  saveFile,
  scanFiles,
} from './file.js';

describe('Test encodeFilePath()', () => {
  test('ASCII only', () => {
    expect(encodeFilePath('image.jpg')).toEqual('image.jpg');
    expect(encodeFilePath('path/to/image.jpg')).toEqual('path/to/image.jpg');
  });

  test('encoded', () => {
    expect(encodeFilePath('my image.jpg')).toEqual('my%20image.jpg');
    expect(encodeFilePath('path/to/my image.jpg')).toEqual('path/to/my%20image.jpg');
    expect(encodeFilePath('pa+th/[to]/test?.jpg')).toEqual('pa%2Bth/%5Bto%5D/test%3F.jpg');
    expect(encodeFilePath('フォルダー/画像.jpg')).toEqual(
      '%E3%83%95%E3%82%A9%E3%83%AB%E3%83%80%E3%83%BC/%E7%94%BB%E5%83%8F.jpg',
    );
  });
});

describe('Test decodeFilePath()', () => {
  test('ASCII only', () => {
    expect(decodeFilePath('image.jpg')).toEqual('image.jpg');
    expect(decodeFilePath('path/to/image.jpg')).toEqual('path/to/image.jpg');
  });

  test('encoded', () => {
    expect(decodeFilePath('my%20image.jpg')).toEqual('my image.jpg');
    expect(decodeFilePath('path/to/my%20image.jpg')).toEqual('path/to/my image.jpg');
    expect(decodeFilePath('pa%2Bth/%5Bto%5D/test%3F.jpg')).toEqual('pa+th/[to]/test?.jpg');
    expect(
      decodeFilePath('%E3%83%95%E3%82%A9%E3%83%AB%E3%83%80%E3%83%BC/%E7%94%BB%E5%83%8F.jpg'),
    ).toEqual('フォルダー/画像.jpg');
  });
});

describe('Text isValidFileType()', () => {
  test('image', () => {
    const file = new File([], 'image.png', { type: 'image/png' });

    // Valid cases
    expect(isValidFileType(file, [])).toBe(true);
    expect(isValidFileType(file, ['.png'])).toBe(true);
    expect(isValidFileType(file, ['.png', '.webp'])).toBe(true);
    expect(isValidFileType(file, ['image/*'])).toBe(true);
    expect(isValidFileType(file, ['image/png'])).toBe(true);
    expect(isValidFileType(file, ['image/png', 'image/webp'])).toBe(true);

    // Invalid cases
    expect(isValidFileType(file, ['.jpeg', '.webp'])).toBe(false);
    expect(isValidFileType(file, ['image/jpeg'])).toBe(false);
    expect(isValidFileType(file, ['text/*'])).toBe(false);
  });

  test('Markdown', () => {
    const file = new File([], 'README.md', { type: 'text/markdown' });

    // Valid cases
    expect(isValidFileType(file, [])).toBe(true);
    expect(isValidFileType(file, ['.md'])).toBe(true);
    expect(isValidFileType(file, ['.md', '.yml', '.yaml'])).toBe(true);
    expect(isValidFileType(file, ['text/*'])).toBe(true);
    expect(isValidFileType(file, ['text/markdown'])).toBe(true);

    // Invalid cases
    expect(isValidFileType(file, ['.pdf'])).toBe(false);
    expect(isValidFileType(file, ['image/png'])).toBe(false);
    expect(isValidFileType(file, ['image/*'])).toBe(false);
    expect(isValidFileType(file, ['text/plain', 'application/yaml'])).toBe(false);
  });

  test('case-insensitive file name extension', () => {
    // Uppercase extension in file name
    expect(isValidFileType(new File([], 'image.PNG', { type: 'image/png' }), ['.png'])).toBe(true);
    expect(isValidFileType(new File([], 'image.JPG', { type: 'image/jpeg' }), ['.jpg'])).toBe(true);
    expect(isValidFileType(new File([], 'IMAGE.PNG', { type: 'image/png' }), ['.png'])).toBe(true);

    // Uppercase extension in specifier
    expect(isValidFileType(new File([], 'image.png', { type: 'image/png' }), ['.PNG'])).toBe(true);
    expect(isValidFileType(new File([], 'image.jpg', { type: 'image/jpeg' }), ['.JPG'])).toBe(true);

    // Both uppercase
    expect(isValidFileType(new File([], 'image.PNG', { type: 'image/png' }), ['.PNG'])).toBe(true);
    expect(
      isValidFileType(new File([], 'image.JPG', { type: 'image/jpeg' }), ['.JPG', '.PNG']),
    ).toBe(true);
  });

  test('case-insensitive MIME type specifier', () => {
    // Uppercase MIME type in specifier
    expect(isValidFileType(new File([], 'image.png', { type: 'image/png' }), ['IMAGE/PNG'])).toBe(
      true,
    );
    expect(isValidFileType(new File([], 'image.png', { type: 'image/png' }), ['Image/*'])).toBe(
      true,
    );

    // Mixed case
    expect(isValidFileType(new File([], 'image.png', { type: 'image/png' }), ['Image/PNG'])).toBe(
      true,
    );
  });
});

describe('Test getPathInfo()', () => {
  test('simple', () => {
    expect(getPathInfo('image.jpg')).toEqual({
      dirname: undefined,
      basename: 'image.jpg',
      filename: 'image',
      extension: 'jpg',
    });
    expect(getPathInfo('post.json')).toEqual({
      dirname: undefined,
      basename: 'post.json',
      filename: 'post',
      extension: 'json',
    });
    expect(getPathInfo('archive.tar.gz')).toEqual({
      dirname: undefined,
      basename: 'archive.tar.gz',
      filename: 'archive',
      extension: 'tar.gz',
    });
    expect(getPathInfo('ARCHIVE.TAR.GZ')).toEqual({
      dirname: undefined,
      basename: 'ARCHIVE.TAR.GZ',
      filename: 'ARCHIVE',
      extension: 'TAR.GZ',
    });
  });

  test('dot in basename', () => {
    expect(getPathInfo('image.en.jpg')).toEqual({
      dirname: undefined,
      basename: 'image.en.jpg',
      filename: 'image.en',
      extension: 'jpg',
    });
    expect(getPathInfo('post.en.json')).toEqual({
      dirname: undefined,
      basename: 'post.en.json',
      filename: 'post.en',
      extension: 'json',
    });
    expect(getPathInfo('archive.en.tar.gz')).toEqual({
      dirname: undefined,
      basename: 'archive.en.tar.gz',
      filename: 'archive.en',
      extension: 'tar.gz',
    });
  });

  test('empty string', () => {
    expect(getPathInfo('')).toEqual({
      dirname: undefined,
      basename: '',
      filename: '',
      extension: undefined,
    });
    expect(getPathInfo('/')).toEqual({
      dirname: undefined,
      basename: '',
      filename: '',
      extension: undefined,
    });
  });

  test('trailing slashes', () => {
    expect(getPathInfo('path/to/dir/')).toEqual({
      dirname: 'path/to',
      basename: 'dir',
      filename: 'dir',
      extension: undefined,
    });
    expect(getPathInfo('path/to/image.jpg//')).toEqual({
      dirname: 'path/to',
      basename: 'image.jpg',
      filename: 'image',
      extension: 'jpg',
    });
    // Inner slashes are left alone
    expect(getPathInfo('path//to/image.jpg').basename).toBe('image.jpg');
  });

  test('no extension', () => {
    expect(getPathInfo('.htaccess')).toEqual({
      dirname: undefined,
      basename: '.htaccess',
      filename: '.htaccess',
      extension: undefined,
    });
  });

  test('with dir', () => {
    expect(getPathInfo('path/to/image.jpg')).toEqual({
      dirname: 'path/to',
      basename: 'image.jpg',
      filename: 'image',
      extension: 'jpg',
    });
    expect(getPathInfo('path/to/post.json')).toEqual({
      dirname: 'path/to',
      basename: 'post.json',
      filename: 'post',
      extension: 'json',
    });
    expect(getPathInfo('path/to/archive.tar.gz')).toEqual({
      dirname: 'path/to',
      basename: 'archive.tar.gz',
      filename: 'archive',
      extension: 'tar.gz',
    });
    expect(getPathInfo('path/to/image.en.jpg')).toEqual({
      dirname: 'path/to',
      basename: 'image.en.jpg',
      filename: 'image.en',
      extension: 'jpg',
    });
    expect(getPathInfo('path/to/post.en.json')).toEqual({
      dirname: 'path/to',
      basename: 'post.en.json',
      filename: 'post.en',
      extension: 'json',
    });
    expect(getPathInfo('path/to/archive.en.tar.gz')).toEqual({
      dirname: 'path/to',
      basename: 'archive.en.tar.gz',
      filename: 'archive.en',
      extension: 'tar.gz',
    });
    expect(getPathInfo('path/to/.htaccess')).toEqual({
      dirname: 'path/to',
      basename: '.htaccess',
      filename: '.htaccess',
      extension: undefined,
    });
  });

  test('line breaks are treated like any other character', () => {
    expect(getPathInfo('dir\nx/sub/file.md')).toEqual({
      dirname: 'dir\nx/sub',
      basename: 'file.md',
      filename: 'file',
      extension: 'md',
    });
    expect(getPathInfo('a/b\r\u2028c/fi\nle.tar.gz')).toEqual({
      dirname: 'a/b\r\u2028c',
      basename: 'fi\nle.tar.gz',
      filename: 'fi\nle',
      extension: 'tar.gz',
    });
    expect(getPathInfo('a\n/b').dirname).toBe('a\n');
    expect(getPathInfo('file.md\n')).toEqual({
      dirname: undefined,
      basename: 'file.md\n',
      filename: 'file.md\n',
      extension: undefined,
    });
  });

  test('leading and repeated slashes', () => {
    expect(getPathInfo('/foo').dirname).toBeUndefined();
    expect(getPathInfo('//foo').dirname).toBe('/');
    expect(getPathInfo('a//b').dirname).toBe('a/');
  });

  test('long paths take linear time', () => {
    const paths = [
      `\n${'a'.repeat(200_000)}`,
      `\n${'a/'.repeat(100_000)}a`,
      `a${'/'.repeat(200_000)}a`,
      `\n${'.a'.repeat(100_000)}!`,
    ];

    const start = performance.now();

    paths.forEach((path) => getPathInfo(path));
    // A quadratic implementation takes tens of seconds
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe('Test getDataURL()', () => {
  test('string input', async () => {
    expect(await getDataURL('Hello, World!')).toEqual(
      'data:text/plain;base64,SGVsbG8sIFdvcmxkIQ==',
    );
  });

  test('Blob input', async () => {
    const blob = new Blob(['Hello, World!'], { type: 'text/plain' });

    expect(await getDataURL(blob)).toEqual('data:text/plain;base64,SGVsbG8sIFdvcmxkIQ==');
  });

  test('File input retains the declared MIME type', async () => {
    const file = new File(['<svg></svg>'], 'icon.svg', { type: 'image/svg+xml' });

    expect(await getDataURL(file)).toEqual('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=');
  });

  test('rejects when FileReader fires an error', async () => {
    const error = new DOMException('Read error', 'NotReadableError');
    const OriginalFileReader = globalThis.FileReader;

    /** @type {any} */ (globalThis).FileReader = class {
      readAsDataURL() {
        /** @type {any} */ (this).error = error;
        /** @type {any} */ (this).onerror?.();
      }
    };

    try {
      await expect(getDataURL(new Blob(['test']))).rejects.toBe(error);
    } finally {
      /** @type {any} */ (globalThis).FileReader = OriginalFileReader;
    }
  });
});

describe('Test encodeBase64()', () => {
  test('string input', async () => {
    expect(await encodeBase64('Hello, World!')).toEqual('SGVsbG8sIFdvcmxkIQ==');
    expect(await encodeBase64('')).toEqual('');
    expect(await encodeBase64('A')).toEqual('QQ==');
    expect(await encodeBase64('AB')).toEqual('QUI=');
    expect(await encodeBase64('ABC')).toEqual('QUJD');
  });

  test('Unicode string', async () => {
    expect(await encodeBase64('こんにちは')).toEqual('44GT44KT44Gr44Gh44Gv');
    expect(await encodeBase64('🎉🎊')).toEqual('8J+OifCfjoo=');
    expect(await encodeBase64('Café')).toEqual('Q2Fmw6k=');
  });

  test('Blob input', async () => {
    const blob = new Blob(['Hello, World!'], { type: 'text/plain' });

    expect(await encodeBase64(blob)).toEqual('SGVsbG8sIFdvcmxkIQ==');
  });

  test('File input', async () => {
    const file = new File(['Hello, World!'], 'test.txt', { type: 'text/plain' });

    expect(await encodeBase64(file)).toEqual('SGVsbG8sIFdvcmxkIQ==');
  });

  test('Binary content', async () => {
    // Create a blob with binary data
    const uint8Array = new Uint8Array([0, 1, 2, 3, 255, 254, 253]);
    const blob = new Blob([uint8Array]);
    const result = await encodeBase64(blob);

    // This should encode the binary data properly
    expect(result).toEqual('AAECA//+/Q==');
  });
});

describe('Test decodeBase64()', () => {
  test('basic strings', async () => {
    expect(await decodeBase64('SGVsbG8sIFdvcmxkIQ==')).toEqual('Hello, World!');
    expect(await decodeBase64('')).toEqual('');
    expect(await decodeBase64('QQ==')).toEqual('A');
    expect(await decodeBase64('QUI=')).toEqual('AB');
    expect(await decodeBase64('QUJD')).toEqual('ABC');
  });

  test('Unicode strings', async () => {
    expect(await decodeBase64('44GT44KT44Gr44Gh44Gv')).toEqual('こんにちは');
    expect(await decodeBase64('8J+OifCfjoo=')).toEqual('🎉🎊');
    expect(await decodeBase64('Q2Fmw6k=')).toEqual('Café');
  });

  test('special characters', async () => {
    expect(await decodeBase64('IUAjJCVeJiooKQ==')).toEqual('!@#$%^&*()');
    expect(await decodeBase64('PD94bWwgdmVyc2lvbj0iMS4wIj8+')).toEqual('<?xml version="1.0"?>');
  });

  test('multiline content', async () => {
    const multilineText = 'Line 1\nLine 2\nLine 3';
    const encoded = 'TGluZSAxCkxpbmUgMgpMaW5lIDM=';

    expect(await decodeBase64(encoded)).toEqual(multilineText);
  });

  test('JSON content', async () => {
    const jsonString = '{"name":"John","age":30}';
    const encoded = 'eyJuYW1lIjoiSm9obiIsImFnZSI6MzB9';

    expect(await decodeBase64(encoded)).toEqual(jsonString);
  });
});

describe('Test encodeBase64() and decodeBase64() roundtrip', () => {
  test('string roundtrip', async () => {
    const original = 'Hello, 世界! 🌍';
    const encoded = await encodeBase64(original);
    const decoded = await decodeBase64(encoded);

    expect(decoded).toEqual(original);
  });

  test('complex text roundtrip', async () => {
    const original = `
      This is a multiline string
      with various characters: !@#$%^&*()
      Unicode: こんにちは 🎉
      Special chars: "quotes" and 'apostrophes'
      Numbers: 12345
    `;

    const encoded = await encodeBase64(original);
    const decoded = await decodeBase64(encoded);

    expect(decoded).toEqual(original);
  });

  test('empty string roundtrip', async () => {
    const original = '';
    const encoded = await encodeBase64(original);
    const decoded = await decodeBase64(encoded);

    expect(decoded).toEqual(original);
  });

  test('File content roundtrip', async () => {
    const originalContent = 'File content with special chars: àáâãäå';
    const file = new File([originalContent], 'test.txt', { type: 'text/plain' });
    const encoded = await encodeBase64(file);
    const decoded = await decodeBase64(encoded);

    expect(decoded).toEqual(originalContent);
  });
});

describe('Test isTextFileType()', () => {
  test('text/* types', () => {
    expect(isTextFileType('text/plain')).toBe(true);
    expect(isTextFileType('text/html')).toBe(true);
    expect(isTextFileType('text/markdown')).toBe(true);
    expect(isTextFileType('text/css')).toBe(true);
  });

  test('known non-text/* text types', () => {
    expect(isTextFileType('application/json')).toBe(true);
    expect(isTextFileType('application/javascript')).toBe(true);
    expect(isTextFileType('application/xml')).toBe(true);
    expect(isTextFileType('application/yaml')).toBe(true);
    expect(isTextFileType('image/svg+xml')).toBe(true);
  });

  test('binary types', () => {
    expect(isTextFileType('image/png')).toBe(false);
    expect(isTextFileType('image/jpeg')).toBe(false);
    expect(isTextFileType('application/pdf')).toBe(false);
    expect(isTextFileType('application/octet-stream')).toBe(false);
    expect(isTextFileType('video/mp4')).toBe(false);
  });
});

describe('Test readAsText()', () => {
  test('reads plain text', async () => {
    const file = new File(['Hello, World!'], 'test.txt', { type: 'text/plain' });

    expect(await readAsText(file)).toEqual('Hello, World!');
  });

  test('converts CRLF to LF', async () => {
    const file = new File(['line1\r\nline2\r\nline3'], 'test.txt', { type: 'text/plain' });

    expect(await readAsText(file)).toEqual('line1\nline2\nline3');
  });

  test('handles empty file', async () => {
    const file = new File([''], 'empty.txt', { type: 'text/plain' });

    expect(await readAsText(file)).toEqual('');
  });

  test('reads Blob', async () => {
    const blob = new Blob(['Blob content'], { type: 'text/plain' });

    expect(await readAsText(blob)).toEqual('Blob content');
  });
});

describe('Test getBlobRegex()', () => {
  test('returns a RegExp', () => {
    const regex = getBlobRegex();

    expect(regex).toBeInstanceOf(RegExp);
  });

  test('with flags', () => {
    const regex = getBlobRegex('gi');

    expect(regex.flags).toContain('g');
    expect(regex.flags).toContain('i');
  });

  test('matches a blob URL with current origin', () => {
    const { origin } = globalThis.location;
    const uuid = '9649bc30-4618-42eb-894e-c6441e7810d6';
    const blobUrl = `blob:${origin}/${uuid}`;
    const regex = getBlobRegex();

    expect(regex.test(blobUrl)).toBe(true);
  });

  test('does not match non-blob URLs', () => {
    const regex = getBlobRegex();

    expect(regex.test('https://example.com')).toBe(false);
    expect(regex.test('data:text/plain;base64,SGVsbG8=')).toBe(false);
  });
});

describe('Test saveFile()', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('saves a File using its name', async () => {
    const link = { click: vi.fn(), href: '', download: '' };

    vi.spyOn(document, 'createElement').mockReturnValue(/** @type {any} */ (link));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const file = new File(['content'], 'photo.jpg', { type: 'image/jpeg' });

    saveFile(file);
    expect(link.download).toEqual('photo.jpg');
    expect(link.href).toEqual('blob:mock');
    expect(link.click).toHaveBeenCalledOnce();
    // `saveFile` revokes the object URL asynchronously to avoid cancelling the download in some
    // browsers; wait a tick before asserting.
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });

  test('saves a Blob with an explicit name', () => {
    const link = { click: vi.fn(), href: '', download: '' };

    vi.spyOn(document, 'createElement').mockReturnValue(/** @type {any} */ (link));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock2');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const blob = new Blob(['data'], { type: 'text/plain' });

    saveFile(blob, 'readme.txt');
    expect(link.download).toEqual('readme.txt');
    expect(link.click).toHaveBeenCalledOnce();
  });

  test('saves a Blob without a name using type-based fallback', () => {
    const link = { click: vi.fn(), href: '', download: '' };

    vi.spyOn(document, 'createElement').mockReturnValue(/** @type {any} */ (link));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock3');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const blob = new Blob(['data'], { type: 'image/png' });

    saveFile(blob); // no name arg; Blob has no .name → falls back to `${Date.now()}.png`
    expect(link.download).toMatch(/^\d+\.png$/);
    expect(link.click).toHaveBeenCalledOnce();
  });

  test('saves a Blob without a type or name without an `undefined` extension', () => {
    const link = { click: vi.fn(), href: '', download: '' };

    vi.spyOn(document, 'createElement').mockReturnValue(/** @type {any} */ (link));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock4');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    saveFile(new Blob(['data']));
    expect(link.download).toMatch(/^\d+$/);

    saveFile(new Blob(['<svg/>'], { type: 'image/svg+xml' }));
    expect(link.download).toMatch(/^\d+\.svg$/);
  });

  test('saves a Blob without a name using the usual extension for its type', () => {
    const link = { click: vi.fn(), href: '', download: '' };

    vi.spyOn(document, 'createElement').mockReturnValue(/** @type {any} */ (link));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock5');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    saveFile(new Blob(['data'], { type: 'text/plain;charset=utf-8' }));
    expect(link.download).toMatch(/^\d+\.txt$/);

    saveFile(new Blob(['data'], { type: 'text/markdown' }));
    expect(link.download).toMatch(/^\d+\.md$/);

    saveFile(new Blob(['data'], { type: 'text/javascript' }));
    expect(link.download).toMatch(/^\d+\.js$/);

    saveFile(new Blob(['data'], { type: 'audio/mpeg' }));
    expect(link.download).toMatch(/^\d+\.mp3$/);

    saveFile(new Blob(['data'], { type: 'application/ld+json' }));
    expect(link.download).toMatch(/^\d+\.jsonld$/);

    // A subtype named like an `Object.prototype` member is not looked up there
    saveFile(new Blob(['data'], { type: 'application/constructor' }));
    expect(link.download).toMatch(/^\d+\.constructor$/);

    // Types that don’t suggest an extension get none
    saveFile(new Blob(['data'], { type: 'application/octet-stream' }));
    expect(link.download).toMatch(/^\d+$/);

    saveFile(new Blob(['data'], { type: 'application/vnd.ms-excel' }));
    expect(link.download).toMatch(/^\d+$/);
  });
});

describe('Test scanFiles()', () => {
  /**
   * @param {File} file
   * @returns {object} A mock file entry with the given file.
   */
  const makeFileEntry = (file) => ({
    name: file.name,
    isFile: true,
    file: (/** @type {(f: File) => void} */ onSuccess) => onSuccess(file),
  });

  /**
   * @param {string} name
   * @param {object[]} children
   * @returns {object} A mock directory entry with the given name and children.
   */
  const makeDirEntry = (name, children) => ({
    name,
    isFile: false,
    createReader: () => {
      let called = false;

      return {
        readEntries: (/** @type {(entries: object[]) => void} */ cb) => {
          if (!called) {
            called = true;
            cb(children);
          } else {
            cb([]);
          }
        },
      };
    },
  });

  test('returns files sorted by name', async () => {
    const fileB = new File(['b'], 'b.txt', { type: 'text/plain' });
    const fileA = new File(['a'], 'a.txt', { type: 'text/plain' });

    const items = [
      { webkitGetAsEntry: () => makeFileEntry(fileB) },
      { webkitGetAsEntry: () => makeFileEntry(fileA) },
    ];

    const result = await scanFiles(/** @type {any} */ ({ items }));

    expect(result.map((f) => f.name)).toEqual(['a.txt', 'b.txt']);
  });

  test('skips hidden files', async () => {
    const hidden = new File(['x'], '.hidden', { type: 'text/plain' });
    const visible = new File(['y'], 'visible.txt', { type: 'text/plain' });

    const items = [
      { webkitGetAsEntry: () => makeFileEntry(hidden) },
      { webkitGetAsEntry: () => makeFileEntry(visible) },
    ];

    const result = await scanFiles(/** @type {any} */ ({ items }));

    expect(result.map((f) => f.name)).toEqual(['visible.txt']);
  });

  test('filters by accept type', async () => {
    const img = new File(['i'], 'photo.png', { type: 'image/png' });
    const txt = new File(['t'], 'readme.txt', { type: 'text/plain' });

    const items = [
      { webkitGetAsEntry: () => makeFileEntry(img) },
      { webkitGetAsEntry: () => makeFileEntry(txt) },
    ];

    const result = await scanFiles(/** @type {any} */ ({ items }), { accept: 'image/*' });

    expect(result.map((f) => f.name)).toEqual(['photo.png']);
  });

  test('tolerates whitespace around accept specifiers', async () => {
    const img = new File(['i'], 'photo.png', { type: 'image/png' });
    const txt = new File(['t'], 'readme.txt', { type: 'text/plain' });
    const pdf = new File(['p'], 'doc.pdf', { type: 'application/pdf' });
    const items = [img, txt, pdf].map((file) => ({ webkitGetAsEntry: () => makeFileEntry(file) }));

    const result = await scanFiles(/** @type {any} */ ({ items }), {
      accept: ' image/png , .txt ,',
    });

    expect(result.map((f) => f.name)).toEqual(['photo.png', 'readme.txt']);
  });

  test('recurses into directories', async () => {
    const fileC = new File(['c'], 'c.txt', { type: 'text/plain' });
    const fileD = new File(['d'], 'd.txt', { type: 'text/plain' });
    const dirEntry = makeDirEntry('subdir', [makeFileEntry(fileD)]);

    const items = [
      { webkitGetAsEntry: () => makeFileEntry(fileC) },
      { webkitGetAsEntry: () => dirEntry },
    ];

    const result = await scanFiles(/** @type {any} */ ({ items }));

    expect(result.map((f) => f.name)).toEqual(['c.txt', 'd.txt']);
  });

  test('skips items with no entry', async () => {
    const file = new File(['x'], 'x.txt', { type: 'text/plain' });

    const items = [
      { webkitGetAsEntry: () => null },
      { webkitGetAsEntry: () => makeFileEntry(file) },
    ];

    const result = await scanFiles(/** @type {any} */ ({ items }));

    expect(result.map((f) => f.name)).toEqual(['x.txt']);
  });
});
