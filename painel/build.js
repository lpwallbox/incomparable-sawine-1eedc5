// Gera o index.html final a partir de content/*.json (sem dependências).
// Roda no deploy da Netlify ("node build.js"). Tudo vai direto no HTML,
// o que ajuda o Google a ler o conteúdo.
const fs = require("fs");

const lerJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const site = lerJson("content/site.json");
const galeria = lerJson("content/galeria.json");
const produtos = lerJson("content/produtos.json");

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// JSON seguro para dentro de <script>
const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
const js = (v) =>
  JSON.stringify(v)
    .replace(/</g, "\\u003c")
    .split(LS).join("\\u2028")
    .split(PS).join("\\u2029");

let html = fs.readFileSync("index.html", "utf8");

// Troca o que está entre marcadores <!-- CMS:X:START --> ... <!-- CMS:X:END -->
// (ou /* CMS:X:START */ ... /* CMS:X:END */ dentro de scripts)
function bloco(nome, conteudo) {
  const re = new RegExp(
    `(<!--\\s*CMS:${nome}:START\\s*-->|/\\*\\s*CMS:${nome}:START\\s*\\*/)[\\s\\S]*?(<!--\\s*CMS:${nome}:END\\s*-->|/\\*\\s*CMS:${nome}:END\\s*\\*/)`
  );
  if (!re.test(html)) {
    console.warn(`Aviso: marcadores CMS:${nome} não encontrados no index.html`);
    return;
  }
  html = html.replace(re, (_, ini, fim) => `${ini}${conteudo}${fim}`);
}

// 1) Textos simples: elementos com data-cms="chave"
for (const chave of ["titulo", "subtitulo"]) {
  const re = new RegExp(
    `(<([a-zA-Z0-9]+)[^>]*\\sdata-cms="${chave}"[^>]*>)[\\s\\S]*?(</\\2>)`
  );
  html = html.replace(re, (_, abre, _t, fecha) => `${abre}${esc(site[chave])}${fecha}`);
}

// 2) História: parágrafos separados por linha em branco + destaque
const paragrafos = String(site.historia || "")
  .split(/\n\s*\n/)
  .map((p) => p.trim())
  .filter(Boolean)
  .map((p) => `<p>${esc(p)}</p>`);
if (site.historia_destaque) {
  paragrafos.push(`<p class="hl2">${esc(site.historia_destaque)}</p>`);
}
bloco("HISTORIA", "\n" + paragrafos.join("\n") + "\n");

// 3) Contato e redes (número só com dígitos, com 55)
let zap = String(site.whatsapp || "").replace(/\D/g, "");
if (zap && !zap.startsWith("55")) zap = "55" + zap;
bloco(
  "CONFIG",
  `var WHATS=${js(zap)},SOCIAL={instagram:${js(site.instagram || "")},facebook:${js(
    site.facebook || ""
  )}},FORM_ENDPOINT="";`
);
bloco("TELEFONE", `WhatsApp: ${esc(site.telefone)}`);
if (zap) {
  html = html.replace(/("telephone":")[^"]*(")/, (_, a, b) => `${a}+${zap}${b}`);
}

// 4) Serviços ("Nossas soluções"): [ícone, nome, descrição]
bloco(
  "SERVICOS",
  "\nvar SERV=" +
    js((site.servicos || []).map((s) => [s.icone || "bolt", s.nome, s.descricao])) +
    ";\n"
);

// 5) Carregadores à venda (catálogo e preços)
const lista = (produtos.produtos || []).map((p) => {
  const o = {
    b: p.marca,
    n: p.modelo,
    i: p.imagem || "home",
    d: p.descricao || "",
    p: Number(p.potencia) || 0,
    t: p.tipo || "AC",
    c: p.conector || "",
    a: p.aplicacao || "",
    s: p.caracteristicas || [],
  };
  if (p.preco !== undefined && p.preco !== null && p.preco !== "") o.v = Number(p.preco);
  return o;
});
bloco("PRODUTOS", "\nvar P=" + js(lista) + ";\n");

// 6) Galeria de obras (fotos e vídeos)
bloco(
  "GALERIA",
  "\n" +
    (galeria.itens || [])
      .map((f) =>
        f.tipo === "video"
          ? `<figure><video controls playsinline preload="none"${
              f.capa ? ` poster="${esc(f.capa)}"` : ""
            } src="${esc(f.arquivo)}"></video><figcaption>${esc(f.legenda)}</figcaption></figure>`
          : `<figure><img src="${esc(f.arquivo)}" alt="${esc(f.legenda)}" loading="lazy"><figcaption>${esc(
              f.legenda
            )}</figcaption></figure>`
      )
      .join("") +
    "\n"
);

fs.writeFileSync("index.html", html);
console.log("index.html atualizado.");
