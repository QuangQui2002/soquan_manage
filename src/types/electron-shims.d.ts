declare module 'better-sqlite3' {
  interface Statement { run(...params: any[]): any; get(...params: any[]): any; all(...params: any[]): any }
  interface BetterSqliteDatabase { prepare(sql: string): Statement; exec(sql: string): void; pragma(sql: string, options?: { simple?: boolean }): any; backup(filename: string): Promise<any>; close(): void; transaction<T extends (...args: any[]) => any>(fn: T): T }
  interface DatabaseConstructor { new(filename: string): BetterSqliteDatabase; (filename: string): BetterSqliteDatabase }
  const Database: DatabaseConstructor
  namespace Database { export type Database = BetterSqliteDatabase }
  export = Database
}

declare module 'bcryptjs'
