/**
 * Token de página para la Graph API.
 *
 * META_PAGE_ACCESS_TOKEN puede ser un token de usuario del sistema (no vence)
 * o directamente un token de página. Para leer leads y gestionar la
 * suscripción de webhooks, Meta pide token de PÁGINA: si lo que hay es un token
 * de usuario del sistema, acá se obtiene el de la página con /me/accounts.
 * Nunca se devuelve ni se loguea ningún token.
 */

export const VERSION_API = "v25.0";
const GRAPH = `https://graph.facebook.com/${VERSION_API}`;

export interface PaginaConToken {
  id: string;
  nombre: string;
  token: string;
}

let cache: { paginas: PaginaConToken[]; hasta: number } | null = null;

/** Páginas que ve el token configurado, cada una con su token de página. */
export async function paginasConToken(): Promise<PaginaConToken[]> {
  if (cache && cache.hasta > Date.now()) return cache.paginas;
  const base = process.env.META_PAGE_ACCESS_TOKEN;
  if (!base) throw new Error("Falta META_PAGE_ACCESS_TOKEN");

  const res = await fetch(
    `${GRAPH}/me/accounts?fields=id,name,access_token&limit=100&access_token=${encodeURIComponent(base)}`,
  );
  const json = (await res.json()) as {
    data?: { id: string; name: string; access_token?: string }[];
    error?: { message?: string };
  };
  // Con un token de página, /me/accounts no aplica: se usa el token tal cual.
  const paginas = res.ok
    ? (json.data ?? [])
        .filter((p) => p.access_token)
        .map((p) => ({ id: p.id, nombre: p.name, token: p.access_token as string }))
    : [];
  cache = { paginas, hasta: Date.now() + 30 * 60 * 1000 };
  return paginas;
}

/** Token para leer un lead: el de la página si se puede obtener, si no el configurado. */
export async function tokenParaLeads(pageId?: string | null): Promise<string> {
  const base = process.env.META_PAGE_ACCESS_TOKEN;
  if (!base) throw new Error("Falta META_PAGE_ACCESS_TOKEN");
  try {
    const paginas = await paginasConToken();
    const pagina = (pageId && paginas.find((p) => p.id === pageId)) || paginas[0];
    return pagina?.token ?? base;
  } catch {
    return base;
  }
}
