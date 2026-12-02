import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas, DOMMatrix, Path2D, ImageData } from "@napi-rs/canvas";
Object.assign(globalThis,{DOMMatrix,Path2D,ImageData});
const pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");
class CF { create(w,h){const c=createCanvas(w,h);return {canvas:c,context:c.getContext("2d")}} reset(t,w,h){t.canvas.width=w;t.canvas.height=h} destroy(t){t.canvas.width=0;t.canvas.height=0} }
const doc=await (await pdfjs.getDocument({data:new Uint8Array(readFileSync("/tmp/proposta-com-imagem.pdf")),CanvasFactory:CF,verbosity:0})).promise;
console.log("paginas",doc.numPages);
for(let p=1;p<=doc.numPages;p++){
 const c=await (await doc.getPage(p)).getTextContent();
 const t=c.items.map(x=>x.str).join(" ");
 if(/Figura|planta/i.test(t)) console.log("PAGINA",p,t.slice(0,300));
 const page=await doc.getPage(p); const vp=page.getViewport({scale:0.8}); const canvas=createCanvas(Math.floor(vp.width),Math.floor(vp.height));
 await page.render({canvasContext:canvas.getContext("2d"),viewport:vp}).promise;
 writeFileSync(`.verification/image-pdf-p${p}.png`,canvas.toBuffer("image/png"));
}
