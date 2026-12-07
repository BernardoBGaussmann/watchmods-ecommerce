// services/email.js
// E-mails transacionais via Resend (fetch, sem SDK); falhas não derrubam a ação

const money = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const base = (appUrl) => ({
  from: process.env.EMAIL_FROM || 'WatchModsBR <contato@bernardogaussmann.com.br>',
  appUrl: (appUrl || process.env.APP_BASE_URL || 'http://localhost:5173').replace(/\/$/, '')
});

async function send({ to, subject, html, text }) {
  if (!process.env.RESEND_API_KEY) return { sent: false, reason: 'missing_key' };
  if (!to) return { sent: false, reason: 'missing_to' };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: base().from, to: [to], subject, html, text })
    });
    if (!res.ok) throw new Error(`Resend ${res.status}`);
    return { sent: true };
  } catch (e) {
    console.warn('[email] falha ao enviar:', e.message);
    return { sent: false, reason: 'send_failed' };
  }
}

export async function sendOrderConfirmation({ to, order = {}, accessToken, baseUrl } = {}) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY ausente; confirmação não enviada');
    return { sent: false, reason: 'missing_key' };
  }
  if (!to) return { sent: false, reason: 'missing_to' };

  const appUrl = (baseUrl || process.env.APP_BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
  const link = `${appUrl}/pedido/${order.pedidoId}?token=${encodeURIComponent(accessToken ?? '')}`;
  const itens = order.itens ?? [];
  const nome = order.cliente?.nome ?? '';
  const pedidoId = order.pedidoId ?? '';
  const total = money(order.total ?? 0);
  const linhas = itens.map((i) => `- ${i.name}`).join('\n');
  const htmlItens = itens.map((i) => `<li>${esc(i.name)}</li>`).join('');

  const texto = [
    `Olá, ${nome}.`,
    '',
    'Obrigado pela sua compra! Recebemos seu pedido e em breve ele será preparado.',
    '',
    `Pedido: #${pedidoId}`,
    '',
    'Relógio(s):',
    linhas,
    '',
    `Total: ${total}`,
    '',
    `Acompanhar pedido: ${link}`,
    '',
    'Se precisar de ajuda, é só responder este e-mail.'
  ].join('\n');

  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#111">
  <h1 style="margin:0 0 16px">Obrigado pela sua compra!</h1>
  <p>Olá, ${esc(nome)}.</p>
  <p>Recebemos seu pedido e em breve ele será preparado.</p>
  <p><strong>Pedido:</strong> #${esc(pedidoId)}</p>
  <p><strong>Relógio(s):</strong></p>
  <ul>${htmlItens}</ul>
  <p><strong>Total:</strong> ${total}</p>
  <p><a href="${esc(link)}">Acompanhar pedido</a></p>
  <p><img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(link)}" alt="QR do pedido"></p>
  <p>Se precisar de ajuda, é só responder este e-mail.</p>
</div>`;

  return send({ to, subject: `WatchModsBR agradece sua compra! Pedido #${pedidoId}`, html, text: texto });
}

/** Pedido marcado como PAGO */
export async function sendOrderPaid({ to, order = {}, baseUrl } = {}) {
  const { appUrl } = base(baseUrl);
  const link = `${appUrl}/pedido/${order.pedidoId}`;
  const nome = order.cliente?.nome ?? '';
  const pedidoId = order.pedidoId ?? '';
  const total = money(order.total ?? 0);
  const itens = (order.itens ?? []).map(i => esc(i.name)).join(', ') || '—';

  const text = [
    `Olá, ${nome}.`,
    '',
    'Seu pagamento foi confirmado! O pedido agora segue para preparação e envio.',
    '',
    `Pedido: #${pedidoId}`,
    `Relógio(s): ${itens}`,
    `Total: ${total}`,
    '',
    `Acompanhar pedido: ${link} (use o link do e-mail de confirmação para acesso completo)`,
    '',
    'Se precisar de ajuda, é só responder este e-mail.'
  ].join('\n');

  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#111">
  <h1 style="margin:0 0 16px;color:#059669">Pagamento confirmado ✓</h1>
  <p>Olá, ${esc(nome)}.</p>
  <p>Seu pagamento foi confirmado! O pedido agora segue para preparação e envio.</p>
  <p><strong>Pedido:</strong> #${esc(pedidoId)}</p>
  <p><strong>Relógio(s):</strong> ${esc(itens)}</p>
  <p><strong>Total:</strong> ${total}</p>
  <p><a href="${esc(link)}">Ver pedido</a> (use o link do e-mail de confirmação para acesso completo)</p>
  <p>Se precisar de ajuda, é só responder este e-mail.</p>
</div>`;

  return send({ to, subject: `Pagamento confirmado — Pedido #${pedidoId}`, html, text });
}

/** Pedido marcado como ENVIADO (com previsão/observação) */
export async function sendOrderShipped({ to, order = {}, baseUrl, previsaoEntrega, observacao } = {}) {
  const { appUrl } = base(baseUrl);
  const link = `${appUrl}/pedido/${order.pedidoId}`;
  const nome = order.cliente?.nome ?? '';
  const pedidoId = order.pedidoId ?? '';
  const itens = (order.itens ?? []).map(i => esc(i.name)).join(', ') || '—';

  const text = [
    `Olá, ${nome}.`,
    '',
    'Seu pedido foi enviado! 📦',
    '',
    `Pedido: #${pedidoId}`,
    `Relógio(s): ${itens}`,
    previsaoEntrega ? `Previsão de entrega: ${previsaoEntrega}` : '',
    observacao ? `Observação: ${observacao}` : '',
    '',
    `Acompanhar pedido: ${link} (use o link do e-mail de confirmação para acesso completo)`,
    '',
    'Se precisar de ajuda, é só responder este e-mail.'
  ].filter(Boolean).join('\n');

  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#111">
  <h1 style="margin:0 0 16px;color:#2563eb">Pedido enviado 📦</h1>
  <p>Olá, ${esc(nome)}.</p>
  <p>Seu pedido foi enviado!</p>
  <p><strong>Pedido:</strong> #${esc(pedidoId)}</p>
  <p><strong>Relógio(s):</strong> ${esc(itens)}</p>
  ${previsaoEntrega ? `<p><strong>Previsão de entrega:</strong> ${esc(previsaoEntrega)}</p>` : ''}
  ${observacao ? `<p><strong>Observação:</strong> ${esc(observacao)}</p>` : ''}
  <p><a href="${esc(link)}">Ver pedido</a> (use o link do e-mail de confirmação para acesso completo)</p>
  <p>Se precisar de ajuda, é só responder este e-mail.</p>
</div>`;

  return send({ to, subject: `Seu pedido #${pedidoId} foi enviado`, html, text });
}

/** Pedido marcado como ENTREGUE */
export async function sendOrderDelivered({ to, order = {}, baseUrl } = {}) {
  const { appUrl } = base(baseUrl);
  const link = `${appUrl}/pedido/${order.pedidoId}`;
  const nome = order.cliente?.nome ?? '';
  const pedidoId = order.pedidoId ?? '';
  const itens = (order.itens ?? []).map(i => esc(i.name)).join(', ') || '—';

  const text = [
    `Olá, ${nome}.`,
    '',
    'Seu pedido foi entregue! ✅',
    '',
    `Pedido: #${pedidoId}`,
    `Relógio(s): ${itens}`,
    '',
    `Ver pedido: ${link} (use o link do e-mail de confirmação para acesso completo)`,
    '',
    'Se precisar de ajuda, é só responder este e-mail.'
  ].join('\n');

  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#111">
  <h1 style="margin:0 0 16px;color:#059669">Pedido entregue ✅</h1>
  <p>Olá, ${esc(nome)}.</p>
  <p>Seu pedido foi entregue com sucesso.</p>
  <p><strong>Pedido:</strong> #${esc(pedidoId)}</p>
  <p><strong>Relógio(s):</strong> ${esc(itens)}</p>
  <p><a href="${esc(link)}">Ver pedido</a> (use o link do e-mail de confirmação para acesso completo)</p>
  <p>Se precisar de ajuda, é só responder este e-mail.</p>
</div>`;

  return send({ to, subject: `Pedido #${pedidoId} entregue`, html, text });
}

/** Pedido CANCELADO ou DEVOLVIDO (opcional — só se adotado no fluxo) */
export async function sendOrderCancelledOrReturned({ to, order = {}, baseUrl, tipo, motivo } = {}) {
  const { appUrl } = base(baseUrl);
  const link = `${appUrl}/pedido/${order.pedidoId}`;
  const nome = order.cliente?.nome ?? '';
  const pedidoId = order.pedidoId ?? '';
  const itens = (order.itens ?? []).map(i => esc(i.name)).join(', ') || '—';
  const label = tipo === 'devolvido' ? 'Devolução registrada' : 'Pedido cancelado';

  const text = [
    `Olá, ${nome}.`,
    '',
    label + '.',
    '',
    `Pedido: #${pedidoId}`,
    `Relógio(s): ${itens}`,
    motivo ? `Motivo: ${motivo}` : '',
    '',
    `Ver pedido: ${link} (use o link do e-mail de confirmação para acesso completo)`,
    '',
    'Se precisar de ajuda, é só responder este e-mail.'
  ].filter(Boolean).join('\n');

  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#111">
  <h1 style="margin:0 0 16px;color:#dc2626">${esc(label)}</h1>
  <p>Olá, ${esc(nome)}.</p>
  <p>${esc(label.toLowerCase())}.</p>
  <p><strong>Pedido:</strong> #${esc(pedidoId)}</p>
  <p><strong>Relógio(s):</strong> ${esc(itens)}</p>
  ${motivo ? `<p><strong>Motivo:</strong> ${esc(motivo)}</p>` : ''}
  <p><a href="${esc(link)}">Ver pedido</a> (use o link do e-mail de confirmação para acesso completo)</p>
  <p>Se precisar de ajuda, é só responder este e-mail.</p>
</div>`;

  return send({ to, subject: `${label} — Pedido #${pedidoId}`, html, text });
}
