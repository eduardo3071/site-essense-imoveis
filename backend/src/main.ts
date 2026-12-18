import { criarApp } from "./app";

async function iniciar() {
  const app = await criarApp();
  const porta = Number(process.env.PORT) || 4000;
  await app.listen(porta);
  console.log(`API do site Essense em http://localhost:${porta}`);
}
void iniciar();
