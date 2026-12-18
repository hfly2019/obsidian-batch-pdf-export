declare function require(id: string): any;

declare module "os" {
  export function homedir(): string;
}

declare module "path" {
  export function dirname(p: string): string;
  export function basename(p: string, ext?: string): string;
  export function extname(p: string): string;
  export function join(...paths: string[]): string;
  export function resolve(...paths: string[]): string;
}

declare module "fs" {
  export interface Stats {
    size: number;
    mtimeMs: number;
    isFile(): boolean;
    isDirectory(): boolean;
  }

  export function existsSync(p: string): boolean;
  export function statSync(p: string): Stats;
  export function mkdirSync(p: string, options?: { recursive?: boolean }): string | undefined;
  export function openSync(p: string, flags: string): number;
  export function readSync(
    fd: number,
    buffer: Uint8Array,
    offset: number,
    length: number,
    position: number | null
  ): number;
  export function closeSync(fd: number): void;
}
