/**
 * Suscribe las páginas de Meta a esta app para que manden leads al webhook
 * (/api/meta/leads). Se abre una vez desde el navegador, con la sesión del CRM
 * iniciada: está detrás de la contraseña del CRM (middleware).
 *
 * Responde qué páginas suscribió y qué apps quedaron conectadas a cada una.
 * No devuelve tokens.
 */

import { NextResponse } from "next/server";
import { paginasConToken, VERSION_API } from "@/lib/meta/token-pagina";

export const dynamic = "force-dynamic";

export async function GET() {
  let paginas;
  try {
    paginas = await paginasConToken();
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
  if (paginas.length === 0) {
    return NextResponse.json(
      { ok: false, error: "El token configurado no ve ninguna página. Revisá que el usuario del sistema tenga la página asignada." },
      { status: 400 },
    );
  }

  const resultados = [];
  for (const p of paginas) {
    const sus = await fetch(`https://graph.facebook.com/${VERSION_API}/${p.id}/subscribed_apps`, {
      method: "POST",
      body: new URLSearchParams({ subscribed_fields: "leadgen", access_token: p.token }),
    });
    const susJson = (await sus.json()) as { success?: boolean; error?: { message?: string } };
    const apps = await fetch(
      `https://graph.facebook.com/${VERSION_API}/${p.id}/subscribed_apps?access_token=${encodeURIComponent(p.token)}`,
    );
    const appsJson = (await apps.json()) as { data?: { name?: string; subscribed_fields?: string[] }[] };
    resultados.push({
      pagina: p.nombre,
      id: p.id,
      suscripta: susJson.success === true,
      error: susJson.error?.message ?? null,
      apps_conectadas: (appsJson.data ?? []).map((a) => ({ app: a.name, campos: a.subscribed_fields })),
    });
  }
  return NextResponse.json({ ok: resultados.every((r) => r.suscripta), resultados });
}
