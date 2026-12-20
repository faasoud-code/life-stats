// Electron adds "Error invoking remote method 'x': Error: " in front of errors from the Node side.
export function errorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  return msg.replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '')
}
