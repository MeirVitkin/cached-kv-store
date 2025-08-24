import { Store, Result } from './store';

interface MemoryEntry {
  json: string;
  expiresAt?: number;
}

export class MemoryStore implements Store {
  private data = new Map<string, MemoryEntry>();

  async get<T = unknown>(key: string): Promise<Result<T>> {
    const entry = this.data.get(key);
    
    if (!entry) {
      return { kind: "not_found" };
    }
    
    // Check if entry has expired
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.data.delete(key);
      return { kind: "not_found" };
    }
    
    try {
      const value = JSON.parse(entry.json) as T;
      return { kind: "ok", value };
    } catch (error) {
      return { kind: "io_error", reason: "Failed to parse stored JSON" };
    }
  }

  async set<T = unknown>(
    keyOrEntries: string | Readonly<Record<string, Readonly<T>>>,
    valueOrOpts?: Readonly<T> | Readonly<{ ttlMs?: number }>,
    opts?: Readonly<{ ttlMs?: number }>
  ): Promise<Result<true>> {
    try {
      // Handle single key-value pair
      if (typeof keyOrEntries === 'string') {
        const key = keyOrEntries;
        const value = valueOrOpts as Readonly<T>;
        const options = opts;
        
        const expiresAt = options?.ttlMs ? Date.now() + options.ttlMs : undefined;
        this.data.set(key, {
          json: JSON.stringify(value),
          expiresAt
        });
      } else {
        // Handle bulk entries
        const entries = keyOrEntries;
        const options = valueOrOpts as Readonly<{ ttlMs?: number }> | undefined;
        
        const expiresAt = options?.ttlMs ? Date.now() + options.ttlMs : undefined;
        
        for (const [key, value] of Object.entries(entries)) {
          this.data.set(key, {
            json: JSON.stringify(value),
            expiresAt
          });
        }
      }
      
      return { kind: "ok", value: true };
    } catch (error) {
      return { kind: "io_error", reason: "Failed to serialize value to JSON" };
    }
  }

  async delete(key: string): Promise<Result<true>> {
    this.data.delete(key);
    return { kind: "ok", value: true };
  }
}