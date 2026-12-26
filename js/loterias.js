// Regras de cada modalidade. `id` é o nome usado pela API.
// min/max: menor e maior dezena; sorteadas: dezenas por sorteio;
// opcoes: quantidades de números permitidas em uma aposta.
const faixa = (de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);

export const LOTERIAS = [
  { id: 'megasena', nome: 'Mega-Sena', cor: '#14724a', min: 1, max: 60, sorteadas: 6, opcoes: faixa(6, 20) },
  { id: 'lotofacil', nome: 'Lotofácil', cor: '#86267f', min: 1, max: 25, sorteadas: 15, opcoes: faixa(15, 20) },
  { id: 'quina', nome: 'Quina', cor: '#3a2a8f', min: 1, max: 80, sorteadas: 5, opcoes: faixa(5, 15) },
  { id: 'lotomania', nome: 'Lotomania', cor: '#b04a00', min: 0, max: 99, sorteadas: 20, opcoes: [50] },
  { id: 'timemania', nome: 'Timemania', cor: '#3c6e12', min: 1, max: 80, sorteadas: 7, opcoes: [10], extra: 'time' },
  { id: 'duplasena', nome: 'Dupla Sena', cor: '#a3182f', min: 1, max: 50, sorteadas: 6, opcoes: faixa(6, 15) },
  { id: 'diadesorte', nome: 'Dia de Sorte', cor: '#875600', min: 1, max: 31, sorteadas: 7, opcoes: faixa(7, 15), extra: 'mes' },
  { id: 'maismilionaria', nome: '+Milionária', cor: '#1f4690', min: 1, max: 50, sorteadas: 6, opcoes: faixa(6, 12), extra: 'trevos' },
];

export const NOME_EXTRA = { time: 'Time do Coração', mes: 'Mês de Sorte', trevos: 'Trevos' };

export const MAX_APOSTAS = 1000;

export const formatar = (n) => String(n).padStart(2, '0');
