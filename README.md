# Quadros na parede

Pendura as suas fotos nas paredes reais da casa, no Meta Quest 3. É uma página (`index.html`, com three.js ao lado) que abre em
https://santoeverton.github.io/quadros-na-parede/ ou dentro do aplicativo instalado pelo cabo.

- `quest/`: o aplicativo do Quest. Ele entrega a página em `http://localhost:8423` e abre o navegador do Quest. As fotos e as posições
  ficam guardadas por endereço, então o aplicativo e o site têm listas separadas.
- `quest/montar.sh`: monta o aplicativo e a pasta do instalador para Windows. A assinatura não fica aqui.
- `teste/quest.mjs`: percorre o aplicativo num Quest 3 simulado, com o pacote `iwer` do npm.
