// True for failures to load a code-split chunk, which happen after a deploy
// replaces the bundle a tab was loaded with. Shared by ChunkErrorBoundary
// (which reloads) and errorReporter (which skips them as expected noise).
export function isChunkError(error) {
  if (!error) return false;
  if (error.name === 'ChunkLoadError' || error.code === 'CSS_CHUNK_LOAD_FAILED') return true;
  const msg = error.message ?? '';
  return (
    msg.includes('Loading chunk') ||
    msg.includes('Loading CSS chunk') ||
    msg.includes('dynamically imported module') ||
    msg.includes('Failed to fetch dynamically imported module')
  );
}
