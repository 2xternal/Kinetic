/**
 * Save a text file through a Blob link. Returns false when that isn't possible,
 * so the caller can show the text instead.
 */
export async function downloadFile(filename: string, text: string, type = 'text/plain'): Promise<boolean> {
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
