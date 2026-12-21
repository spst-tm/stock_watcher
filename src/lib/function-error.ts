/** Edge Function のエラーを、関数が返した { error } の文言の Error にする */
export async function functionError(error: unknown): Promise<Error> {
  // supabase-js の FunctionsHttpError は本文（{ error }）を context に持つ
  const context = (error as { context?: Response }).context;
  if (context && typeof context.json === 'function') {
    const body = (await context.json().catch(() => null)) as { error?: string } | null;
    if (body?.error) return new Error(body.error);
  }
  return error instanceof Error ? error : new Error(String(error));
}
