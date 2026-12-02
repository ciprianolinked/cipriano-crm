const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Evita 500 ("invalid input syntax for type uuid") em rotas dinâmicas. */
export const isUuid = (value: string | undefined | null): value is string =>
  typeof value === "string" && UUID_RE.test(value);
