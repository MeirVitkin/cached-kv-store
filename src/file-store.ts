import { promises as fs } from 'fs';
import { Store, Result } from './store';

interface JsonlEntry {
  key: string;
  value: unknown;
  timestamp: number;
}

export class JsonFileStore implements Store {
  constructor(private filePath: string = './data.jsonl') {}

  async get<T = unknown>(key: string): Promise<Result<T>> {
    try {
      const entries = await this.readAllEntries();
      const entry = entries.find(e => e.key === key);
      
      if (!entry) {
        return { kind: "not_found" };
      }
      
      return { kind: "ok", value: entry.value as T };
    } catch (error) {
      return { kind: "io_error", reason: `Failed to read file: ${error}` };
    }
  }

  async set<T = unknown>(
    keyOrEntries: string | Readonly<Record<string, Readonly<T>>>,
    valueOrOpts?: Readonly<T> | Readonly<{ ttlMs?: number }>,
    opts?: Readonly<{ ttlMs?: number }>
  ): Promise<Result<true>> {
    try {
      const timestamp = Date.now();
      const newEntries: JsonlEntry[] = [];

      // Handle single key-value pair
      if (typeof keyOrEntries === 'string') {
        const key = keyOrEntries;
        const value = valueOrOpts as Readonly<T>;
        newEntries.push({ key, value, timestamp });
      } else {
        // Handle bulk entries
        const entries = keyOrEntries;
        for (const [key, value] of Object.entries(entries)) {
          newEntries.push({ key, value, timestamp });
        }
      }

      // Read existing entries
      const existingEntries = await this.readAllEntries();
      
      // Remove old entries with same keys and add new ones
      const updatedEntries = existingEntries.filter(
        existing => !newEntries.some(newEntry => newEntry.key === existing.key)
      ).concat(newEntries);

      // Write back to file
      await this.writeAllEntries(updatedEntries);
      
      return { kind: "ok", value: true };
    } catch (error) {
      return { kind: "io_error", reason: `Failed to write file: ${error}` };
    }
  }

  async delete(key: string): Promise<Result<true>> {
    try {
      const entries = await this.readAllEntries();
      const filteredEntries = entries.filter(e => e.key !== key);
      
      await this.writeAllEntries(filteredEntries);
      
      return { kind: "ok", value: true };
    } catch (error) {
      return { kind: "io_error", reason: `Failed to delete from file: ${error}` };
    }
  }

  private async readAllEntries(): Promise<JsonlEntry[]> {
    try {
      const content = await fs.readFile(this.filePath, 'utf-8');
      const lines = content.trim().split('\n').filter(line => line.length > 0);
      return lines.map(line => JSON.parse(line) as JsonlEntry);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        // File doesn't exist yet, return empty array
        return [];
      }
      throw error;
    }
  }

  private async writeAllEntries(entries: JsonlEntry[]): Promise<void> {
    const content = entries.map(entry => JSON.stringify(entry)).join('\n');
    await fs.writeFile(this.filePath, content + (entries.length > 0 ? '\n' : ''), 'utf-8');
  }
}