export type Result<T> =
  | { kind: "ok"; value: T }
  | { kind: "not_found" }
  | { kind: "io_error"; reason: string };


export interface Store {
  get<T = unknown>(key: string): Promise<Result<T>>;
  
  set<T = unknown>(
    key: string, 
    value: Readonly<T>, 
    opts?: Readonly<{ ttlMs?: number }>
  ): Promise<Result<true>>;
  
  set<T = unknown>(
    entries: Readonly<Record<string, Readonly<T>>>, 
    opts?: Readonly<{ ttlMs?: number }>
  ): Promise<Result<true>>;
  
  delete(key: string): Promise<Result<true>>;
}