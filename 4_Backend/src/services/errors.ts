/** Erro de regra de negócio/validação com mensagem pronta para o usuário. */
export class AppError extends Error {
  fields?: Record<string, string>;
  constructor(message: string, fields?: Record<string, string>) {
    super(message);
    this.name = 'AppError';
    this.fields = fields;
  }
}
export function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new AppError(message);
}
export function errorMessage(e: unknown): string {
  if (e instanceof AppError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Ocorreu um erro inesperado. Tente novamente.';
}
