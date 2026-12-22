import { IDBKeyRange, indexedDB } from 'fake-indexeddb';
import { describe, expect, test, vi } from 'vitest';
import IndexedDB from './indexed-db.js';

// https://github.com/vitest-dev/vitest/discussions/908
globalThis.indexedDB = indexedDB;

describe('Test IndexedDB', () => {
  test('Without options', async () => {
    const db = new IndexedDB('vite', 'test-1');

    expect(await db.keys()).toEqual([]);
    expect(await db.set('one', 1)).toEqual('one');
    expect(await db.set('two', '2')).toEqual('two');
    expect(await db.set('three', true)).toEqual('three');
    expect(await db.set('four', [1, 2, 3])).toEqual('four');
    expect(await db.set('five', { a: 1, b: 2 })).toEqual('five');

    expect(await db.get('none')).toEqual(undefined);
    expect(await db.get('one')).toEqual(1);
    expect(await db.get('two')).toEqual('2');
    expect(await db.get('three')).toEqual(true);
    expect(await db.get('four')).toEqual([1, 2, 3]);
    expect(await db.get('five')).toEqual({ a: 1, b: 2 });

    expect(await db.keys()).toEqual(['five', 'four', 'one', 'three', 'two']);
    expect(await db.values()).toEqual([{ a: 1, b: 2 }, [1, 2, 3], 1, true, '2']);
    expect(await db.entries()).toEqual([
      ['five', { a: 1, b: 2 }],
      ['four', [1, 2, 3]],
      ['one', 1],
      ['three', true],
      ['two', '2'],
    ]);

    expect(await db.delete('one')).toEqual(undefined);
    expect(await db.keys()).toEqual(['five', 'four', 'three', 'two']);
    expect(await db.deleteEntries(['two', 'three'])).toEqual(undefined);
    expect(await db.keys()).toEqual(['five', 'four']);
    expect(await db.clear()).toEqual(undefined);
    expect(await db.keys()).toEqual([]);
  });

  test('saveEntries', async () => {
    const db = new IndexedDB('vite', 'test-6');

    await db.saveEntries([
      ['alpha', 100],
      ['beta', 200],
      ['gamma', 300],
    ]);

    expect(await db.get('alpha')).toEqual(100);
    expect(await db.get('beta')).toEqual(200);
    expect(await db.get('gamma')).toEqual(300);
    expect(await db.keys()).toEqual(['alpha', 'beta', 'gamma']);
  });

  test('Auto generating keys', async () => {
    const db = new IndexedDB('vite', 'test-2', { keyPath: 'id', autoIncrement: true });

    expect(await db.put({ title: 'one' })).toEqual(1);
    expect(await db.put({ title: 'two' })).toEqual(2);
    expect(await db.put({ title: 'three' })).toEqual(3);

    expect(await db.get(1)).toEqual({ id: 1, title: 'one' });
    expect(await db.get(2)).toEqual({ id: 2, title: 'two' });
    expect(await db.get(3)).toEqual({ id: 3, title: 'three' });

    expect(await db.keys()).toEqual([1, 2, 3]);
    expect(await db.delete(2)).toEqual(undefined);
    expect(await db.keys()).toEqual([1, 3]);
  });

  test('Composite key', async () => {
    const db = new IndexedDB('vite', 'test-3', { keyPath: ['userId', 'productId'] });

    expect(await db.put({ userId: 123, productId: 456 })).toEqual([123, 456]);
    expect(await db.put({ userId: 234, productId: 567 })).toEqual([234, 567]);

    expect(await db.get([123, 456])).toEqual({ userId: 123, productId: 456 });
    expect(await db.get([234, 567])).toEqual({ userId: 234, productId: 567 });

    expect(await db.keys()).toEqual([
      [123, 456],
      [234, 567],
    ]);
    expect(await db.delete([123, 456])).toEqual(undefined);
    expect(await db.keys()).toEqual([[234, 567]]);
  });

  test('Find items', async () => {
    const db = new IndexedDB('vite', 'test-4', {
      keyPath: 'id',
      autoIncrement: true,
      indexes: [{ name: 'year', keyPath: 'year' }],
    });

    expect(await db.put({ year: 2023, category: 'book' })).toEqual(1);
    expect(await db.put({ year: 2024, category: 'book' })).toEqual(2);
    expect(await db.put({ year: 2025, category: 'book' })).toEqual(3);
    expect(await db.put({ year: 2023, category: 'software' })).toEqual(4);
    expect(await db.put({ year: 2024, category: 'software' })).toEqual(5);
    expect(await db.put({ year: 2025, category: 'software' })).toEqual(6);

    expect(await db.find(({ year }) => year === 2023)).toEqual({
      id: 1,
      year: 2023,
      category: 'book',
    });
    expect(await db.find(undefined, { index: 'year', query: IDBKeyRange.only(2024) })).toEqual({
      id: 2,
      year: 2024,
      category: 'book',
    });
    expect(await db.find(({ year }) => year === 2022)).toEqual(undefined);
    expect(await db.findLast(({ year }) => year === 2024)).toEqual({
      id: 5,
      year: 2024,
      category: 'software',
    });
    expect(
      await db.findLast(undefined, { index: 'year', query: IDBKeyRange.bound(2024, 2025) }),
    ).toEqual({
      id: 6,
      year: 2025,
      category: 'software',
    });
    expect(await db.filter(({ category, year }) => category === 'software' && year < 2025)).toEqual(
      [
        {
          id: 4,
          year: 2023,
          category: 'software',
        },
        {
          id: 5,
          year: 2024,
          category: 'software',
        },
      ],
    );
    expect(
      await db.filter(({ category }) => category === 'book', {
        index: 'year',
        query: IDBKeyRange.bound(2024, 2025),
      }),
    ).toEqual([
      {
        id: 2,
        year: 2024,
        category: 'book',
      },
      {
        id: 3,
        year: 2025,
        category: 'book',
      },
    ]);
    expect(await db.filter(({ category }) => category === 'tablet')).toEqual([]);
    // Without a callback, every record (optionally narrowed by the index query) is returned
    expect(await db.filter()).toEqual(await db.values());
    expect(await db.filter(undefined, { index: 'year', query: 2023 })).toEqual([
      { id: 1, year: 2023, category: 'book' },
      { id: 4, year: 2023, category: 'software' },
    ]);
  });

  test('Upgrading existing store with a new index', async () => {
    // First access: creates the store with a 'year' index
    const db1 = new IndexedDB('vite', 'test-8', {
      keyPath: 'id',
      autoIncrement: true,
      indexes: [{ name: 'year', keyPath: 'year' }],
    });

    expect(await db1.put({ year: 2023, title: 'one' })).toEqual(1);
    expect(await db1.keys()).toEqual([1]);

    // Second access: same db/store, but requests an additional 'title' index.
    // This triggers onupgradeneeded where:
    //   - objectStoreNames.contains('test-8') is TRUE  → takes the existing-store branch
    //   - 'year' already exists → !indexNames.contains('year') is false → skipped
    //   - 'title' is new → created
    const db2 = new IndexedDB('vite', 'test-8', {
      keyPath: 'id',
      autoIncrement: true,
      indexes: [
        { name: 'year', keyPath: 'year' },
        { name: 'title', keyPath: 'title' },
      ],
    });

    expect(await db2.keys()).toEqual([1]);
    expect(await db2.get(1)).toEqual({ id: 1, year: 2023, title: 'one' });
  });
});

describe('Error paths', () => {
  test('rejects when indexedDB.open fails', async () => {
    const error = new DOMException('Open failed', 'UnknownError');
    const originalIndexedDB = globalThis.indexedDB;

    /** @type {any} */ (globalThis).indexedDB = {
      open() {
        const request = /** @type {any} */ ({
          onupgradeneeded: null,
          onsuccess: null,
          onerror: null,
        });

        setTimeout(() => {
          Object.defineProperty(request, 'error', { value: error });
          request.onerror?.();
        }, 0);

        return request;
      },
    };

    const db = new IndexedDB('fail-open', 'fail-store');

    try {
      await expect(db.keys()).rejects.toBe(error);
    } finally {
      /** @type {any} */ (globalThis).indexedDB = originalIndexedDB;
    }
  });

  test('rejects when a transaction errors', async () => {
    const error = new DOMException('Transaction failed', 'UnknownError');
    const originalIndexedDB = globalThis.indexedDB;
    let txCallCount = 0;

    const fakeDB = {
      version: 1,
      objectStoreNames: { contains: () => true },
      onversionchange: null,
      close() {},
      transaction() {
        txCallCount += 1;

        // First call is from #getDatabase() to check existing indexes
        if (txCallCount === 1) {
          return { objectStore: () => ({ indexNames: { contains: () => true } }) };
        }

        // Second call is from #query — fire onerror to trigger rejection
        const tx = /** @type {any} */ ({
          objectStore: () => ({ getAllKeys: () => ({}) }),
          get error() {
            return error;
          },
        });

        setTimeout(() => tx.onerror?.(), 0);

        return tx;
      },
    };

    const fakeRequest = /** @type {any} */ ({
      result: fakeDB,
      onupgradeneeded: null,
      onsuccess: null,
      onerror: null,
    });

    /** @type {any} */ (globalThis).indexedDB = {
      open() {
        setTimeout(() => fakeRequest.onsuccess?.(), 0);

        return fakeRequest;
      },
    };

    const db = new IndexedDB('tx-fail', 'tx-store');

    try {
      await expect(db.keys()).rejects.toBe(error);
    } finally {
      /** @type {any} */ (globalThis).indexedDB = originalIndexedDB;
    }
  });

  test('entries(), find(), findLast(), filter() reject when database fails to open', async () => {
    const error = new DOMException('Open failed', 'UnknownError');
    const originalIndexedDB = globalThis.indexedDB;

    /** @type {any} */ (globalThis).indexedDB = {
      open() {
        const request = /** @type {any} */ ({
          onupgradeneeded: null,
          onsuccess: null,
          onerror: null,
        });

        setTimeout(() => {
          Object.defineProperty(request, 'error', { value: error });
          request.onerror?.();
        }, 0);

        return request;
      },
    };

    const db = new IndexedDB('fail-cursor', 'fail-store');

    try {
      await expect(db.entries()).rejects.toBe(error);
      await expect(db.find()).rejects.toBe(error);
      await expect(db.findLast()).rejects.toBe(error);
      await expect(db.filter()).rejects.toBe(error);
    } finally {
      /** @type {any} */ (globalThis).indexedDB = originalIndexedDB;
    }
  });

  test('rejects when a write transaction aborts', async () => {
    const error = new DOMException('Aborted', 'AbortError');
    const originalIndexedDB = globalThis.indexedDB;
    let txCallCount = 0;

    const fakeDB = {
      version: 1,
      objectStoreNames: { contains: () => true },
      onversionchange: null,
      close() {},
      transaction() {
        txCallCount += 1;

        // First call is from #getDatabase() checking existing indexes
        if (txCallCount === 1) {
          return { objectStore: () => ({ indexNames: { contains: () => true } }) };
        }

        // Subsequent call is from #query — fire onabort to trigger rejection
        const tx = /** @type {any} */ ({
          objectStore: () => ({ put: () => ({}) }),
          get error() {
            return error;
          },
        });

        setTimeout(() => tx.onabort?.(), 0);

        return tx;
      },
    };

    const fakeRequest = /** @type {any} */ ({
      result: fakeDB,
      onupgradeneeded: null,
      onsuccess: null,
      onerror: null,
    });

    /** @type {any} */ (globalThis).indexedDB = {
      open() {
        setTimeout(() => fakeRequest.onsuccess?.(), 0);

        return fakeRequest;
      },
    };

    const db = new IndexedDB('abort-fail', 'abort-store');

    try {
      await expect(db.set('k', 'v')).rejects.toBe(error);
    } finally {
      /** @type {any} */ (globalThis).indexedDB = originalIndexedDB;
    }
  });

  test('concurrent first calls share a single database open', async () => {
    // Before the fix, two concurrent calls would each invoke `#getDatabase()` and potentially
    // bump the DB version independently. Now the in-flight promise is cached.
    let openCallCount = 0;
    const originalOpen = globalThis.indexedDB.open.bind(globalThis.indexedDB);

    /** @type {any} */ (globalThis.indexedDB).open = (/** @type {any[]} */ ...args) => {
      openCallCount += 1;

      return /** @type {any} */ (originalOpen)(...args);
    };

    try {
      const db = new IndexedDB('concurrent-open', 'concurrent-store');
      const [k1, k2] = await Promise.all([db.keys(), db.keys()]);

      expect(k1).toEqual([]);
      expect(k2).toEqual([]);
      // Each new IndexedDB instance calls open twice in #getDatabase (once to check indexes,
      // and potentially once more to upgrade). The critical point: concurrent #query calls
      // must NOT each trigger an independent #getDatabase sequence.
      // Without the fix, we'd see ~4 open calls; with the fix, 2.
      expect(openCallCount).toBeLessThanOrEqual(2);
    } finally {
      /** @type {any} */ (globalThis.indexedDB).open = originalOpen;
    }
  });

  test('Concurrent upgrades from instances using different stores in the same database', async () => {
    const dbName = 'concurrent-upgrade';

    // Create the database with an unrelated store first so both instances below need an upgrade
    // from the same starting version.
    await new IndexedDB(dbName, 'store-0').keys();

    const db1 = new IndexedDB(dbName, 'store-1');
    const db2 = new IndexedDB(dbName, 'store-2');

    await Promise.all([db1.set('a', 1), db2.set('b', 2)]);

    expect(await db1.get('a')).toEqual(1);
    expect(await db2.get('b')).toEqual(2);
  });

  /**
   * Make the next versioned `indexedDB.open()` call fail with the given error, passing every other
   * call through to the real implementation.
   * @param {DOMException} error Error to fail with.
   * @returns {{ restore: () => void, calls: any[][] }} Restore function and recorded call args.
   */
  const failNextVersionedOpen = (error) => {
    const originalOpen = globalThis.indexedDB.open.bind(globalThis.indexedDB);
    /** @type {any[][]} */
    const calls = [];
    let failed = false;

    /** @type {any} */ (globalThis.indexedDB).open = (/** @type {any[]} */ ...args) => {
      calls.push(args);

      if (args[1] !== undefined && !failed) {
        failed = true;

        const request = /** @type {any} */ ({ onupgradeneeded: null, onsuccess: null });

        setTimeout(() => {
          Object.defineProperty(request, 'error', { value: error });
          request.onerror?.();
        }, 0);

        return request;
      }

      return /** @type {any} */ (originalOpen)(...args);
    };

    return {
      calls,
      restore: () => {
        /** @type {any} */ (globalThis.indexedDB).open = originalOpen;
      },
    };
  };

  test('retries the upgrade when the database version moved on (VersionError)', async () => {
    const dbName = 'version-error';

    // Create the database without our store so an upgrade is needed
    await new IndexedDB(dbName, 'other-store').keys();

    const { calls, restore } = failNextVersionedOpen(
      new DOMException('Requested version is less than the existing version', 'VersionError'),
    );

    try {
      const db = new IndexedDB(dbName, 'my-store');

      expect(await db.set('key', 'value')).toEqual('key');
      expect(await db.get('key')).toEqual('value');
      // Initial open, failed upgrade, reopen at the current version, successful upgrade
      expect(calls.map(([, version]) => version)).toEqual([undefined, 2, undefined, 2]);
    } finally {
      restore();
    }
  });

  test('rejects when the upgrade fails with an error other than VersionError', async () => {
    const dbName = 'upgrade-error';
    const error = new DOMException('Upgrade failed', 'UnknownError');

    await new IndexedDB(dbName, 'other-store').keys();

    const { restore } = failNextVersionedOpen(error);

    try {
      await expect(new IndexedDB(dbName, 'my-store').keys()).rejects.toBe(error);
    } finally {
      restore();
    }
  });

  test('reopens the database after the browser closes the connection', async () => {
    const originalOpen = globalThis.indexedDB.open.bind(globalThis.indexedDB);
    /** @type {any[]} */
    const requests = [];

    /** @type {any} */ (globalThis.indexedDB).open = (/** @type {any[]} */ ...args) => {
      const request = /** @type {any} */ (originalOpen)(...args);

      requests.push(request);

      return request;
    };

    try {
      const db = new IndexedDB('closed-by-browser', 'store');

      await db.set('key', 'value');
      expect(requests).toHaveLength(1);

      // Simulate an abnormal close, e.g. when site data is cleared
      const database = requests[0].result;

      database.close();
      database.onclose();

      expect(await db.get('key')).toEqual('value');
      expect(requests).toHaveLength(2);
    } finally {
      /** @type {any} */ (globalThis.indexedDB).open = originalOpen;
    }
  });
});

/**
 * Open a raw connection that, unlike this class, ignores `versionchange`.
 * @param {string} name Database name.
 * @returns {Promise<IDBDatabase>} Database.
 */
const openRaw = (name) =>
  new Promise((resolve) => {
    const request = globalThis.indexedDB.open(name);

    request.onsuccess = () => {
      resolve(request.result);
    };
  });

/**
 * Let fake-indexeddb process the pending requests. It doesn’t use the timers faked by the tests.
 */
const flushRequests = async () => {
  for (let i = 0; i < 20; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
  }
};

describe('All-or-nothing writes', () => {
  test('saveEntries() commits nothing if a value can’t be cloned', async () => {
    const db = new IndexedDB('atomic', 'save');

    await db.set('a', 'old');

    await expect(
      db.saveEntries([
        ['a', 'new'],
        ['b', 2],
        ['c', () => {}],
      ]),
    ).rejects.toMatchObject({ name: 'DataCloneError' });

    expect(await db.entries()).toEqual([['a', 'old']]);
  });

  test('saveEntries() commits nothing if a key is invalid', async () => {
    const db = new IndexedDB('atomic', 'save-key');

    await expect(
      db.saveEntries([
        ['a', 1],
        [{}, 2],
      ]),
    ).rejects.toMatchObject({ name: 'DataError' });

    expect(await db.keys()).toEqual([]);
  });

  test('deleteEntries() deletes nothing if a key is invalid', async () => {
    const db = new IndexedDB('atomic', 'delete');

    await db.set('a', 1);
    await expect(db.deleteEntries(['a', {}])).rejects.toMatchObject({ name: 'DataError' });

    expect(await db.keys()).toEqual(['a']);
  });
});

describe('Multiple connections', () => {
  test('upgrades while another instance holds a connection, without losing writes', async () => {
    // Like two tabs open on the same site
    const first = new IndexedDB('two-tabs', 'account-1');

    await first.set('a', 1);

    const second = new IndexedDB('two-tabs', 'account-2');
    const [, key] = await Promise.all([first.set('b', 2), second.set('c', 3)]);

    expect(key).toBe('c');
    // The first connection was closed for the upgrade, and is reopened
    await first.set('d', 4);
    expect(await first.keys()).toEqual(['a', 'b', 'd']);
    expect(await second.keys()).toEqual(['c']);
  });

  test('gives up if an upgrade stays blocked, and recovers once unblocked', async () => {
    const name = 'blocked-upgrade';

    await new IndexedDB(name, 'store-1').set('a', 1);

    const blocker = await openRaw(name);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    try {
      const blocked = new IndexedDB(name, 'store-2').set('b', 2);

      blocked.catch(() => {});
      await flushRequests();

      // Queued behind the blocked request, so it gets no `blocked` event
      const queued = new IndexedDB(name, 'store-1').get('a');
      const results = Promise.allSettled([blocked, queued]);

      await flushRequests();
      await vi.advanceTimersByTimeAsync(10_000);

      expect(await results).toMatchObject([
        { status: 'rejected', reason: { name: 'TimeoutError' } },
        { status: 'rejected', reason: { name: 'TimeoutError' } },
      ]);
    } finally {
      vi.useRealTimers();
      blocker.close();
    }

    const db = new IndexedDB(name, 'store-2');

    await db.set('b', 2);
    expect(await db.get('b')).toBe(2);
    expect(await new IndexedDB(name, 'store-1').get('a')).toBe(1);
    // Another upgrade would be blocked if a connection that succeeded late had been left open
    await new IndexedDB(name, 'store-3').set('c', 3);
  });
});
