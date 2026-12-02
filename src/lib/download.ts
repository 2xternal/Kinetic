/**
 * Save a text file. Inside a Claude artifact the `downloads` capability is used; in a normal browser
 * a Blob link. Returns false when neither is possible, so the caller can show the text instead.
 */
export async function downloadFile(filename: string, text: string, type = 'text/plain'): Promise<boolean> {
  const w = window as unknown as { claude?: { use(n: string): Promise<{ save(o: { filename: string; data: string }): Promise<void> } | null> } };
  if (w.claude?.use) {
    try {
      const d = await Promise.race([w.claude.use('downloads'), new Promise<null>((r) => setTimeout(() => r(null), 3000))]);
      if (d) { await d.save({ filename, data: text }); return true; }
    } catch { /* fall through */ }
    return false;
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch {
    return false;
  }
}
