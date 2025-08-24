# Cached KV Store Facade

A TypeScript implementation of the Facade pattern that provides a simple key-value store API while hiding two storage backends (in-memory + file).

## What is the Facade Pattern?

The Facade pattern provides a simplified interface to a complex subsystem. In this case, `CachedStore` hides the complexity of managing two different storage backends and automatically handles caching logic.

## Features

- **Read-through caching**: Misses in primary (memory) check secondary (file) and promote data
- **Write-through caching**: Writes go to both stores simultaneously  
- **Clean TypeScript types**: Generics, method overloads, and discriminated unions
- **Error handling**: Uses `Result<T>` type instead of exceptions

## How to Run Tests

```bash
npm test
```

## Architecture

- `MemoryStore`: Fast in-memory storage with TTL support
- `JsonFileStore`: Persistent JSONL file storage  
- `CachedStore`: Facade that combines both stores with intelligent caching