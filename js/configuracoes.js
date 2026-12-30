"use strict";
/* Tela de configurações e cadastros de pessoas, contas, cartões, categorias e meios. */

function viewRecovery() {
  return cardBox(
    "Não foi possível abrir seus dados",
    `<div class="note">Os dados continuam guardados neste navegador e nada foi apagado. Para protegê-los, o programa fica bloqueado até você escolher uma opção.<br>Motivo: ${esc(blocked.message)}</div>
  <p><strong>1.</strong> Baixe uma cópia dos dados como estão.</p><button class="primary" onclick="downloadDamaged()">Baixar cópia dos dados</button>
  <p><strong>2.</strong> Depois, escolha como continuar:</p><div class="row"><button onclick="$('#importFile').click()">Importar um backup JSON</button><button onclick="recoverPrevious()">Recuperar base anterior</button><button class="danger" onclick="clearAll()">Começar do zero</button></div>
  <p class="muted small">Em qualquer opção, os dados com problema também ficam guardados neste navegador e podem ser baixados em Configurações.</p>`,
  );
}

/* Configurações e cadastros, exclusões protegidas por referências. */
function viewSettings() {
  return `<div class="grid g2">
  ${cardBox("Pessoas", S.people.map((p) => `<div class="row between" style="margin:8px 0">${who(p)}<button onclick="editPerson('${p.id}')">Editar</button></div>`).join("") + `<button onclick="editPerson()">＋ Pessoa</button>`)}
  ${cardBox("Contas financeiras", S.accounts.map((a) => `<div class="row between" style="margin:8px 0"><span>${esc(a.name)} · ${esc(pn(a.person))}<br><small class="muted">Inicial: ${money(a.opening)}</small></span><div class="actions"><button onclick="editAccount('${a.id}')">Editar</button><button class="danger" onclick="deleteAccount('${a.id}')">Excluir</button></div></div>`).join("") + `<button onclick="editAccount()">＋ Conta</button>`)}
  ${cardBox("Cartões", S.cards.map((c) => `<div class="row between" style="margin:8px 0"><span>${esc(c.name)} · fecha ${c.closeDay} / vence ${c.dueDay}</span><div class="actions"><button onclick="editCard('${c.id}')">Editar</button><button class="danger" onclick="deleteCard('${c.id}')">Excluir</button></div></div>`).join("") + `<button onclick="editCard()">＋ Cartão</button>`)}
  ${cardBox("Meios de pagamento", `<p class="muted small">Meios não possuem saldo. Contas financeiras possuem saldo.</p>${S.methods.map((m) => `<span class="badge">${esc(m)}</span>`).join(" ")}<p><button onclick="editMethods()">Editar meios</button></p>`)}
  ${cardBox("Categorias e orçamento", S.categories.map((c) => `<div class="row between" style="margin:8px 0"><span>${esc(c.name)} · ${money(c.budget)}</span><div class="actions"><button onclick="editCategory('${c.id}')">Editar</button><button class="danger" onclick="deleteCategory('${c.id}')">Excluir</button></div></div>`).join("") + `<button onclick="editCategory()">＋ Categoria</button>`)}
  ${cardBox(
    "Assistente IA",
    `<div class="note">Chaves ficam apenas na memória desta aba e não entram no backup. Para uso compartilhado, use um backend próprio. O provedor nunca é trocado automaticamente.</div>
  ${selectField("provider", "Provedor", simpleOptions(Object.entries(AI_PROVIDERS), S.settings.aiProvider))}
  ${field("model", "Modelo — informe um disponível na sua conta", S.settings.aiModel || "")}
  ${field("endpoint", "Backend próprio opcional — URL HTTPS", S.settings.aiEndpoint || "", "url")}
  ${field("apiKey", "Chave da sessão — não persistida", "", "password", 'autocomplete="off"')}
  <div id="modelChoice"></div>
  <div class="row"><button onclick="listClaudeModels()">Ver modelos do Claude</button><button class="primary" onclick="saveAISettings()">Salvar configuração / sessão</button></div>`,
  )}
  ${cloudBox()}
  ${cardBox("Backup e recuperação", `<div class="row"><button onclick="exportJSON()">Exportar JSON</button><button onclick="$('#importFile').click()">Importar JSON</button><button onclick="exportCSV(false)">CSV completo</button><button onclick="recoverPrevious()">Recuperar pré-importação</button>${damagedCopy() !== null ? `<button onclick="downloadDamaged()">Baixar cópia danificada</button>` : ""}</div><p class="muted small">Importações substituem a base após validação. Um backup anterior é salvo antes da troca.</p><p><button onclick="importLegacyBrowser()">Importar dados v3 deste navegador</button></p><p><button class="danger" onclick="clearAll()">Apagar dados desta versão</button></p>`)}
  </div>`;
}

function editPerson(pid = "") {
  const p = person(pid) || { name: "", avatar: "", color: AVATAR_COLORS[S.people.length % 8][0] };
  modal(pid ? "Editar pessoa" : "Nova pessoa", avatarFields(p), (f) =>
    commit([put("people", { ...p, id: pid || id(), ...readAvatar(f) })], "Pessoa salva; lançamentos antigos mantidos."),
  );
  bindAvatarPreview();
}

function editAccount(aid = "", kind = "") {
  const a = account(aid) || { name: "", opening: 0, person: viewPerson() || S.people[0]?.id, kind },
    old = account(aid),
    // Moeda tem campos próprios: o tipo só é escolhido no cadastro.
    kinds = Object.entries(ACCOUNT_KINDS).filter(([key]) => !old || (key === "currency") === (old.kind === "currency"));
  modal(
    aid ? "Editar conta" : "Nova conta",
    `<div class="formgrid">${field("name", "Nome", a.name, "text", "required")}${selectField("person", "Titular", options(S.people, a.person))}${selectField("kind", "Tipo", simpleOptions(kinds, a.kind || ""), `class="full" onchange="accountFields()"`)}</div><div class="formgrid" data-currency="no">${field("opening", "Saldo inicial (R$)", amtInput(Math.abs(a.opening)), "text")}${selectField(
      "negative",
      "Sinal do saldo inicial",
      simpleOptions(
        [
          ["no", "Positivo"],
          ["yes", "Negativo"],
        ],
        a.opening < 0 ? "yes" : "no",
      ),
    )}<div class="note full">O saldo inicial antecede todas as movimentações cadastradas. Não deve incluir novamente as receitas registradas.</div></div>
    <div class="formgrid" data-currency="yes">${
      old
        ? `<div class="note full">Para mudar a quantidade ou a cotação, use “Atualizar cotação” na página inicial.</div>`
        : `${selectField("code", "Moeda", simpleOptions(Object.entries(CURRENCIES), "USD"))}${field("units", "Quantidade que vocês têm", "", "text", 'inputmode="decimal"')}${field("rate", "Cotação de hoje (R$)", "", "text", 'inputmode="decimal" placeholder="Ex.: 5,43"')}`
    }</div>`,
    (f) => {
      if (!f.name.trim() || !person(f.person)) throw Error("Nome e titular são obrigatórios.");
      const type = f.kind || "",
        currency = type === "currency";
      if (old && type !== (old.kind || "")) checkKindChange(old, type);
      commit([
        put("accounts", {
          ...a,
          id: aid || id(),
          name: f.name.trim(),
          person: f.person,
          kind: type,
          opening: currency
            ? old
              ? old.opening
              : Math.round(cents(f.units) * readRate(f.rate))
            : cents(f.opening) * (f.negative === "yes" ? -1 : 1),
          ...(type && !a.since ? { since: monthOf(today()) } : {}),
          ...(currency && !old ? { code: f.code, units: cents(f.units) } : {}),
        }),
      ]);
    },
  );
  accountFields();
}

/* Conta que recebe ou paga precisa continuar no dia a dia, senão esse dinheiro sairia do fechamento do mês. */
function checkKindChange(a, type) {
  const events = cashEvents().filter((e) => e.account === a.id);
  if (
    type &&
    (events.some((e) => !e.transfer) ||
      S.incomes.some((r) => r.account === a.id) ||
      S.transactions.some((t) => t.account === a.id))
  )
    throw Error(
      "Esta conta tem receitas ou pagamentos e precisa continuar no dia a dia. Crie outra para o dinheiro guardado.",
    );
  if (events.some((e) => e.yield))
    throw Error("Este investimento tem rendimentos registrados e não pode mudar de tipo.");
  if (type && dailyAccounts().length === 1 && !a.kind) throw Error("Mantenha pelo menos uma conta do dia a dia.");
}

function deleteAccount(aid) {
  if (
    S.goals.some((g) => g.account === aid) ||
    cashEvents().some((e) => e.account === aid) ||
    S.incomes.some((r) => r.account === aid) ||
    S.transactions.some((t) => [t.account, t.from, t.to].includes(aid))
  ) {
    toast(
      "Conta vinculada a movimentações, rendimentos, receitas recorrentes ou metas. Mantenha o cadastro ou remova os vínculos primeiro.",
      true,
    );
    return;
  }
  deleteRecord("accounts", aid);
}

function editCard(cid = "") {
  const c = card(cid) || { name: "", closeDay: 15, dueDay: 25, limit: 0, person: S.people[0]?.id };
  modal(
    cid ? "Editar cartão" : "Novo cartão",
    `<div class="formgrid">${field("name", "Nome", c.name, "text", "required")}${selectField("person", "Titular", options(S.people, c.person))}${field("closeDay", "Fecha dia", c.closeDay, "number", 'min="1" max="31" required')}${field("dueDay", "Vence dia", c.dueDay, "number", 'min="1" max="31" required')}${field("limit", "Limite (R$)", amtInput(c.limit), "text", "required")}</div><div class="note">Alterar fechamento não reorganiza automaticamente compras já atribuídas a faturas. Compras novas usam a regra atual.</div>`,
    (f) => {
      const closeDay = +f.closeDay,
        dueDay = +f.dueDay;
      if (!f.name.trim() || ![closeDay, dueDay].every((n) => Number.isInteger(n) && n >= 1 && n <= 31))
        throw Error("Nome e dias válidos são obrigatórios.");
      commit([
        put("cards", {
          ...c,
          id: cid || id(),
          name: f.name.trim(),
          person: f.person,
          closeDay,
          dueDay,
          limit: cents(f.limit),
        }),
      ]);
    },
  );
}

function deleteCard(cid) {
  if (S.transactions.some((t) => t.card === cid) || S.invoicePayments.some((p) => p.card === cid)) {
    toast("Cartão possui movimentações ou pagamentos vinculados.", true);
    return;
  }
  deleteRecord("cards", cid);
}

function editCategory(cid = "") {
  const c = category(cid) || { name: "", budget: 0 };
  modal(
    cid ? "Editar categoria" : "Nova categoria",
    field("name", "Nome", c.name, "text", "required") +
      field("budget", "Orçamento mensal (R$)", amtInput(c.budget), "text", "required"),
    (f) => {
      if (!f.name.trim()) throw Error("Nome obrigatório.");
      commit([put("categories", { ...c, id: cid || id(), name: f.name.trim(), budget: cents(f.budget) })]);
    },
  );
}

function deleteCategory(cid) {
  if (S.transactions.some((t) => t.cat === cid) || S.bills.some((b) => b.cat === cid)) {
    toast("Categoria possui lançamentos ou contas vinculadas.", true);
    return;
  }
  deleteRecord("categories", cid);
}

function editMethods() {
  modal(
    "Meios de pagamento",
    `<label for="methods">Um por linha</label><textarea name="methods" id="methods">${esc(S.methods.join("\n"))}</textarea>`,
    (f) => {
      const methods = [
        ...new Set(
          f.methods
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ];
      if (!methods.length) throw Error("Cadastre pelo menos um meio.");
      commit([setField("methods", methods)]);
    },
  );
}
