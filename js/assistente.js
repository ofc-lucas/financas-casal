"use strict";
/* Assistente de IA: consentimento explícito e chave guardada só na memória da aba. */

const AI_PROVIDERS = { anthropic: "Claude (Anthropic)", gemini: "Google Gemini", openai: "OpenAI" };

const emptyKeys = () => ({ anthropic: "", gemini: "", openai: "" });

let sessionKeys = emptyKeys();

/* A Anthropic só aceita chamadas feitas direto do navegador com o último cabeçalho.
   Aqui a chave é da própria pessoa e fica só na memória da aba. */
const claudeHeaders = (key) => ({
  "x-api-key": key,
  "anthropic-version": "2026-10-21",
  "anthropic-dangerous-direct-browser-access": "true",
});

function saveAISettings() {
  const provider = $("#provider").value,
    model = $("#model").value.trim(),
    endpoint = $("#endpoint").value.trim();
  if (provider === "anthropic" && !endpoint && model && !model.startsWith("claude-")) {
    toast("Este modelo não é do Claude. Use “Ver modelos do Claude” para escolher um.", true);
    return;
  }
  if (endpoint && !validEndpoint(endpoint)) {
    toast("Use backend HTTPS ou localhost.", true);
    return;
  }
  const settings = { ...S.settings, aiProvider: provider, aiModel: model, aiEndpoint: endpoint };
  if ($("#apiKey").value.trim()) sessionKeys[provider] = $("#apiKey").value.trim();
  save([setField("settings", settings)], "Configuração salva; chave mantida somente na sessão.");
}

/* Lista os modelos da conta para não depender de nomes fixos, que mudam com o tempo. Envia só a chave. */
async function listClaudeModels() {
  const key = $("#apiKey").value.trim() || sessionKeys.anthropic;
  if (!key) {
    toast("Digite antes a chave da Anthropic.", true);
    return;
  }
  try {
    const response = await fetch("https://api.anthropic.com/v1/models?limit=100", { headers: claudeHeaders(key) }),
      data = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(aiError(response.status, data));
    if (!data.data?.length) throw Error("nenhum modelo disponível nesta conta.");
    $("#modelChoice").innerHTML = selectField(
      "modelList",
      "Modelos da sua conta",
      `<option value="">Escolha um modelo</option>` +
        simpleOptions(data.data.map((m) => [m.id, m.display_name || m.id])),
      `onchange="if(this.value)$('#model').value=this.value"`,
    );
    $("#provider").value = "anthropic";
    $("#modelList").focus();
  } catch (e) {
    toast("Não foi possível listar os modelos: " + e.message, true);
  }
}

/* Erros mais comuns em português; os demais mostram o texto do provedor. */
function aiError(code, data) {
  const text = data.error?.message || "";
  if (code === 401) return "chave recusada. Confira se copiou a chave inteira.";
  if (code === 402 || /credit balance/i.test(text)) return "sem créditos na conta do provedor.";
  if (code === 404) return "modelo não encontrado. Escolha outro em Configurações.";
  if (code === 429) return "limite de uso atingido. Espere um pouco e tente de novo.";
  if (code === 529) return "o provedor está sobrecarregado. Tente de novo em alguns minutos.";
  return text || `HTTP ${code}. Verifique modelo, chave, quota e permissões.`;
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
  <div class="row"><span>Provedor: ${esc(AI_PROVIDERS[S.settings.aiProvider])} · Modelo: ${esc(S.settings.aiModel || "não configurado")}</span><button onclick="go('settings')">Configurar</button><button onclick="if(!ui.busy){ui.chat=[];render()}">Limpar conversa</button></div>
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
  const destination = endpoint ? new URL(endpoint).host : AI_PROVIDERS[provider];
  if (!confirm(`Autoriza enviar resumos de gastos, receitas, obrigações, metas e esta conversa para: ${destination}?`))
    return;
  ui.chat.push({ role: "user", content: text });
  ui.busy = true;
  render();
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 120000);
  try {
    const context = aiContext(),
      recent = ui.chat.filter((m) => !m.failed).slice(-12),
      // A conversa enviada precisa começar por uma pergunta.
      messages = recent
        .slice(recent.findIndex((m) => m.role === "user"))
        .map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.content }));
    let url,
      headers = { "Content-Type": "application/json" },
      body;
    if (endpoint) {
      url = endpoint;
      body = { provider, model, context, messages };
    } else if (provider === "anthropic") {
      url = "https://api.anthropic.com/v1/messages";
      Object.assign(headers, claudeHeaders(key));
      // O limite inclui o raciocínio do modelo, por isso é bem maior que a resposta.
      body = { model, system: context, messages, max_tokens: 16000 };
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
    if (!response.ok) throw Error(aiError(response.status, data));
    if (data.stop_reason === "refusal") throw Error("o Claude preferiu não responder. Tente perguntar de outra forma.");
    const result = endpoint
      ? data.text
      : provider === "anthropic"
        ? data.content
            ?.filter((x) => x.type === "text")
            .map((x) => x.text)
            .join("") + (data.stop_reason === "max_tokens" ? "\n\n(Resposta cortada pelo limite de tamanho.)" : "")
        : provider === "openai"
          ? data.choices?.[0]?.message?.content
          : data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("");
    if (typeof result !== "string" || !result.trim()) throw Error("O provedor não retornou texto.");
    ui.chat.push({ role: "assistant", content: result });
    announce("Resposta recebida: " + result);
  } catch (e) {
    ui.chat.push({
      role: "assistant",
      failed: true,
      content: "Não foi possível concluir: " + (e.name === "AbortError" ? "tempo limite excedido." : e.message),
    });
  } finally {
    clearTimeout(timeout);
    ui.busy = false;
    render();
    $("#chatMessages").scrollTop = $("#chatMessages").scrollHeight;
  }
}
