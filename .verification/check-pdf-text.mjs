import { readFileSync } from "node:fs";
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const doc = await (await pdfjs.getDocument({ data: new Uint8Array(readFileSync("/tmp/proposta-com-imagem.pdf")), verbosity: 0 })).promise;
let all = "";
for (let i = 1; i <= doc.numPages; i++) {
  const c = await (await doc.getPage(i)).getTextContent();
  all += c.items.map((x) => x.str).join(" ") + "\n";
}
console.log("paginas:",doc.numPages);
console.log("Figura:",all.includes("Figura"),"legenda:",all.includes("Figura de teste no PDF"));
