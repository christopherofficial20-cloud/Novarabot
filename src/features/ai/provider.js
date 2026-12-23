"use strict";
async function generateText(prompt) {
  if (process.env.FEATURE_AI !== "true") throw new Error("AI feature is disabled.");
  const endpoint=process.env.AI_API_URL, key=process.env.AI_API_KEY, model=process.env.AI_MODEL;
  if (!endpoint || !key || !model) throw new Error("AI poko konfigire. Mete AI_API_URL, AI_API_KEY ak AI_MODEL nan anviwònman hosting lan.");
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+key},body:JSON.stringify({model,messages:[{role:"user",content:String(prompt||"")}],temperature:0.7}),signal:AbortSignal.timeout(30000)});
  if(!response.ok) throw new Error("Founisè AI a pa reponn: HTTP "+response.status);
  const data=await response.json();
  const answer=data.choices?.[0]?.message?.content;
  if(typeof answer!=="string"||!answer.trim()) throw new Error("Founisè AI a pa retounen tèks.");
  return answer.trim().slice(0,6000);
}
module.exports = { generateText };
