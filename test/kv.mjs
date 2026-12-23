// A stand-in for a Workers KV namespace in tests: put, get (as bytes, a stream or text) and delete, in memory.
export function fakeKV() {
  const store = new Map();
  return {
    store,
    put: async (key, value) => { store.set(key, new Uint8Array(await new Response(value).arrayBuffer())); },
    // as in Cloudflare's store, the second argument is the type or { type, cacheTtl }
    get: async (key, how = 'text') => {
      const type = how && typeof how === 'object' ? how.type || 'text' : how;
      const bytes = store.get(key);
      if (!bytes) return null;
      if (type === 'arrayBuffer') return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      if (type === 'stream') return new Blob([bytes]).stream();
      return new TextDecoder().decode(bytes);
    },
    delete: async (key) => { store.delete(key); },
  };
}
