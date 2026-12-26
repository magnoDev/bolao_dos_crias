import test from 'node:test';
import assert from 'node:assert/strict';
import { LOTERIAS, MAX_APOSTAS } from '../js/loterias.js';
import { normalizar } from '../js/api.js';
import {
  analisar, gerarApostas, gerarCsv, corrigirRepetidos, compararSequencias, cotas, chancePremioMaximo, sortearPonderado,
} from '../js/gerador.js';

const loteria = (id) => LOTERIAS.find((l) => l.id === id);

function historico(l, concursos = 300) {
  const todos = Array.from({ length: l.max - l.min + 1 }, (_, i) => l.min + i);
  const sorteio = () => sortearPonderado(todos, l.sorteadas, () => 1).map((n) => String(n).padStart(2, '0'));
  return Array.from({ length: concursos }, (_, i) => ({
    concurso: i + 1,
    data: '01/01/2026',
    dezenas: l.id === 'duplasena' ? [...sorteio(), ...sorteio()] : sorteio(),
    trevos: l.extra === 'trevos' ? ['1', '4'] : [],
    timeCoracao: l.extra === 'time' ? ['BAHIA/BA', 'SANTOS/SP'][i % 2] : null,
    mesSorte: l.extra === 'mes' ? ['Janeiro', 'Maio'][i % 2] : null,
  }));
}

for (const l of LOTERIAS) {
  test(`${l.nome}: apostas válidas, inéditas e ordenadas em todos os tamanhos`, () => {
    const sorteios = normalizar(historico(l), l);
    assert.equal(sorteios.length, 300);
    const analise = analisar(sorteios, l);
    for (const tamanho of l.opcoes) {
      const extremos = tamanho === l.opcoes[0] || tamanho === l.opcoes.at(-1);
      const quantidade = extremos ? MAX_APOSTAS : 50;
      const apostas = gerarApostas({ sorteios, analise, loteria: l, quantidade, tamanho });
      assert.equal(apostas.length, quantidade);
      assert.equal(new Set(apostas.map((a) => a.numeros.join())).size, quantidade);
      apostas.forEach(({ numeros, extra }, i) => {
        assert.equal(numeros.length, tamanho);
        assert.ok(numeros.every((n, j) => n >= l.min && n <= l.max && (j === 0 || n > numeros[j - 1])));
        assert.equal(Boolean(extra), Boolean(l.extra));
        if (i) assert.ok(compararSequencias(apostas[i - 1].numeros, numeros) < 0);
      });
    }
  });
}

test('conta as frequências, inclusive os dois sorteios da Dupla Sena', () => {
  const l = loteria('duplasena');
  const dezenas = ['01', '02', '03', '04', '05', '06', '01', '12', '13', '14', '15', '16'];
  const sorteios = normalizar([{ concurso: 1, dezenas }], l);
  const { frequencia, grupos } = analisar(sorteios, l);
  assert.equal(frequencia.get(1), 2);
  assert.equal(frequencia.get(16), 1);
  assert.equal(frequencia.get(50), 0);
  assert.equal(grupos[0].numeros[0], 1);
});

test('ignora concursos inválidos ou duplicados da API', () => {
  const ok = { concurso: 1, dezenas: ['01', '02', '03', '04', '05', '06'] };
  const ruins = [ok, { concurso: 2, dezenas: [] }, { concurso: 3 }, { concurso: 4, dezenas: ['01', '02', '03', '04', '05', '61'] },
    { concurso: 5, dezenas: ['01', '01', '03', '04', '05', '06'] }];
  assert.equal(normalizar([ok, ...ruins], loteria('megasena')).length, 1);
});

test('troca números repetidos por inéditos', () => {
  const r = corrigirRepetidos([5, 5, 7, 7, 9, 10], loteria('megasena'));
  assert.equal(new Set(r).size, 6);
  for (const n of [5, 7, 9, 10]) assert.ok(r.includes(n));
});

test('cotas somam o tamanho e respeitam a proporção na média', () => {
  const grupos = [0.4, 0.35, 0.25].map((proporcao) => ({ proporcao, numeros: Array(20) }));
  const soma = [0, 0, 0];
  for (let i = 0; i < 1000; i++) {
    const c = cotas(grupos, 6, () => (i + 0.5) / 1000);
    assert.equal(c[0] + c[1] + c[2], 6);
    c.forEach((v, j) => { soma[j] += v; });
  }
  soma.forEach((s, j) => assert.ok(Math.abs(s / 1000 - grupos[j].proporcao * 6) < 0.01));
});

test('chances do prêmio máximo, arredondadas', () => {
  assert.equal(chancePremioMaximo(loteria('megasena'), 6), 50063860);
  assert.equal(chancePremioMaximo(loteria('lotofacil'), 15), 3268760);
  assert.equal(chancePremioMaximo(loteria('lotomania'), 50), 11372636);
  assert.equal(chancePremioMaximo(loteria('timemania'), 10), 26472637);
  assert.equal(chancePremioMaximo(loteria('maismilionaria'), 6), 238360500);
});

test('CSV abre em colunas e inclui o complemento', () => {
  const csv = gerarCsv([{ numeros: [1, 2, 30], extra: 'BAHIA/BA' }], loteria('timemania'));
  assert.equal(csv, '\uFEFFAposta;Número 1;Número 2;Número 3;Time do Coração\r\n1;01;02;30;"BAHIA/BA"\r\n');
});
