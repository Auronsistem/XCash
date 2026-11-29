export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  const query = String(req.query?.q || '').trim();
  if (query.length < 2 || query.length > 120) {
    return res.status(400).json({ error: 'Escribe un producto de entre 2 y 120 caracteres.' });
  }

  const url = new URL('https://api.mercadolibre.com/sites/MPE/search');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '30');
  url.searchParams.set('sort', 'price_asc');

  try {
    const upstream = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'XCash-PriceComparator/1.0'
      }
    });
    const body = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      console.warn('Mercado Libre API unavailable:', upstream.status, body);
      return res.status(200).json({
        results: [],
        warning: upstream.status === 401 || upstream.status === 403
          ? 'Mercado Libre no autorizó la consulta automática. Las ofertas en vivo volverán cuando XCash tenga acceso oficial. Mientras tanto, puedes abrir la búsqueda directamente en Mercado Libre o en las demás tiendas.'
          : 'Mercado Libre no pudo completar la búsqueda en este momento. Puedes consultar las tiendas directamente.'
      });
    }

    return res.status(200).json({
      results: Array.isArray(body.results) ? body.results : [],
      paging: body.paging || null
    });
  } catch (error) {
    console.warn('Mercado Libre search failed:', error);
    return res.status(200).json({ results: [], warning: 'No se pudo conectar con Mercado Libre ahora. Puedes consultar las tiendas directamente.' });
  }
}
