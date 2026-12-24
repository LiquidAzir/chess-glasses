// Chess Compass (GPL-3.0-or-later). Keep the upstream Stockfish build unmodified.
// Packaged WebViews may serve WASM as application/octet-stream. Support those
// hosts without relying on a server Content-Type or cross-origin isolation.
const streaming = WebAssembly.instantiateStreaming?.bind(WebAssembly);
WebAssembly.instantiateStreaming = async (source, imports) => {
  const response = await source;
  if (streaming) {
    try { return await streaming(response.clone(), imports); } catch { /* MIME fallback */ }
  }
  return WebAssembly.instantiate(await response.arrayBuffer(), imports);
};
importScripts('./stockfish-18-lite-single.js');
