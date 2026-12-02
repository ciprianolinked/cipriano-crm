import { chromium, request } from "@playwright/test";
import assert from "node:assert/strict";
const baseURL = "http://127.0.0.1:3000";
const api = await request.newContext({ baseURL });
const gen = await api.post("/api/generate", { data: { type: "completa", clientName: "QA PDF Imagem", site: "Rua B", validityDays: 15, artIncluded: true,
  briefing: { purpose:"projeto", cameras:4, doors:1, fenceMeters:0, monitoring:false, alarm:false, intercom:false, network:true, maintenance:false, notes:"", priority:"seguranca", miscPct:8, infraPct:10, marginPct:5, laborValue:2800, valueBlock:{installments:3,entryPct:50}, comodato:{enabled:false,termMonths:36,monthlyCents:null,residualCents:0} }, customItems:[] } });
const { draft } = await gen.json();
const id = (await (await api.post("/api/proposals",{data:{type:"completa",status:"novo",draft}})).json()).proposal.id;
const { createCanvas } = await import("@napi-rs/canvas");
const c = createCanvas(800, 500); const ctx = c.getContext("2d"); ctx.fillStyle="#0a192f"; ctx.fillRect(0,0,800,500); ctx.fillStyle="#00e5ff"; ctx.font="bold 46px sans-serif"; ctx.fillText("PLANTA DE PONTOS", 70, 250);
const png = c.toBuffer("image/png");
const form=new FormData(); form.set("file",new Blob([png],{type:"image/png"}),"planta.png"); form.set("caption","Figura de teste no PDF"); form.set("scope","Geral");
await api.post(`/api/proposals/${id}/images`,{multipart:form});
const browser=await chromium.launch();
try {
 const page=await (await browser.newContext({acceptDownloads:true})).newPage();
 await page.goto(`${baseURL}/propostas/${id}`,{waitUntil:"networkidle"});
 const dl=page.waitForEvent("download",{timeout:60000});
 await page.getByRole("button",{name:"Baixar PDF",exact:true}).first().click();
 const d=await dl;
 await d.saveAs("/tmp/proposta-com-imagem.pdf");
 const fs=await import("node:fs");
 const bytes=fs.readFileSync("/tmp/proposta-com-imagem.pdf");
 console.log("PDF baixado:",d.suggestedFilename(),"bytes:",bytes.length);
 console.log("erro na tela:",await page.getByText("Não foi possível gerar o PDF").count());
} finally { await api.delete(`/api/proposals?id=${id}`); await browser.close(); }
