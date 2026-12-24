/** Sentences in the server code that reach the case page or an email preview, with the file each is in, and expressions the reader could not follow. */
export function extractServer(root: string): { found: Map<string, string>; unknown: Set<string> };
