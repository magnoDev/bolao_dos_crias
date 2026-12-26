# Bolão dos Crias

Site estático que gera apostas para as Loterias CAIXA a partir do histórico de sorteios, consultado na [Loterias API](https://github.com/guto-alves/loterias-api).

Modalidades: Mega-Sena, Lotofácil, Quina, Lotomania, Timemania, Dupla Sena, Dia de Sorte e +Milionária.

Ficaram de fora a **Federal** (bilhetes com número já impresso) e a **Super Sete** (um dígito por coluna, em que repetir número e não seguir ordem crescente é normal).

## Como as apostas são montadas

1. Conta quantas vezes cada número saiu em todos os concursos.
2. Divide os números em mais sorteados, intermediários e menos sorteados, e mede a proporção de cada grupo nos sorteios reais.
3. Monta cada aposta com essa mesma proporção. Dentro do grupo, números mais frequentes têm mais peso, e os já usados em outras apostas da solicitação perdem peso.
4. Dá preferência a sequências com soma e quantidade de pares próximas do esperado.
5. Troca números repetidos, descarta sequências iguais e ordena tudo de forma crescente.

Os sorteios são aleatórios e independentes: nenhum método baseado no histórico aumenta a chance de uma aposta ganhar.

## Publicar no GitHub Pages

Em **Settings → Pages → Build and deployment → Source**, escolha **GitHub Actions** (só na primeira vez).

Depois disso, cada atualização da `main` roda os testes e publica o site (`.github/workflows/pages.yml`). Para publicar manualmente: **Actions → Publicar no GitHub Pages → Run workflow**.

## Desenvolvimento

Não há dependências nem build.

```bash
npm start   # http://localhost:8000
npm test    # requer Node 22+
```
