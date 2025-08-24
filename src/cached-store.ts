import { Store, Result } from './store';

/**
 * CachedStore - The Facade that hides two storage backends
 * Implements read-through and write-through caching
 */
export class CachedStore implements Store {
  constructor(
    private readonly primary: Store,    
    private readonly secondary: Store
  ) {}

  /**
   * get: Check primary first, then secondary
   * If found in secondary, promote to primary (read-through cache)
   */
  async get<T = unknown>(key: string): Promise<Result<T>> {
    // Step 1: Check primary cache first
    const primaryResult = await this.primary.get<T>(key);
    
    if (primaryResult.kind === "ok") {
      // Cache hit! Return immediately
      return primaryResult;
    }
    
    if (primaryResult.kind === "io_error") {
      // Primary store has issues, but continue to secondary
    }
    
    // Step 2: Primary miss, check secondary
    const secondaryResult = await this.secondary.get<T>(key);
    
    if (secondaryResult.kind === "ok") {
      // Found in secondary! Promote to primary (write-through)
      await this.primary.set(key, secondaryResult.value as Readonly <T>);
    }
    
    return secondaryResult;
  }

  /**
   * set: Write to both stores (write-through)
   * Single key-value pair OR bulk entries
   */
  async set<T = unknown>(
    keyOrEntries: string | Readonly<Record<string, Readonly<T>>>,
    valueOrOpts?: Readonly<T> | Readonly<{ ttlMs?: number }>,
    opts?: Readonly<{ ttlMs?: number }>
  ): Promise<Result<true>> {
    
    // Write to both stores
    const [primaryResult, secondaryResult] = await Promise.all([
      this.callSet(this.primary, keyOrEntries, valueOrOpts, opts),
      this.callSet(this.secondary, keyOrEntries, valueOrOpts, opts)
    ]);
    
    if (primaryResult.kind === "io_error") {
      return primaryResult;
    }
    
    if (secondaryResult.kind === "io_error") {
      return secondaryResult;
    }
    
    return { kind: "ok", value: true };
  }

  /**
   * delete: Remove from both stores
   */
  async delete(key: string): Promise<Result<true>> {
    // Delete from both stores
    const [primaryResult, secondaryResult] = await Promise.all([
      this.primary.delete(key),
      this.secondary.delete(key)
    ]);
    
    // Check results - if either failed, return the error
    if (primaryResult.kind === "io_error") {
      return primaryResult;
    }
    
    if (secondaryResult.kind === "io_error") {
      return secondaryResult;
    }
    
    // Both succeeded (or key didn't exist, which is fine)
    return { kind: "ok", value: true };
  }

  /**
   * Helper method to call set with proper type casting
   * This handles the overload complexity
   */
  private async callSet<T>(
    store: Store,
    keyOrEntries: string | Readonly<Record<string, Readonly<T>>>,
    valueOrOpts?: Readonly<T> | Readonly<{ ttlMs?: number }>,
    opts?: Readonly<{ ttlMs?: number }>
  ): Promise<Result<true>> {
    
    if (typeof keyOrEntries === 'string') {
      // Single key-value case
      const key = keyOrEntries;
      const value = valueOrOpts as Readonly<T>;
      const options = opts;
      
      return store.set(key, value, options);
    } else {
      // Bulk entries case
      const entries = keyOrEntries;
      const options = valueOrOpts as Readonly<{ ttlMs?: number }> | undefined;
      
      return store.set(entries, options);
    }
  }
}