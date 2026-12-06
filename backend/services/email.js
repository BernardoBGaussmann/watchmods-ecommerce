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
  const linhas = itens.map((i) => `- ${i.quantity}x ${i.name} — ${money(i.totalItem ?? i.precoUnitario ?? 0)}`).join('\n');
  const htmlItens = itens.map((i) =>
    `<li>${i.quantity}x ${esc(i.name)} — ${money(i.totalItem ?? i.precoUnitario ?? 0)}</li>`).join('');
  const total = money(order.total ?? 0);
  const texto = `Pedido ${order.pedidoId} recebido!\n\n${linhas}\n\nTotal: ${total}\n\nAcompanhe: ${link}\n\nGuarde este link.`;
  const html = `<h1>Pedido ${esc(order.pedidoId)} recebido!</h1>
<p>Olá, ${esc(order.cliente?.nome ?? '')}.</p>
<ul>${htmlItens}</ul>
<p><strong>Total: ${total}</strong></p>
<p><a href="${esc(link)}">Acompanhar pedido</a></p>
<p><img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(link)}" alt="QR do pedido"></p>
<p>Guarde este link para consultar o pedido.</p>`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'WatchModsBR <contato@bernardogaussmann.com.br>',
        to: [to],
        subject: `Pedido ${order.pedidoId} recebido — WatchModsBR`,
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
