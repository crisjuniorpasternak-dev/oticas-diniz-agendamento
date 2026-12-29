const test = require('node:test');
const assert = require('node:assert');
const { abrir } = require('../src/db');
const { popularDadosTeste } = require('../src/dadosTeste');

test('dados fictícios de validação: rede completa e telefones que não existem', async () => {
  const db = await abrir(':memory:');
  const agora = new Date(2026, 11, 29, 10, 30);
  const resumo = await popularDadosTeste(db, agora);
  assert.strictEqual(resumo.unidades, 7);
  assert.ok(resumo.agendamentos > 1000 && resumo.fechamentos > 50);
  const tels = await db.all('SELECT telefone FROM clientes');
  assert.ok(tels.every((t) => /^\(00\) 9\d{4}-\d{4}$/.test(t.telefone)), 'todos os telefones com DDD 00');
  const emails = await db.all('SELECT email FROM clientes WHERE email IS NOT NULL');
  assert.ok(emails.every((e) => e.email.endsWith('@example.com')));
  assert.strictEqual(await popularDadosTeste(db, agora), false, 'não duplica');
  // Mesma semente, mesmos dados (vários servidores da Vercel mostram a mesma base)
  const outro = await abrir(':memory:');
  await popularDadosTeste(outro, agora);
  const ultimo = (d) => d.get('SELECT cliente_id, data, hora, status FROM agendamentos ORDER BY id DESC LIMIT 1');
  assert.deepStrictEqual(await ultimo(db), await ultimo(outro));
});
