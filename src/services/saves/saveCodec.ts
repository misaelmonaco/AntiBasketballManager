import { packSaveData, unpackSaveData } from '../../engine/saveCompaction';
import { CareerSave } from '../../types';

/** Formato dei salvataggi: JSON impacchettato e compresso (gzip). Legge anche il vecchio JSON semplice. */

async function pipe(bytes: Uint8Array, stream: GenericTransformStream): Promise<Uint8Array> {
  const output = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(output as ReadableStream).arrayBuffer());
}

export async function encodeSave(career: CareerSave): Promise<Uint8Array> {
  const json = new TextEncoder().encode(JSON.stringify(packSaveData(career)));
  return typeof CompressionStream === 'undefined'
    ? json
    : pipe(json, new CompressionStream('gzip'));
}

/** Contenuto grezzo, ancora da migrare. Lancia un errore se il file è incompleto o illeggibile. */
export async function decodeSave(bytes: Uint8Array): Promise<unknown> {
  const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
  const json = isGzip ? await pipe(bytes, new DecompressionStream('gzip')) : bytes;
  return unpackSaveData(JSON.parse(new TextDecoder().decode(json)));
}
