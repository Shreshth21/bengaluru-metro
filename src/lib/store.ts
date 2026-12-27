/** localStorage that never throws, for private tabs and embedded pages. */
export const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
export const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* not saved */ } };
