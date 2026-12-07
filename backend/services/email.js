// services/email.js
// Confirmação de pedido via Resend (fetch, sem SDK); nunca derruba o checkout

const money = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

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
    'A WatchModsBR agradece sua compra!',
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
    'Estamos preparando seu pedido com carinho. Se precisar de ajuda, é só responder este e-mail.'
  ].join('\n');

  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#111">
  <h1 style="margin:0 0 16px">WatchModsBR agradece sua compra!</h1>
  <p>Olá, ${esc(nome)}.</p>
  <p>A WatchModsBR agradece sua compra! Recebemos seu pedido e em breve ele será preparado.</p>
  <p><strong>Pedido:</strong> #${esc(pedidoId)}</p>
  <p><strong>Relógio(s):</strong></p>
  <ul>${htmlItens}</ul>
  <p><strong>Total:</strong> ${total}</p>
  <p><a href="${esc(link)}">Acompanhar pedido</a></p>
  <p><img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(link)}" alt="QR do pedido"></p>
  <p>Estamos preparando seu pedido com carinho. Se precisar de ajuda, é só responder este e-mail.</p>
</div>`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'WatchModsBR <contato@bernardogaussmann.com.br>',
        to: [to],
        subject: `WatchModsBR agradece sua compra! Pedido #${pedidoId}`,
        html,
        text: texto
      })
    });
    if (!res.ok) throw new Error(`Resend ${res.status}`);
    return { sent: true };
  } catch (e) {
    console.warn('[email] falha ao enviar confirmação:', e.message);
    return { sent: false, reason: 'send_failed' };
  }
}
