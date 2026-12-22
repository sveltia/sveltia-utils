import { describe, expect, test } from 'vitest';
import {
  compare,
  escapeRegExp,
  isHttpURL,
  isURL,
  stripSlashes,
  stripTags,
  truncate,
} from './string.js';

describe('Test escapeRegExp()', () => {
  test('no special characters', () => {
    expect(escapeRegExp('hello')).toEqual('hello');
    expect(escapeRegExp('abc123')).toEqual('abc123');
  });

  test('special regex characters', () => {
    expect(escapeRegExp('.')).toEqual('\\.');
    expect(escapeRegExp('*')).toEqual('\\*');
    expect(escapeRegExp('+')).toEqual('\\+');
    expect(escapeRegExp('?')).toEqual('\\?');
    expect(escapeRegExp('^')).toEqual('\\^');
    expect(escapeRegExp('$')).toEqual('\\$');
    expect(escapeRegExp('{')).toEqual('\\{');
    expect(escapeRegExp('}')).toEqual('\\}');
    expect(escapeRegExp('(')).toEqual('\\(');
    expect(escapeRegExp(')')).toEqual('\\)');
    expect(escapeRegExp('|')).toEqual('\\|');
    expect(escapeRegExp('[')).toEqual('\\[');
    expect(escapeRegExp(']')).toEqual('\\]');
    expect(escapeRegExp('\\')).toEqual('\\\\');
  });

  test('mixed string', () => {
    expect(escapeRegExp('foo.bar*baz')).toEqual('foo\\.bar\\*baz');
    expect(escapeRegExp('https://example.com')).toEqual('https://example\\.com');
    expect(escapeRegExp('(test)')).toEqual('\\(test\\)');
  });

  test('escaped string works in RegExp', () => {
    const escaped = escapeRegExp('hello.world');
    const regex = new RegExp(escaped);

    expect(regex.test('hello.world')).toBe(true);
    expect(regex.test('helloxworld')).toBe(false);
  });
});

describe('Test truncate()', () => {
  test('string shorter than max', () => {
    expect(truncate('Hello', 10)).toEqual('Hello');
    expect(truncate('Hi', 5)).toEqual('Hi');
  });

  test('string equal to max', () => {
    expect(truncate('Hello', 5)).toEqual('Hello');
  });

  test('string longer than max', () => {
    expect(truncate('Hello, World!', 5)).toEqual('Hello…');
    expect(truncate('Hello, World!', 7)).toEqual('Hello,…');
  });

  test('custom ellipsis', () => {
    expect(truncate('Hello, World!', 5, { ellipsis: '...' })).toEqual('Hello...');
    expect(truncate('Hello, World!', 5, { ellipsis: '' })).toEqual('Hello');
  });

  test('emoji and Unicode (counts by code points)', () => {
    expect(truncate('🎉🎊🎈', 2)).toEqual('🎉🎊…');
    expect(truncate('こんにちは', 3)).toEqual('こんに…');
  });

  test('multi-unit characters exactly filling max are not marked as truncated', () => {
    // Each emoji is a surrogate pair, so the UTF-16 `length` (4) exceeds `max` even though the
    // string is only 2 code points long. No ellipsis should be appended.
    expect(truncate('🎉🎊', 2)).toEqual('🎉🎊');
    expect(truncate('🎉', 1)).toEqual('🎉');
    // One code point past `max` — the ellipsis comes back.
    expect(truncate('🎉🎊', 1)).toEqual('🎉…');
  });

  test('empty string', () => {
    expect(truncate('', 5)).toEqual('');
  });

  test('surrounding whitespace does not trigger the ellipsis', () => {
    expect(truncate('abc   ', 4)).toEqual('abc');
    expect(truncate('   abc', 4)).toEqual('abc');
    expect(truncate('  Hello, World!  ', 5)).toEqual('Hello…');
  });
});

describe('Test stripSlashes()', () => {
  test('no slashes', () => {
    expect(stripSlashes('foo/bar')).toEqual('foo/bar');
    expect(stripSlashes('hello')).toEqual('hello');
  });

  test('leading slashes', () => {
    expect(stripSlashes('/foo/bar')).toEqual('foo/bar');
    expect(stripSlashes('///foo/bar')).toEqual('foo/bar');
  });

  test('trailing slashes', () => {
    expect(stripSlashes('foo/bar/')).toEqual('foo/bar');
    expect(stripSlashes('foo/bar///')).toEqual('foo/bar');
  });

  test('both leading and trailing slashes', () => {
    expect(stripSlashes('/foo/bar/')).toEqual('foo/bar');
    expect(stripSlashes('///foo/bar///')).toEqual('foo/bar');
  });

  test('empty string', () => {
    expect(stripSlashes('')).toEqual('');
    expect(stripSlashes('/')).toEqual('');
    expect(stripSlashes('///')).toEqual('');
  });

  test('inner slashes are kept', () => {
    expect(stripSlashes('//a///b//')).toEqual('a///b');
  });

  test('long run of inner slashes takes linear time', () => {
    const input = `a${'/'.repeat(200_000)}a`;
    const start = performance.now();

    expect(stripSlashes(input)).toEqual(input);
    // A quadratic implementation takes tens of seconds
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe('Test stripTags()', () => {
  test('no tags', () => {
    expect(stripTags('Hello, World!')).toEqual('Hello, World!');
    expect(stripTags('plain text')).toEqual('plain text');
  });

  test('simple tags', () => {
    expect(stripTags('<div>Hello</div>')).toEqual('Hello');
    expect(stripTags('<p>Paragraph</p>')).toEqual('Paragraph');
    expect(stripTags('<b>Bold</b>')).toEqual('Bold');
  });

  test('nested tags', () => {
    expect(stripTags('<div><p>Nested</p></div>')).toEqual('Nested');
    expect(stripTags('<ul><li>item 1</li><li>item 2</li></ul>')).toEqual('item 1item 2');
  });

  test('empty string', () => {
    expect(stripTags('')).toEqual('');
  });

  test('tags only', () => {
    expect(stripTags('<br/>')).toEqual('');
    expect(stripTags('<hr>')).toEqual('');
  });
});

describe('Test isURL()', () => {
  test('valid URLs', () => {
    expect(isURL('https://example.com')).toBe(true);
    expect(isURL('http://example.com')).toBe(true);
    expect(isURL('https://example.com/path?query=1#hash')).toBe(true);
    expect(isURL('ftp://files.example.com')).toBe(true);
  });

  test('invalid URLs', () => {
    expect(isURL('not a url')).toBe(false);
    expect(isURL('example.com')).toBe(false);
    expect(isURL('')).toBe(false);
    expect(isURL('just text')).toBe(false);
  });

  test('URLs with whitespace are invalid', () => {
    expect(isURL('https://example.com ')).toBe(false);
    expect(isURL(' https://example.com')).toBe(false);
    expect(isURL('https://example .com')).toBe(false);
    expect(isURL('https://example.com\nhttps://example.com')).toBe(false);
    expect(isURL('https://example.com\t')).toBe(false);
    expect(isURL('\nhttps://example.com')).toBe(false);
  });
});

/* eslint-disable no-script-url -- the schemes to be rejected */
describe('Test isHttpURL()', () => {
  test('HTTP and HTTPS URLs', () => {
    expect(isHttpURL('https://example.com')).toBe(true);
    expect(isHttpURL('http://example.com/path?query=1#hash')).toBe(true);
    expect(isHttpURL('HTTPS://EXAMPLE.COM')).toBe(true);
  });

  test('other schemes', () => {
    expect(isHttpURL('javascript:alert(1)')).toBe(false);
    expect(isHttpURL('JavaScript:alert(1)')).toBe(false);
    expect(isHttpURL('data:text/html,<p></p>')).toBe(false);
    expect(isHttpURL('ftp://files.example.com')).toBe(false);
    expect(isHttpURL('blob:https://example.com/id')).toBe(false);
  });

  test('not URLs', () => {
    expect(isHttpURL('')).toBe(false);
    expect(isHttpURL('example.com')).toBe(false);
    expect(isHttpURL('//example.com')).toBe(false);
    expect(isHttpURL(' https://example.com')).toBe(false);
  });
});

/* eslint-enable no-script-url */

describe('Test compare()', () => {
  test('simple', () => {
    expect(['Lorem', 'ipsum'].sort(compare)).toEqual(['ipsum', 'Lorem']);
    expect(
      ['sample-1.jpg', 'sample-10.jpg', 'sample-99.jpg', 'sample-2.jpg'].sort(compare),
    ).toEqual(['sample-1.jpg', 'sample-2.jpg', 'sample-10.jpg', 'sample-99.jpg']);
  });
});
