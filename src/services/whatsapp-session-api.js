"use strict";
const http=require("node:http");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const manager=require("../platforms/whatsapp/session-manager");
const autoLike=require("../features/utility/autolike");
const { getVolumeDiagnostics }=require("./volume-diagnostics");

function tokenOwners() {
  try {
    const parsed=JSON.parse(process.env.NOVARA_DASHBOARD_TOKENS || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Expected a JSON object mapping access tokens to owner IDs.");
    return parsed;
  } catch {
    throw new Error("NOVARA_DASHBOARD_TOKENS must be a valid JSON object.");
  }
}
function tokenMatches(expected,supplied) {
  if (!expected || !supplied) return false;
  const a=Buffer.from(String(expected)), b=Buffer.from(String(supplied));
  return a.length===b.length && crypto.timingSafeEqual(a,b);
}
function authenticate(req) {
  const supplied=String(req.headers.authorization || "").replace(/^Bearer\s+/i,"").trim();
  if (!supplied) return null;
  const owners=tokenOwners();
  for (const [token,ownerId] of Object.entries(owners)) if (tokenMatches(token,supplied)) return String(ownerId);
  if (tokenMatches(process.env.WHATSAPP_SESSION_API_TOKEN,supplied)) return "admin";
  return null;
}
function send(res,status,data) {
  res.writeHead(status,{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"});
  res.end(JSON.stringify(data));
}
async function body(req) {
  let raw=""; for await (const chunk of req) { raw+=chunk; if(raw.length>8192) throw new Error("Request body too large."); }
  return raw ? JSON.parse(raw) : {};
}
function startWhatsAppSessionApi() {
  const port=Number(process.env.PORT || process.env.WHATSAPP_API_PORT || 3001);
  const server=http.createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,"http://localhost");
      const pathname=url.pathname.endsWith("/") && url.pathname.length>1 ? url.pathname.slice(0,-1) : url.pathname;
      if(req.method==="GET" && (pathname==="/" || pathname==="/dashboard")) {
        const html=fs.readFileSync(path.resolve(__dirname,"../../dashboard/whatsapp/index.html"));
        res.writeHead(200,{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"});
        return res.end(html);
      }
      if(req.method==="GET" && pathname==="/health") return send(res,200,{ok:true,service:"novara-whatsapp-session-api"});
      if(req.method==="GET" && pathname==="/_admin/diagnostics/volume") {
        const supplied=String(req.headers.authorization || "").replace(/^Bearer\s+/i,"").trim();
        if(!tokenMatches(process.env.WHATSAPP_SESSION_API_TOKEN,supplied))
          return send(res,401,{error:"Unauthorized"});
        const diagnostics=await getVolumeDiagnostics();
        console.log("[NOVARA/VOLUME-DIAGNOSTICS]",JSON.stringify(diagnostics));
        return send(res,200,{ok:true,readOnly:true,...diagnostics});
      }
      const ownerId=authenticate(req);
      if(!ownerId) return send(res,401,{error:"Unauthorized"});
      if(req.method==="GET" && pathname==="/api/whatsapp/autolike")
        return send(res,200,{settings:autoLike.getAutoLikeConfig(),emojis:autoLike.ALLOWED_EMOJIS});
      if((req.method==="PUT" || req.method==="POST") && pathname==="/api/whatsapp/autolike") {
        const input=await body(req);
        const settings=autoLike.setAutoLikeConfig({
          status:input.status,
          message:input.message,
          emoji:input.emoji,
          scope:input.scope,
          contacts:input.contacts
        });
        return send(res,200,{ok:true,settings});
      }
      if(req.method==="GET" && pathname==="/api/whatsapp/sessions")
        return send(res,200,{sessions:await manager.listSessions(ownerId)});
      if(req.method==="POST" && pathname==="/api/whatsapp/sessions")
        return send(res,201,{session:await manager.createSession(ownerId)});
      const match=pathname.match(new RegExp("^/api/whatsapp/sessions/([a-zA-Z0-9_-]{8,80})(?:/(pairing-code))?$"));
      if(match && req.method==="GET" && !match[2]) {
        const session=await manager.getSession(match[1],ownerId);
        return session ? send(res,200,{session}) : send(res,404,{error:"Session not found"});
      }
      if(match && req.method==="POST" && match[2]) {
        const input=await body(req);
        return send(res,200,{session:await manager.requestPairingCode(match[1],ownerId,input.phoneNumber)});
      }
      if(match && req.method==="DELETE" && !match[2]) {
        const removed=await manager.deleteSession(match[1],ownerId);
        return send(res,removed?200:404,removed?{ok:true}:{error:"Session not found"});
      }
      return send(res,404,{error:"Not found"});
    } catch(error) { return send(res,400,{error:error.message || "Request failed"}); }
  });
  server.listen(port,"0.0.0.0",()=>console.log("[NOVARA] WhatsApp session API listening on",port));
  return server;
}
module.exports={startWhatsAppSessionApi};
