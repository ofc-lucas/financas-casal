"use strict";
/* Assistente de IA: consentimento explícito e chave guardada só na memória da aba. */

let sessionKeys = { gemini: "", openai: "" };

function saveAISettings() {
  const provider = $("#provider").value,
    endpoint = $("#endpoint").value.trim();
  if (endpoint && !validEndpoint(endpoint)) {
    toast("Use backend HTTPS ou localhost.", true);
    return;
  }
  const settings = { ...S.settings, aiProvider: provider, aiModel: $("#model").value.trim(), aiEndpoint: endpoint };
  if ($("#apiKey").value.trim()) sessionKeys[provider] = $("#apiKey").value.trim();
  save([setField("settings", settings)], "Configuração salva; chave mantida somente na sessão.");
}

function aiContext() {
  const expenses = spentIn(ui.month),
    cash = realCash(ui.month);
  return `Você é um assistente financeiro. Responda em português, sem inventar dados e distinguindo competência e caixa.
Período: ${monthBR(ui.month)}. Hoje: ${dateBR(today())}.
Gastos por competência: ${money(sum(expenses))}.
Entradas efetivas: ${money(
    sum(
      cash.filter((e) => e.delta > 0),
      (e) => e.delta,
    ),
  )}.
Saídas efetivas: ${money(
    -sum(
      cash.filter((e) => e.delta < 0),
      (e) => e.delta,
    ),
  )}.
Categorias (gasto / orçamento): ${S.categories.map((c) => `${c.name}: ${money(spentOn(c.id, expenses))}/${money(c.budget)}`).join("; ")}.
Obrigações pendentes: ${obligations(ui.month)
    .map((o) => `${o.label}: ${money(o.amount)} vence ${dateBR(o.due)}`)
    .join("; ")}.
Metas: ${S.goals.map((g) => `${g.name}: ${money(goalCurrent(g))}/${money(g.target)}`).join("; ")}.
Dados são resumos. Não há acesso a extratos bancários externos.`;
}

function viewChat() {
  return cardBox(
    "Assistente financeiro",
    `<div class="note">Antes de enviar, o programa solicita autorização para compartilhar resumos financeiros e o histórico desta conversa com o provedor ou backend configurado. Mensagens são exibidas como texto, sem interpretar HTML.</div>
  <div class="row"><span>Provedor: ${esc(S.settings.aiProvider)} · Modelo: ${esc(S.settings.aiModel || "não configurado")}</span><button onclick="go('settings')">Configurar</button><button onclick="if(!ui.busy){ui.chat=[];render()}">Limpar conversa</button></div>
  <div class="chat" id="chatMessages">${ui.chat.map((m) => `<div class="message ${m.role}"><strong>${m.role === "user" ? "Você" : "Assistente"}</strong><br>${esc(m.content)}</div>`).join("")}</div>
  <textarea id="chatInput" aria-label="Sua pergunta" placeholder="Sua pergunta" ${ui.busy ? "disabled" : ""}></textarea><div class="row"><button class="primary" ${ui.busy ? "disabled" : ""} onclick="sendChat()">${ui.busy ? "Consultando…" : "Enviar"}</button></div>`,
  );
}

async function sendChat() {
  if (ui.busy) return;
  const text = $("#chatInput").value.trim(),
    provider = S.settings.aiProvider,
    model = S.settings.aiModel,
    key = sessionKeys[provider],
    endpoint = S.settings.aiEndpoint;
  if (!text) return;
  if (!model || (!endpoint && !key)) {
    toast("Configure o modelo e a chave da sessão ou um backend.", true);
    return;
  }
  const destination = endpoint ? new URL(endpoint).host : { openai: "OpenAI", gemini: "Google Gemini" }[provider];
  if (!confirm(`Autoriza enviar resumos de gastos, receitas, obrigações, metas e esta conversa para: ${destination}?`))
    return;
  ui.chat.push({ role: "user", content: text });
  ui.busy = true;
  render();
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const context = aiContext(),
      messages = ui.chat
        .slice(-12)
        .map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.content }));
    let url,
      headers = { "Content-Type": "application/json" },
      body;
    if (endpoint) {
      url = endpoint;
      body = { provider, model, context, messages };
    } else if (provider === "openai") {
      url = "https://api.openai.com/v1/chat/completions";
      headers.Authorization = "Bearer " + key;
      body = { model, messages: [{ role: "system", content: context }, ...messages], max_tokens: 1200 };
    } else {
      url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent";
      headers["x-goog-api-key"] = key;
      body = {
        systemInstruction: { parts: [{ text: context }] },
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
      };
    }
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
      throw Error(data.error?.message || `HTTP ${response.status}. Verifique modelo, chave, quota e permissões.`);
    const result = endpoint
      ? data.text
      : provider === "openai"
        ? data.choices?.[0]?.message?.content
        : data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("");
    if (typeof result !== "string" || !result.trim()) throw Error("O provedor não retornou texto.");
    ui.chat.push({ role: "assistant", content: result });
    announce("Resposta recebida: " + result);
  } catch (e) {
    ui.chat.push({
      role: "assistant",
      content: "Não foi possível concluir: " + (e.name === "AbortError" ? "tempo limite excedido." : e.message),
    });
  } finally {
    clearTimeout(timeout);
    ui.busy = false;
    render();
    $("#chatMessages").scrollTop = $("#chatMessages").scrollHeight;
  }
}
