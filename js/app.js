import { LOTERIAS, MAX_APOSTAS, NOME_EXTRA, formatar } from './loterias.js';
import { buscarSorteios } from './api.js';
import { analisar, gerarApostas, chancePremioMaximo, gerarCsv } from './gerador.js';

const $ = (id) => document.getElementById(id);
const form = $('form');
const status = $('status');
const inteiro = new Intl.NumberFormat('pt-BR');
const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const plural = (n, um, varios) => `${inteiro.format(n)} ${n === 1 ? um : varios}`;

let atual = null; // última solicitação: { loteria, apostas }

function elemento(tag, { classe, texto } = {}, filhos = []) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  el.append(...filhos);
  return el;
}

const loteriaEscolhida = () => LOTERIAS.find((l) => l.id === form.elements.loteria.value);

function montarModalidades() {
  $('modalidades').append(...LOTERIAS.map((l, i) => {
    const radio = elemento('input');
    Object.assign(radio, { type: 'radio', name: 'loteria', value: l.id, defaultChecked: i === 0 });
    const label = elemento('label', { classe: 'modalidade' }, [radio, elemento('span', { texto: l.nome })]);
    label.style.setProperty('--cor', l.cor);
    return label;
  }));
}

function atualizarOpcoes() {
  const l = loteriaEscolhida();
  form.style.setProperty('--cor', l.cor);
  $('tamanho').replaceChildren(...l.opcoes.map((n) => new Option(`${n} números`, n)));
  const fixa = l.opcoes.length === 1;
  $('ajuda-tamanho').textContent = fixa
    ? `A ${l.nome} só aceita apostas de ${l.opcoes[0]} números.`
    : `A ${l.nome} aceita de ${l.opcoes[0]} a ${l.opcoes.at(-1)}. Mais números, aposta mais cara.`;
}

function mostrarStatus(texto, erro = false) {
  status.textContent = texto;
  status.classList.toggle('erro', erro);
}

function mostrarResultado({ loteria, sorteios, analise, apostas, tamanho }) {
  const area = $('resultado');
  area.style.setProperty('--cor', loteria.cor);
  $('titulo-resultado').textContent = `${plural(apostas.length, 'aposta', 'apostas')} da ${loteria.nome}`;
  const ultimo = sorteios[0];
  $('resumo').textContent = `Com base em ${plural(sorteios.length, 'concurso', 'concursos')}, `
    + `até o ${ultimo.concurso}${ultimo.data ? ` (${ultimo.data})` : ''}. `
    + `Cada aposta de ${tamanho} números tem 1 chance em ${inteiro.format(chancePremioMaximo(loteria, tamanho))} `
    + `de levar o prêmio máximo${loteria.id === 'duplasena' ? ' em cada um dos dois sorteios' : ''}.`;

  $('apostas').replaceChildren(...apostas.map(({ numeros, extra }) => {
    const li = elemento('li', {}, [
      elemento('span', { classe: 'numeros' }, numeros.map((n) => elemento('span', { texto: formatar(n) }))),
    ]);
    if (extra) li.append(elemento('span', { classe: 'extra', texto: `${NOME_EXTRA[loteria.extra]}: ${extra}` }));
    return li;
  }));

  $('grupos').replaceChildren(...analise.grupos.map((g) => elemento('section', {}, [
    elemento('h3', { texto: g.nome }),
    elemento('p', { texto: `${percentual.format(g.proporcao)} dos números sorteados` }),
    elemento('ul', { classe: 'frequencias' }, g.numeros.map((n) => elemento('li', {}, [
      elemento('b', { texto: formatar(n) }),
      elemento('span', { texto: `${inteiro.format(analise.frequencia.get(n))}×` }),
    ]))),
  ])));
  area.hidden = false;
  $('titulo-resultado').focus({ preventScroll: true });
  area.scrollIntoView({ block: 'start' });
}

async function aoEnviar(evento) {
  evento.preventDefault();
  const loteria = loteriaEscolhida();
  const quantidade = Number($('quantidade').value);
  const tamanho = Number($('tamanho').value);

  atual = null;
  $('resultado').hidden = true;
  $('campos').disabled = true;
  mostrarStatus(`Consultando todos os concursos da ${loteria.nome}. Isso pode levar alguns segundos…`);
  try {
    const sorteios = await buscarSorteios(loteria);
    const analise = analisar(sorteios, loteria);
    const apostas = gerarApostas({ sorteios, analise, loteria, quantidade, tamanho });
    atual = { loteria, apostas };
    mostrarStatus('');
    mostrarResultado({ loteria, sorteios, analise, apostas, tamanho });
  } catch (erro) {
    mostrarStatus(erro.message, true);
  } finally {
    $('campos').disabled = false;
  }
}

function exportar() {
  if (!atual) return;
  const url = URL.createObjectURL(new Blob([gerarCsv(atual.apostas, atual.loteria)], { type: 'text/csv;charset=utf-8' }));
  const link = elemento('a');
  link.href = url;
  link.download = `apostas-${atual.loteria.id}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

montarModalidades();
$('quantidade').max = MAX_APOSTAS;
$('ajuda-quantidade').textContent = `De 1 a ${inteiro.format(MAX_APOSTAS)}.`;
atualizarOpcoes();
$('modalidades').addEventListener('change', atualizarOpcoes);
form.addEventListener('submit', aoEnviar);
$('exportar').addEventListener('click', exportar);
