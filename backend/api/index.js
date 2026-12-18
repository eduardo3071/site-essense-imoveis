// Função da Vercel: reaproveita a aplicação Nest compilada em dist/ (npm run build).
const { criarApp } = require("../dist/app");

let pronto;
module.exports = async (req, res) => {
  pronto ??= criarApp().then((app) => app.getHttpAdapter().getInstance());
  const express = await pronto;
  // A Vercel entrega a URL original; tira o prefixo /api se a rota vier por ele.
  if (req.url.startsWith("/api/")) req.url = req.url.slice(4);
  else if (req.url === "/api") req.url = "/";
  return express(req, res);
};
