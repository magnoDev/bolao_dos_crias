import { formatar, NOME_EXTRA } from './loterias.js';

const TENTATIVAS_EQUILIBRIO = 60;
const TENTATIVAS_PONDERADAS = 120;
// A lista de times da Timemania muda todo ano: só os concursos recentes refletem a atual.
const CONCURSOS_TIMES = 250;

/** Número aleatório em [0, 1) com o gerador criptográfico do navegador. */
export function aleatorio() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

/**
 * Conta quantas vezes cada número saiu, divide os números em três grupos (mais sorteados,
 * intermediários e menos sorteados) e mede a proporção de cada grupo nos sorteios reais.
 */
export function analisar(sorteios, loteria) {
  const frequencia = new Map();
  for (let n = loteria.min; n <= loteria.max; n++) frequencia.set(n, 0);
  let total = 0;
  for (const { blocos } of sorteios) {
    for (const n of blocos.flat()) {
      frequencia.set(n, frequencia.get(n) + 1);
      total++;
    }
  }
  const ordenados = [...frequencia.keys()].sort((a, b) => frequencia.get(b) - frequencia.get(a) || a - b);
  const terco = Math.floor(ordenados.length / 3);
  const grupos = [
    { nome: 'Mais sorteados', numeros: ordenados.slice(0, terco) },
    { nome: 'Intermediários', numeros: ordenados.slice(terco, -terco) },
    { nome: 'Menos sorteados', numeros: ordenados.slice(-terco) },
  ].map((g) => ({
    ...g,
    proporcao: g.numeros.reduce((s, n) => s + frequencia.get(n), 0) / total,
  }));
  return { frequencia, grupos };
}

/** Quantos números tirar de cada grupo. A parte fracionária é sorteada, então a média respeita a proporção. */
export function cotas(grupos, tamanho, rng = aleatorio) {
  const u = rng();
  let acumulado = 0;
  let anterior = 0;
  const resultado = grupos.map((g, i) => {
    acumulado += g.proporcao * tamanho;
    const ate = i === grupos.length - 1 ? tamanho : Math.min(tamanho, Math.floor(acumulado + u));
    const cota = ate - anterior;
    anterior = ate;
    return cota;
  });
  // Se um grupo não comporta a cota, o excedente passa para os que ainda têm espaço.
  let sobra = 0;
  resultado.forEach((c, i) => {
    const excesso = Math.max(0, c - grupos[i].numeros.length);
    resultado[i] -= excesso;
    sobra += excesso;
  });
  for (let i = 0; sobra > 0; i = (i + 1) % grupos.length) {
    if (resultado[i] < grupos[i].numeros.length) { resultado[i]++; sobra--; }
  }
  return resultado;
}

/** Sorteia `quantidade` itens distintos, com chance proporcional ao peso. */
export function sortearPonderado(itens, quantidade, peso, rng = aleatorio) {
  const urna = itens.map((item) => ({ item, peso: peso(item) }));
  const escolhidos = [];
  while (escolhidos.length < quantidade) {
    let alvo = rng() * urna.reduce((s, x) => s + x.peso, 0);
    let i = 0;
    while (i < urna.length - 1 && (alvo -= urna[i].peso) >= 0) i++;
    escolhidos.push(urna.splice(i, 1)[0].item);
  }
  return escolhidos;
}

/** Troca cada número repetido por outro que ainda não esteja na sequência. */
export function corrigirRepetidos(sequencia, loteria, rng = aleatorio) {
  const unicos = new Set(sequencia);
  while (unicos.size < sequencia.length) {
    unicos.add(loteria.min + Math.floor(rng() * (loteria.max - loteria.min + 1)));
  }
  return [...unicos];
}

/** Descarta desenhos atípicos: soma ou total de pares a mais de 1,5 desvio padrão do esperado. */
export function equilibrada(sequencia, loteria) {
  const N = loteria.max - loteria.min + 1;
  const k = sequencia.length;
  const soma = sequencia.reduce((a, b) => a + b, 0);
  const desvioSoma = Math.sqrt((k * (N - k) * (N + 1)) / 12);
  if (Math.abs(soma - (k * (loteria.min + loteria.max)) / 2) > 1.5 * desvioSoma) return false;

  const p = (Math.floor(loteria.max / 2) - Math.ceil(loteria.min / 2) + 1) / N;
  const pares = sequencia.filter((n) => n % 2 === 0).length;
  const desvioPares = Math.sqrt((k * p * (1 - p) * (N - k)) / (N - 1));
  return Math.abs(pares - k * p) <= Math.max(1, 1.5 * desvioPares);
}

const crescente = (a, b) => a - b;

export function compararSequencias(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
}

function contar(valores) {
  const contagem = new Map();
  for (const v of valores) if (v !== null) contagem.set(v, (contagem.get(v) ?? 0) + 1);
  return contagem;
}

/** Devolve uma função que sorteia o complemento da aposta (time, mês ou trevos), ou null. */
function criarExtra(sorteios, loteria, rng) {
  if (!loteria.extra) return null;
  if (loteria.extra === 'trevos') {
    const contagem = contar(sorteios.flatMap((s) => s.trevos));
    return () => sortearPonderado([1, 2, 3, 4, 5, 6], 2, (t) => (contagem.get(t) ?? 0) + 1, rng)
      .sort(crescente).join(' - ');
  }
  const base = loteria.extra === 'time' ? sorteios.slice(0, CONCURSOS_TIMES) : sorteios;
  const contagem = contar(base.map((s) => s[loteria.extra]));
  if (!contagem.size) return null;
  return () => sortearPonderado([...contagem.keys()], 1, (v) => contagem.get(v), rng)[0];
}

/**
 * Gera `quantidade` apostas distintas com `tamanho` números cada, em ordem crescente.
 * @returns {{ numeros: number[], extra: string|null }[]}
 */
export function gerarApostas({ sorteios, analise, loteria, quantidade, tamanho, rng = aleatorio }) {
  const { frequencia, grupos } = analise;
  const todos = [...frequencia.keys()];
  const uso = new Map(todos.map((n) => [n, 0]));
  const geradas = new Map();

  while (geradas.size < quantidade) {
    let sequencia;
    let chave;
    for (let tentativa = 0; ; tentativa++) {
      if (tentativa < TENTATIVAS_PONDERADAS) {
        const qtd = cotas(grupos, tamanho, rng);
        sequencia = grupos.flatMap((g, i) => {
          // Números já muito usados nesta solicitação perdem peso, para variar mais as apostas.
          const menorUso = Math.min(...g.numeros.map((n) => uso.get(n)));
          const peso = (n) => (frequencia.get(n) + 1) / (1 + uso.get(n) - menorUso);
          return sortearPonderado(g.numeros, qtd[i], peso, rng);
        });
      } else {
        // Combinações do perfil desejado quase esgotadas: sorteio simples garante o término.
        sequencia = sortearPonderado(todos, tamanho, () => 1, rng);
      }
      sequencia = corrigirRepetidos(sequencia, loteria, rng).sort(crescente);
      chave = sequencia.join('-');
      if (geradas.has(chave)) continue;
      if (tentativa >= TENTATIVAS_EQUILIBRIO || equilibrada(sequencia, loteria)) break;
    }
    geradas.set(chave, sequencia);
    for (const n of sequencia) uso.set(n, uso.get(n) + 1);
  }

  const extra = criarExtra(sorteios, loteria, rng);
  return [...geradas.values()].sort(compararSequencias)
    .map((numeros) => ({ numeros, extra: extra ? extra() : null }));
}

function combinacoes(n, k) {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

/** Chance de uma aposta levar o prêmio máximo em um sorteio: "1 em X". */
export function chancePremioMaximo(loteria, tamanho) {
  const N = loteria.max - loteria.min + 1;
  const base = combinacoes(N, loteria.sorteadas) / combinacoes(tamanho, loteria.sorteadas);
  return Math.round(loteria.extra === 'trevos' ? base * combinacoes(6, 2) : base);
}

/** CSV com ponto e vírgula e BOM, para abrir em colunas no Excel em português. */
export function gerarCsv(apostas, loteria) {
  const temExtra = apostas.some((a) => a.extra);
  const cabecalho = ['Aposta', ...apostas[0].numeros.map((_, i) => `Número ${i + 1}`)];
  if (temExtra) cabecalho.push(NOME_EXTRA[loteria.extra]);
  const linhas = apostas.map((a, i) => {
    const linha = [i + 1, ...a.numeros.map(formatar)];
    if (temExtra) linha.push(`"${(a.extra ?? '').replaceAll('"', '""')}"`);
    return linha;
  });
  return '\uFEFF' + [cabecalho, ...linhas].map((l) => l.join(';')).join('\r\n') + '\r\n';
}
