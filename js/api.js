const BASE = 'https://loteriascaixa-api.herokuapp.com/api';
const TEMPO_LIMITE = 90_000; // o histórico completo é grande e o servidor pode demorar
const VALIDADE_CACHE = 30 * 60_000;
const cache = new Map();

/**
 * Converte a resposta da API em uma lista de sorteios válidos, do mais recente ao mais antigo.
 * Na Dupla Sena a API junta os dois sorteios em `dezenas`; aqui eles são separados.
 */
export function normalizar(resultados, loteria) {
  const vistos = new Set();
  const sorteios = [];
  for (const r of resultados) {
    if (!Array.isArray(r?.dezenas) || vistos.has(r.concurso)) continue;
    const dezenas = r.dezenas.map(Number);
    const blocos = [];
    for (let i = 0; i < dezenas.length; i += loteria.sorteadas) {
      blocos.push(dezenas.slice(i, i + loteria.sorteadas));
    }
    const valido = blocos.length > 0 && blocos.every((b) =>
      b.length === loteria.sorteadas
      && new Set(b).size === b.length
      && b.every((n) => Number.isInteger(n) && n >= loteria.min && n <= loteria.max));
    if (!valido) continue;
    vistos.add(r.concurso);
    sorteios.push({
      concurso: Number(r.concurso),
      data: r.data ?? '',
      blocos,
      trevos: (r.trevos ?? []).map(Number).filter((n) => n >= 1 && n <= 6),
      time: r.timeCoracao?.trim().replace(/\s*\/\s*/, '/') || null,
      mes: r.mesSorte?.trim() || null,
    });
  }
  return sorteios.sort((a, b) => b.concurso - a.concurso);
}

export async function buscarSorteios(loteria) {
  const salvo = cache.get(loteria.id);
  if (salvo && Date.now() - salvo.quando < VALIDADE_CACHE) return salvo.sorteios;

  let resposta;
  let dados;
  try {
    resposta = await fetch(`${BASE}/${loteria.id}`, { signal: AbortSignal.timeout(TEMPO_LIMITE) });
    if (resposta.ok) dados = await resposta.json();
  } catch (erro) {
    throw new Error(erro.name === 'TimeoutError'
      ? 'A API de resultados demorou demais para responder. Tente novamente em instantes.'
      : 'Não foi possível consultar a API de resultados. Verifique sua conexão e tente novamente.');
  }
  if (!resposta.ok) {
    throw new Error(`A API de resultados está indisponível no momento (erro ${resposta.status}). Tente novamente em instantes.`);
  }
  const sorteios = Array.isArray(dados) ? normalizar(dados, loteria) : [];
  if (!sorteios.length) throw new Error(`A API não retornou sorteios válidos da ${loteria.nome}.`);
  cache.set(loteria.id, { quando: Date.now(), sorteios });
  return sorteios;
}
