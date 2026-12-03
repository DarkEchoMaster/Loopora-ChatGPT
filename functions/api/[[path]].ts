import { scrypt } from "scrypt-js";

interface Env { DB: D1Database; ADMIN_PASSCODE?: string; GEMINI_API_KEY?: string }
interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(columnName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
type Collection = "users"|"posts"|"comments"|"stories"|"conversations"|"notifications"|"bookmarkFolders"|"draftPosts"|"communities"|"adCampaigns"|"analyticsEvents";
type RecordData = { id: string; [key: string]: any };
const COLLECTIONS: Collection[] = ["users","posts","comments","stories","conversations","notifications","bookmarkFolders","draftPosts","communities","adCampaigns","analyticsEvents"];
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
const ADMIN_TTL = 12 * 60 * 60 * 1000;
const STORY_TTL = 24 * 60 * 60 * 1000;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("");
const fromHex = (value: string) => new Uint8Array((value.match(/.{1,2}/g) || []).map(x => parseInt(x,16)));
const sha256 = async (value: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
const randomHex = (bytes = 32) => { const a = new Uint8Array(bytes); crypto.getRandomValues(a); return hex(a); };
const equal = (a: string, b: string) => { let diff = a.length ^ b.length; const n = Math.max(a.length,b.length); for(let i=0;i<n;i++) diff |= (a.charCodeAt(i%Math.max(1,a.length))||0) ^ (b.charCodeAt(i%Math.max(1,b.length))||0); return diff === 0; };
async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await scrypt(new TextEncoder().encode(password), salt, 16384, 8, 1, 64);
  return `scrypt:${hex(salt)}:${hex(derived)}`;
}
async function verifyPassword(password: string, stored: string) {
  if (!stored) return false;
  if (stored.startsWith("scrypt:")) {
    const parts = stored.split(":");
    if (parts.length !== 3) return false;
    try {
      const actual = await scrypt(new TextEncoder().encode(password), fromHex(parts[1]), 16384, 8, 1, 64);
      return equal(hex(actual), parts[2]);
    } catch { return false; }
  }
  return equal(await sha256(password), stored);
}
const safeUser = (u: RecordData) => { const { passwordHash, ...safe } = u; return safe; };
const tokenFrom = (request: Request) => { const h=request.headers.get("Authorization")||""; return h.startsWith("Bearer ") ? h.slice(7).trim() : ""; };
const adminTokenFrom = (request: Request) => (request.headers.get("X-Admin-Token")||"").trim();
async function sessionUser(env: Env, request: Request) {
  const raw=tokenFrom(request); if(!raw) return null;
  const row=await env.DB.prepare("SELECT user_id FROM app_sessions WHERE token_hash=? AND expires_at_ms>?").bind(await sha256(raw),Date.now()).first<{user_id:string}>();
  if(!row) return null;
  const record=await getRecord(env.DB,"users",row.user_id);
  return record;
}
async function isAdmin(env: Env, request: Request) {
  const raw=adminTokenFrom(request); if(!raw) return false;
  return !!(await env.DB.prepare("SELECT token_hash FROM app_admin_sessions WHERE token_hash=? AND expires_at_ms>?").bind(await sha256(raw),Date.now()).first());
}
async function createSession(env: Env, userId: string) {
  const token=randomHex(); const now=Date.now();
  await env.DB.prepare("INSERT INTO app_sessions(token_hash,user_id,created_at_ms,expires_at_ms) VALUES(?,?,?,?)").bind(await sha256(token),userId,now,now+SESSION_TTL).run();
  return token;
}
async function createAdminSession(env: Env) {
  const token=randomHex(); const now=Date.now();
  await env.DB.prepare("INSERT INTO app_admin_sessions(token_hash,created_at_ms,expires_at_ms) VALUES(?,?,?)").bind(await sha256(token),now,now+ADMIN_TTL).run();
  return token;
}
async function getRecord(db: D1Database, collection: Collection, id: string): Promise<RecordData|null> {
  const row=await db.prepare("SELECT data FROM app_records WHERE collection=? AND id=?").bind(collection,id).first<{data:string}>();
  if(!row) return null; try{return JSON.parse(row.data)}catch{return null;}
}
async function allRecords(db: D1Database, collection: Collection): Promise<RecordData[]> {
  const rows=await db.prepare("SELECT data FROM app_records WHERE collection=? ORDER BY updated_at DESC").bind(collection).all<{data:string}>();
  return rows.results.map(r=>{try{return JSON.parse(r.data)}catch{return null}}).filter(Boolean) as RecordData[];
}
async function preferences(db: D1Database) {
  const rows=await db.prepare("SELECT key,value FROM app_preferences").all<{key:string;value:string}>();
  const out:Record<string,any>={};
  for(const r of rows.results) try{out[r.key]=JSON.parse(r.value)}catch{}
  return out;
}
async function setPref(db:D1Database,key:string,value:unknown) {
  await db.prepare("INSERT INTO app_preferences(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(key,JSON.stringify(value),Date.now()).run();
}
function ownerId(collection:Collection, r:RecordData):string|null {
  if(collection==="users") return r.id;
  if(collection==="posts"||collection==="comments") return typeof r.author?.id==="string"?r.author.id:null;
  if(collection==="stories") return typeof r.user?.id==="string"?r.user.id:null;
  if(collection==="communities") return typeof r.creatorId==="string"?r.creatorId:null;
  if(collection==="draftPosts") return typeof r.authorId==="string"?r.authorId:null;
  if(collection==="bookmarkFolders") return typeof r.userId==="string"?r.userId:null;
  if(collection==="adCampaigns") return typeof r.ownerId==="string"?r.ownerId:null;
  return null;
}
async function upsert(db:D1Database,collection:Collection,record:RecordData) {
  await db.prepare("INSERT INTO app_records(collection,id,data,owner_id,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(collection,id) DO UPDATE SET data=excluded.data,owner_id=excluded.owner_id,updated_at=excluded.updated_at")
    .bind(collection,record.id,JSON.stringify(record),ownerId(collection,record),Date.now()).run();
  await db.prepare("DELETE FROM app_deleted_ids WHERE collection=? AND id=?").bind(collection,record.id).run();
}
async function snapshot(db:D1Database) {
  const data:Record<string,any>={version:1};
  for(const c of COLLECTIONS) data[c]=await allRecords(db,c);
  const deleted=await db.prepare("SELECT collection,id FROM app_deleted_ids").all<{collection:string;id:string}>();
  data.deletedIds={}; for(const row of deleted.results) (data.deletedIds[row.collection] ||= []).push(row.id);
  const prefs=await preferences(db);
  data.preferences={theme:prefs.theme,adminTheme:prefs.adminTheme,savedContactsByUser:prefs.savedContactsByUser,hasAdminPin:!!prefs.adminPinHash || !!(globalThis as any).__adminConfigured};
  data.users=data.users.map(safeUser);
  return data;
}
async function findUser(db:D1Database,identifier:string) {
  const clean=identifier.trim().toLowerCase().replace(/^@/,"");
  const digits=identifier.replace(/\D/g,""); const norm=digits.length===11&&digits.startsWith("1")?digits.slice(1):digits;
  const users=await allRecords(db,"users");
  return users.find(u=>(String(u.email||"").toLowerCase()===clean || String(u.handle||"").toLowerCase()===clean) ||
    (norm.length>=7 && String(u.phoneNumber||"").replace(/\D/g,"").replace(/^1(?=\d{10}$)/,"")===norm)) || null;
}
async function pruneStories(db:D1Database) {
  const stories=await allRecords(db,"stories"); const now=Date.now();
  for(const story of stories) {
    const slides=Array.isArray(story.slides)?story.slides:[];
    const valid=slides.filter((s:any)=>{const created=Number(s.createdAtMs)||Number(String(s.id||"").split("_")[1])||0; const deadline=created?created+STORY_TTL:0; const explicit=Number(s.expiresAtMs)||0; return !(explicit||deadline) || Math.min(explicit||Infinity,deadline||Infinity)>now;});
    if(valid.length!==slides.length) { if(valid.length) await upsert(db,"stories",{...story,slides:valid}); else await db.prepare("DELETE FROM app_records WHERE collection='stories' AND id=?").bind(story.id).run(); }
  }
}
async function handle(request:Request,env:Env) {
  const url=new URL(request.url); const path=url.pathname; const method=request.method;
  if(path==="/api/moderate-image" && method==="POST") {
    const b=await request.json() as any;
    const imageDataUrl=typeof b?.imageDataUrl==="string"?b.imageDataUrl.trim():"";
    if(!imageDataUrl) return json({allowed:false,error:"Image payload is required."},400);
    const match=/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/i.exec(imageDataUrl);\n    if(!match||!["image/png","image/jpeg","image/jpg","image/webp","image/gif"].includes(match[1].toLowerCase())) return json({allowed:false,error:"Unsupported image format. Please upload a PNG, JPEG, WebP, or GIF image."},400);
    if(!match) return json({allowed:false,error:"Unsupported image format. Please upload a PNG, JPEG, WebP, or GIF image."},400);
    const mimeType=match[1].toLowerCase()==="image/jpg"?"image/jpeg":match[1].toLowerCase();
    const base64Data=match[2]; const estimatedBytes=Math.floor(base64Data.length*3/4);
    if(estimatedBytes<=0||estimatedBytes>12*1024*1024) return json({allowed:false,error:"Image exceeds the 12MB upload limit."},400);
    if(!env.GEMINI_API_KEY) return json({allowed:false,error:"Image safety moderation requires GEMINI_API_KEY in Pages Functions secrets."},503);
    const surface=typeof b.context==="string"&&b.context.trim()?b.context.trim():"user upload";
    const systemInstruction="You are a strict yet fair image safety moderator for a general social media app. Set allowed=false if the image depicts explicit nudity or sexual content, sexually suggestive adult content, graphic violence, gore, blood/injuries, self-harm or suicide encouragement, hate symbols, slurs, harassment/abuse, CSAM, illegal drugs paraphernalia/manufacture, or dangerous weapon threats. Set allowed=true for normal everyday photos, portraits, fashion, food, art, architecture, nature, pets, memes, screenshots, and brand graphics. Respond only with the JSON schema.";
    const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        contents:[{parts:[{inline_data:{mime_type:mimeType,data:base64Data}},{text:`Evaluate whether this uploaded image (${surface}) is appropriate for a general public social media platform.`}]}],
        system_instruction:{parts:[{text:systemInstruction}]},
        generationConfig:{responseMimeType:"application/json",responseSchema:{type:"OBJECT",properties:{allowed:{type:"BOOLEAN"},category:{type:"STRING"},reason:{type:"STRING"}},required:["allowed","category","reason"]},thinkingConfig:{thinkingLevel:"LOW"}}
      })
    });
    if(!response.ok) return json({allowed:false,error:"Image moderation could not complete right now. Please try again."},502);
    const result=await response.json() as any;
    const candidate=result.candidates?.[0]; const finish=candidate?.finishReason;
    if(result.promptFeedback?.blockReason||finish==="SAFETY"||finish==="PROHIBITED_CONTENT") return json({allowed:false,category:"safety_blocked",reason:"This image violates community safety guidelines and cannot be uploaded."});
    const raw= candidate?.content?.parts?.map((p:any)=>p.text||"").join("").trim()||"";
    if(!raw) return json({allowed:false,error:"Image moderation returned an empty response. Please try again."},502);
    let parsed:any; try{parsed=JSON.parse(raw)}catch{return json({allowed:false,error:"Image moderation returned an invalid response. Please try again."},502)}
    const allowed=parsed.allowed===true;
    return json({allowed,category:parsed.category||(allowed?"safe":"other_inappropriate"),reason:parsed.reason||(allowed?"Image passed safety check.":"This image was flagged as inappropriate and cannot be uploaded.")});
  }
  if(path==="/api/health") {
    const row=await env.DB.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").first<{count:number}>();
    return json({ok:true,database:"connected",tables:row?.count||0});
  }
  if(path==="/api/auth/signup" && method==="POST") {
    const b=await request.json() as any; const name=typeof b.name==="string"?b.name.trim():""; const handle=String(b.handle||"").trim().replace(/^@/,"").toLowerCase(); const email=String(b.email||"").trim().toLowerCase(); const password=String(b.password||"");
    if(!name) return json({error:"Please enter your full name."},400);
    if(handle.length<2) return json({error:"Please enter a valid username handle."},400);
    if(!email.includes("@")) return json({error:"Please enter a valid email address."},400);
    if(password.length<6) return json({error:"Password must be at least 6 characters."},400);
    if(await findUser(env.DB,handle)) return json({error:"Username handle is already taken. Please pick another."},409);
    if(await findUser(env.DB,email)) return json({error:"An account with this email already exists. Please sign in instead."},409);
    const user:RecordData={id:`user_${Date.now()}_${randomHex(4)}`,name,handle,email,passwordHash:await hashPassword(password),avatar:typeof b.avatar==="string"?b.avatar:"",bio:typeof b.bio==="string"?b.bio.trim():"",location:typeof b.location==="string"?b.location.trim():undefined,phoneNumber:typeof b.phoneNumber==="string"?b.phoneNumber.trim():undefined,joinedDate:"Joined recently",followersCount:0,followingCount:0,followingIds:[],isVerified:false};
    await upsert(env.DB,"users",user); const token=await createSession(env,user.id); return json({user:safeUser(user),token},201);
  }
  if(path==="/api/auth/signin" && method==="POST") {
    const b=await request.json() as any; const identifier=String(b.identifier||"").trim(); const password=String(b.password||"");
    if(!identifier) return json({error:"Please enter your email or username."},400);
    const user=await findUser(env.DB,identifier); if(!user) return json({error:"No account found with this username or email."},401);
    if(!await verifyPassword(password,String(user.passwordHash||""))) return json({error:"Incorrect password."},401);
    if(!String(user.passwordHash||"").startsWith("scrypt:")) { user.passwordHash=await hashPassword(password); await upsert(env.DB,"users",user); }
    return json({user:safeUser(user),token:await createSession(env,user.id)});
  }
  if(path==="/api/auth/reset-password" && method==="POST") {
    const current=await sessionUser(env,request); if(!current) return json({error:"Sign in is required to change your password."},401);
    const b=await request.json() as any; const password=String(b.newPassword||"");
    if(password.length<6) return json({error:"New password must be at least 6 characters."},400);
    current.passwordHash=await hashPassword(password); await upsert(env.DB,"users",current);
    return json({user:safeUser(current),token:await createSession(env,current.id)});
  }
  if(path==="/api/auth/session" && method==="GET") { const user=await sessionUser(env,request); return user?json({user:safeUser(user)}):json({user:null},401); }
  if(path==="/api/auth/signout" && method==="POST") { const token=tokenFrom(request); if(token) await env.DB.prepare("DELETE FROM app_sessions WHERE token_hash=?").bind(await sha256(token)).run(); return json({ok:true}); }
  if(path==="/api/db/snapshot" && method==="GET") { await pruneStories(env.DB); return json(await snapshot(env.DB)); }
  if(path==="/api/db/migrate" && method==="POST") {
    const b=await request.json() as any; if(!b||typeof b!=="object") return json({error:"Invalid migration payload."},400);
    for(const c of COLLECTIONS) if(Array.isArray(b[c])) for(const raw of b[c]) {
      if(!raw||typeof raw!=="object"||typeof raw.id!=="string"||!raw.id.trim()) continue;
      const deleted=await env.DB.prepare("SELECT id FROM app_deleted_ids WHERE collection=? AND id=?").bind(c,raw.id).first();
      if(deleted || await getRecord(env.DB,c,raw.id)) continue;
      const record={...raw}; if(c==="users" && record.passwordHash && !String(record.passwordHash).startsWith("scrypt:")) record.passwordHash=await hashPassword(String(record.passwordHash));
      await upsert(env.DB,c,record);
    }
    if(b.preferences&&typeof b.preferences==="object") for(const k of ["theme","adminTheme","adminPinHash","savedContactsByUser"]) if(b.preferences[k]!==undefined) {
      const existing=await preferences(env.DB); if(existing[k]===undefined) await setPref(env.DB,k,b.preferences[k]);
    }
    await pruneStories(env.DB); return json(await snapshot(env.DB));
  }
  if(path==="/api/db/claim-admin-pin" && method==="POST") {
    const b=await request.json() as any; const pin=String(b.pin||"").trim(); if(pin.length<4) return json({error:"Passcode must be at least 4 characters."},400);
    const prefs=await preferences(env.DB); if(prefs.adminPinHash||env.ADMIN_PASSCODE) return json({error:"Admin passcode is already configured."},409);
    await setPref(env.DB,"adminPinHash",await hashPassword(pin)); return json({ok:true,adminToken:await createAdminSession(env)});
  }
  if(path==="/api/db/verify-admin-pin" && method==="POST") {
    const b=await request.json() as any; const pin=typeof b.pin==="string"?b.pin.trim():""; const prefs=await preferences(env.DB);
    let valid=false;
    if(env.ADMIN_PASSCODE) valid=equal(pin,env.ADMIN_PASSCODE);
    else if(prefs.adminPinHash) valid=await verifyPassword(pin,String(prefs.adminPinHash));
    if(!valid) return json({valid:false});
    return json({valid:true,adminToken:await createAdminSession(env)});
  }
  if(path==="/api/db/preferences" && method==="PUT") {
    const b=await request.json() as any; if(!b||typeof b!=="object") return json({error:"Invalid preferences payload."},400);
    const user=await sessionUser(env,request); const admin=await isAdmin(env,request); const prefs=await preferences(env.DB);
    if(b.theme==="dark"||b.theme==="light") await setPref(env.DB,"theme",b.theme);
    if(b.adminTheme==="dark"||b.adminTheme==="light") { if(!admin&&(prefs.adminPinHash||env.ADMIN_PASSCODE)) return json({error:"Admin authorization required."},401); await setPref(env.DB,"adminTheme",b.adminTheme); }
    if(typeof b.adminPin==="string") { if(!admin) return json({error:"Admin authorization required to change passcode."},401); await setPref(env.DB,"adminPinHash",b.adminPin.trim()?await hashPassword(b.adminPin.trim()):""); }
    if(b.savedContactsByUser&&typeof b.savedContactsByUser==="object") {
      if(!user&&!admin) return json({error:"Sign in required to save contacts."},401);
      const current={...(prefs.savedContactsByUser||{})};
      for(const [uid,list] of Object.entries(b.savedContactsByUser)) if((admin||user?.id===uid)&&Array.isArray(list)) current[uid]=(list as unknown[]).filter(x=>typeof x==="string");
      await setPref(env.DB,"savedContactsByUser",current);
    }
    const next=await preferences(env.DB);
    return json({ok:true,preferences:{theme:next.theme,adminTheme:next.adminTheme,savedContactsByUser:next.savedContactsByUser,hasAdminPin:!!next.adminPinHash||!!env.ADMIN_PASSCODE}});
  }
  const match=path.match(/^\/api\/db\/([^/]+)(?:\/([^/]+))?$/);
  if(match && method==="PUT" && match[1]!=="preferences") {
    const collection=decodeURIComponent(match[1]) as Collection; if(!COLLECTIONS.includes(collection)) return json({error:"Invalid database collection."},400);
    const user=await sessionUser(env,request); const admin=await isAdmin(env,request);
    if(collection!=="analyticsEvents"&&!user&&!admin) return json({error:"Please sign in to save changes."},401);
    const b=await request.json() as any; const records=Array.isArray(b?.records)?b.records:[(b?.record??b)];
    for(const incoming of records) {
      if(!incoming||typeof incoming!=="object"||typeof incoming.id!=="string"||!incoming.id.trim()) continue;
      let record=incoming;
      if(collection==="users") {
        const existing=await getRecord(env.DB,"users",incoming.id);
        const {passwordHash:_ignored,...safeIncoming}=incoming;
        if(!admin&&user&&existing&&existing.id!==user.id) record={...existing,...(typeof safeIncoming.followersCount==="number"?{followersCount:safeIncoming.followersCount}:{})};
        else record=existing?{...existing,...safeIncoming,passwordHash:existing.passwordHash}:safeIncoming;
      }
      await upsert(env.DB,collection,record);
    }
    if(collection==="stories") await pruneStories(env.DB);
    return json({ok:true,...(records.length===1?{id:records[0]?.id}:{})});
  }
  if(match && method==="DELETE" && match[2]) {
    const collection=decodeURIComponent(match[1]) as Collection; const id=decodeURIComponent(match[2]);
    if(!COLLECTIONS.includes(collection)) return json({error:"Invalid database collection."},400);
    if(!id.trim()) return json({error:"Record id is required."},400);
    const user=await sessionUser(env,request); const admin=await isAdmin(env,request);
    if(!user&&!admin) return json({error:"Please sign in to delete records."},401);
    const existing=await getRecord(env.DB,collection,id);
    if(existing&&!admin&&user) { const owner=ownerId(collection,existing); if(owner&&owner!==user.id) return json({error:"You do not have permission to delete this record."},403); }
    await env.DB.batch([
      env.DB.prepare("INSERT INTO app_deleted_ids(collection,id,deleted_at) VALUES(?,?,?) ON CONFLICT(collection,id) DO UPDATE SET deleted_at=excluded.deleted_at").bind(collection,id,Date.now()),
      env.DB.prepare("DELETE FROM app_records WHERE collection=? AND id=?").bind(collection,id)
    ]);
    if(collection==="posts") await env.DB.prepare("DELETE FROM app_records WHERE collection='comments' AND json_extract(data,'$.postId')=?").bind(id).run();
    return json({ok:true});
  }
  return json({error:"Not found."},404);
}
export const onRequest = ({request,env}: {request:Request;env:Env}) => handle(request,env).catch((error:any)=>json({error:"Internal server error."},500));
