import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const baseUrl=process.env.CAPTURE_BASE_URL||"http://127.0.0.1:8080";
const outputDir=path.resolve("docs/evidence/runtime");
await fs.mkdir(outputDir,{recursive:true});

const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1600,height:1000},colorScheme:"dark",reducedMotion:"reduce"});
const page=await context.newPage();
const artifacts=[];

async function shot(file,label){
  await page.waitForTimeout(700);
  await page.screenshot({path:path.join(outputDir,file),fullPage:true});
  artifacts.push({file,label,route:new URL(page.url()).pathname||"/",viewport:"1600x1000"});
}

await page.goto(baseUrl,{waitUntil:"networkidle",timeout:90000});
await shot("ecs-secure-entry.png","Secure Executive Control Entry");

await fs.writeFile(path.join(outputDir,"manifest.json"),JSON.stringify({
  schemaVersion:1,
  product:"DPN Executive Control System",
  repository:"DPN-Executive-Control-System",
  generatedAt:new Date().toISOString(),
  sourceCommit:process.env.GITHUB_SHA||"local",
  evidenceType:"actual-rendered-ui",
  dataBoundary:"Captured from a fresh isolated ECS runtime before operator authentication. This proves the secure-entry frontend renders; it does not assert authenticated command-plane state, production infrastructure or live security telemetry.",
  artifacts
},null,2)+"\n");
await browser.close();
