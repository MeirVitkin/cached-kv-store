import { promises as fs } from 'fs';
import { MemoryStore } from './memory-store';
import { JsonFileStore } from './file-store';
import { CachedStore } from './cached-store';

describe('CachedStore Facade', () => {
  let cachedStore: CachedStore;
  let memoryStore: MemoryStore;
  let fileStore: JsonFileStore;
  const testFile = './test-data.jsonl';

  beforeEach(async () => {
    // Clean up test file before each test
    try {
      await fs.unlink(testFile);
    } catch (error) {
      // File doesn't exist, that's fine
    }

    // Create fresh instances
    memoryStore = new MemoryStore();
    fileStore = new JsonFileStore(testFile);
    cachedStore = new CachedStore(memoryStore, fileStore);
  });

  afterEach(async () => {
    // Clean up test file after each test
    try {
      await fs.unlink(testFile);
    } catch (error) {
      // File doesn't exist, that's fine
    }
  });

  /**
   * Test 1: Miss path - get on empty facade should return not_found
   */
  test('should return not_found when getting from empty facade', async () => {
    const result = await cachedStore.get('nonexistent-key');
    
    expect(result).toEqual({
      kind: 'not_found'
    });
  });

  /**
   * Test 2: Hit + types - set then get with proper typing
   */
  test('should set and get with proper types', async () => {
    // Set a typed value
    const setResult = await cachedStore.set('u:1', { id: 1 });
    
    // Verify set succeeded
    expect(setResult).toEqual({
      kind: 'ok',
      value: true
    });
    
    // Get with explicit type
    const getResult = await cachedStore.get<{ id: number }>('u:1');
    
    // Verify we got the correct value and type
    expect(getResult).toEqual({
      kind: 'ok',
      value: { id: 1 }
    });
    
    // TypeScript should know this is {id: number}
    if (getResult.kind === 'ok') {
      // This line helps verify TypeScript typing works
      const id: number = getResult.value.id;
      expect(id).toBe(1);
    }
  });

  /**
   * Test 3: Read-through - write to secondary only, facade should promote to primary
   */
  test('should implement read-through caching from secondary to primary', async () => {
    const testKey = 'read-through-test';
    const testValue = { data: 'test-data', timestamp: Date.now() };
    
    // Step 1: Write ONLY to secondary store (bypassing facade)
    const secondarySetResult = await fileStore.set(testKey, testValue);
    expect(secondarySetResult.kind).toBe('ok');
    
    // Step 2: Verify primary store doesn't have it (direct check)
    const primaryCheckResult = await memoryStore.get(testKey);
    expect(primaryCheckResult.kind).toBe('not_found');
    
    // Step 3: Get through facade - should find in secondary and promote to primary
    const facadeGetResult = await cachedStore.get<typeof testValue>(testKey);
    
    expect(facadeGetResult).toEqual({
      kind: 'ok',
      value: testValue
    });
    
    // Step 4: Verify promotion happened - primary should now have it
    const primaryAfterPromotion = await memoryStore.get<typeof testValue>(testKey);
    expect(primaryAfterPromotion).toEqual({
      kind: 'ok',
      value: testValue
    });
    
    // Step 5: Make file unavailable by deleting it
    await fs.unlink(testFile);
    
    // Step 6: Second get should still work (from primary cache)
    const secondGetResult = await cachedStore.get<typeof testValue>(testKey);
    expect(secondGetResult).toEqual({
      kind: 'ok',
      value: testValue
    });
    
    // This proves the data was promoted to primary and survives file deletion
  });
});

