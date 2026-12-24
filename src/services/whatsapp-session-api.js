"use strict";
const http=require("node:http");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const manager=require("../platforms/whatsapp/session-manager");
const database=require("./database");
const autoLike=require("../features/utility/autolike");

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
async function authenticate(req) {
  const supplied=String(req.headers.authorization || "").replace(/^Bearer\s+/i,"").trim();
  if (!supplied) return null;
  const owners=tokenOwners();
  for (const [token,ownerId] of Object.entries(owners)) if (tokenMatches(token,supplied)) return String(ownerId);
  if (tokenMatches(process.env.WHATSAPP_SESSION_API_TOKEN,supplied)) return "admin";
  const tokenHash=crypto.createHash("sha256").update(supplied).digest("hex");
  return await database.findWhatsAppOwnerByAccessTokenHash(tokenHash);
}
function send(res,status,data) {
  res.writeHead(status,{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","access-control-allow-origin":"*","access-control-allow-methods":"GET, POST, PUT, DELETE, OPTIONS","access-control-allow-headers":"Authorization, Content-Type","access-control-max-age":"600","vary":"Origin"});
  res.end(JSON.stringify(data));
}
async function body(req) {
  let raw=""; for await (const chunk of req) { raw+=chunk; if(raw.length>8192) throw new Error("Request body too large."); }
  return raw ? JSON.parse(raw) : {};
}

const accessRequestRate = new Map();
function allowAccessRequest(ip) {
  const now=Date.now(), windowMs=15*60*1000, limit=5;
  const current=(accessRequestRate.get(ip)||[]).filter(ts=>now-ts<windowMs);
  if(current.length>=limit) return false;
  current.push(now); accessRequestRate.set(ip,current); return true;
}
function accessCodeHash(id,code) {
  const pepper=process.env.NOVARA_ACCESS_CODE_PEPPER;
  if(!pepper || pepper.length<32) throw new Error("NOVARA_ACCESS_CODE_PEPPER must be configured with at least 32 characters.");
  return crypto.createHmac("sha256",pepper).update(String(id)+":"+String(code)).digest("hex");
}

function startWhatsAppSessionApi() {
  const port=Number(process.env.PORT || process.env.WHATSAPP_API_PORT || 3001);
  const server=http.createServer(async(req,res)=>{
    try {
      if(req.method==="OPTIONS") {
        res.writeHead(204,{"access-control-allow-origin":"*","access-control-allow-methods":"GET, POST, PUT, DELETE, OPTIONS","access-control-allow-headers":"Authorization, Content-Type","access-control-max-age":"600","vary":"Origin"});
        return res.end();
      }
      const url=new URL(req.url,"http://localhost");
      const pathname=url.pathname.endsWith("/") && url.pathname.length>1 ? url.pathname.slice(0,-1) : url.pathname;
      if(req.method==="GET" && (pathname==="/" || pathname==="/dashboard")) {
        const html=fs.readFileSync(path.resolve(__dirname,"../../dashboard/whatsapp/index.html"));
        res.writeHead(200,{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"});
        return res.end(html);
      }
      if(req.method==="GET" && pathname==="/health") return send(res,200,{ok:true,service:"novara-whatsapp-session-api"});

      // Public registration and one-time code verification; neither creates a WhatsApp socket.
      if(req.method==="POST" && pathname==="/api/access-requests") {
        const ip=String(req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
        if(!allowAccessRequest(ip)) return send(res,429,{error:"Too many access requests. Try again in 15 minutes."});
        const input=await body(req);
        const displayName=String(input.displayName||"").trim().slice(0,80);
        const phoneE164=String(input.phoneNumber||"").replace(/[\s().-]/g,"");
        if(displayName.length<2 || !/^\+[1-9]\d{7,14}$/.test(phoneE164))
          return send(res,400,{error:"Provide a name and a valid international phone number in E.164 format."});
        const recent=await database.createWhatsAppAccessRequest({displayName,phoneE164});
        return send(res,201,{request:{id:recent.id,status:recent.status,createdAt:recent.createdAt},message:"Request submitted. Wait for the administrator to send a verification code."});
      }
      const verifyMatch=pathname.match(/^\/api\/access-requests\/([0-9a-f-]{36})\/verify$/i);
      if(req.method==="POST" && verifyMatch) {
        const input=await body(req), code=String(input.code||"").trim();
        if(!/^\d{5}$/.test(code)) return send(res,400,{error:"Enter the five-digit verification code."});
        const verified=await database.verifyWhatsAppAccessCode(verifyMatch[1],accessCodeHash(verifyMatch[1],code));
        return verified ? send(res,200,{ok:true,status:"verified",message:"Code verified. The administrator must still approve your request."})
          : send(res,400,{error:"Invalid, expired, or already-used code. Contact the administrator."});
      }
      const ownerId=await authenticate(req);
      if(!ownerId) return send(res,401,{error:"Unauthorized"});
      if(ownerId==="admin" && req.method==="GET" && pathname==="/api/admin/summary")
        return send(res,200,{summary:await database.getWhatsAppAdminSummary()});
      if(ownerId==="admin" && req.method==="GET" && pathname==="/api/admin/sessions") {
        const sessions=await manager.listAllSessionSummaries();
        const counts=sessions.reduce((out,item)=>{out[item.status]=(out[item.status]||0)+1;return out;},{});
        return send(res,200,{sessions,counts});
      }
      if(ownerId==="admin" && req.method==="GET" && pathname==="/api/admin/access-requests") {
        const status=url.searchParams.get("status")||"pending";
        const allowed=["pending","code_issued","verified","approved","rejected","expired","all"];
        if(!allowed.includes(status)) return send(res,400,{error:"Invalid status filter."});
        return send(res,200,{requests:await database.listWhatsAppAccessRequests({status})});
      }
      const issueMatch=pathname.match(/^\/api\/admin\/access-requests\/([0-9a-f-]{36})\/issue-code$/i);
      if(ownerId==="admin" && req.method==="POST" && issueMatch) {
        const code=String(crypto.randomInt(0,100000)).padStart(5,"0");
        const expiresAt=new Date(Date.now()+10*60*1000).toISOString();
        const issued=await database.issueWhatsAppAccessCode(issueMatch[1],accessCodeHash(issueMatch[1],code),expiresAt);
        return issued ? send(res,200,{request:issued,code,expiresAt,message:"Share this code privately. It is shown only in this response."})
          : send(res,409,{error:"Request cannot receive a code in its current state."});
      }
      const approveMatch=pathname.match(/^\/api\/admin\/access-requests\/([0-9a-f-]{36})\/approve$/i);
      if(ownerId==="admin" && req.method==="POST" && approveMatch) {
        const owner="user_"+crypto.randomUUID();
        const accessToken=crypto.randomBytes(32).toString("base64url");
        const tokenHash=crypto.createHash("sha256").update(accessToken).digest("hex");
        const approved=await database.approveWhatsAppAccessRequest({id:approveMatch[1],ownerId:owner,accessTokenHash:tokenHash,reviewedBy:"admin"});
        return approved ? send(res,200,{user:approved,accessToken,message:"Copy this user token now. It will not be shown again."})
          : send(res,409,{error:"Request must have a verified code before approval."});
      }
      const rejectMatch=pathname.match(/^\/api\/admin\/access-requests\/([0-9a-f-]{36})\/reject$/i);
      if(ownerId==="admin" && req.method==="POST" && rejectMatch) {
        const input=await body(req);
        const rejected=await database.rejectWhatsAppAccessRequest({id:rejectMatch[1],reviewedBy:"admin",reason:String(input.reason||"Access request rejected.").slice(0,240)});
        return rejected ? send(res,200,{request:rejected}) : send(res,409,{error:"Request cannot be rejected in its current state."});
      }

      if(ownerId!=="admin" && pathname==="/api/whatsapp/autolike")
        return send(res,403,{error:"Auto Like is currently an administrator-managed shared setting. Per-user preferences will be isolated in a separate update."});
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
      const match=pathname.match(new RegExp("^/api/whatsapp/sessions/([a-zA-Z0-9_-]{8,80})(?:/(pairing-code|disconnect|delete))?$"));
      if(match && req.method==="GET" && !match[2]) {
        const session=await manager.getSession(match[1],ownerId);
        return session ? send(res,200,{session}) : send(res,404,{error:"Session not found"});
      }
      if(match && req.method==="POST" && match[2]==="pairing-code") {
        // Check ownership before reading pairing input or invoking Baileys.
        // Keep the manager's own owner check as defense in depth against races.
        const ownedSession=await manager.getSession(match[1],ownerId);
        if(!ownedSession) return send(res,404,{error:"Session not found"});
        const input=await body(req);
        return send(res,200,{session:await manager.requestPairingCode(match[1],ownerId,input.phoneNumber)});
      }
      if(match && req.method==="POST" && match[2]==="disconnect") {
        const disconnected=await manager.disconnectSession(match[1],ownerId);
        return send(res,disconnected?200:404,disconnected?{ok:true,preserved:true,message:"WhatsApp disconnected. Authentication data was preserved."}:{error:"Session not found"});
      }
      if(match && req.method==="POST" && match[2]==="delete") {
        const deleted=await manager.deleteSession(match[1],ownerId);
        return send(res,deleted?200:404,deleted?{ok:true,deleted:true,message:"WhatsApp session and its authentication data were deleted."}:{error:"Session not found"});
      }
      return send(res,404,{error:"Not found"});
    } catch(error) { return send(res,400,{error:error.message || "Request failed"}); }
  });
  server.listen(port,"0.0.0.0",()=>console.log("[NOVARA] WhatsApp session API listening on",port));
  return server;
}
module.exports={startWhatsAppSessionApi};
