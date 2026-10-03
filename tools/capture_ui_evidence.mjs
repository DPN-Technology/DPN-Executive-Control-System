import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const baseUrl=process.env.CAPTURE_BASE_URL||"http://127.0.0.1:8080";
const ceoPassword=process.env.CAPTURE_CEO_PASSWORD||"";
if(!ceoPassword) throw new Error("CAPTURE_CEO_PASSWORD is required");
const outputDir=path.resolve("docs/evidence/runtime");
await fs.mkdir(outputDir,{recursive:true});

const browser=await chromium.launch({headless:true});
const context=await browser.newContext({
  viewport:{width:1600,height:1000},
  colorScheme:"dark",
  reducedMotion:"reduce"
});
const page=await context.newPage();
const artifacts=[];

async function shot(file,label){
  await page.waitForTimeout(700);
  await page.screenshot({path:path.join(outputDir,file),fullPage:true});
  artifacts.push({file,label,route:new URL(page.url()).pathname||"/",viewport:"1600x1000"});
}

await page.goto(baseUrl,{waitUntil:"networkidle",timeout:90000});
await page.locator("#login").waitFor({state:"visible",timeout:30000});
await shot("ecs-secure-entry.png","Secure Executive Control Entry");

await page.locator("#email").fill("ceo@dpntechnology.com");
await page.locator("#password").fill(ceoPassword);
await page.getByRole("button",{name:"Enter DPN ECS"}).click();
await page.locator("#app:not(.hidden)").waitFor({state:"visible",timeout:30000});
await page.waitForTimeout(1200);
await shot("ecs-command-center.png","Authenticated Command Center");

for(const [label,file] of [
  ["Servers & Systems","ecs-servers-systems.png"],
  ["Integrations / Hooks","ecs-integrations.png"],
  ["Clearance Matrix","ecs-clearance-matrix.png"]
]){
  const button=page.getByRole("button",{name:label,exact:true}).first();
  if(await button.count()){
    await button.click();
    await page.waitForTimeout(900);
    await shot(file,label);
  }
}

await fs.writeFile(path.join(outputDir,"manifest.json"),JSON.stringify({
  schemaVersion:1,
  product:"DPN Executive Control System",
  repository:"DPN-Executive-Control-System",
  generatedAt:new Date().toISOString(),
  sourceCommit:process.env.GITHUB_SHA||"local",
  evidenceType:"actual-rendered-ui",
  dataBoundary:"Captured from a fresh isolated ECS runtime using generated runner-only CEO/COO/agent/master secrets. Authenticated views contain repository-defined seed records and runner-local state only; they are not production infrastructure, security, employee or live telemetry claims.",
  artifacts
},null,2)+"\n");

await browser.close();
