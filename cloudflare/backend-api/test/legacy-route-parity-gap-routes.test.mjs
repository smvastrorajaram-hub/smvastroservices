import test from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import {
  createFirebaseAuthAdminClient,
  createFcmSender,
  registerLegacyRouteParityGapRoutes
} from '../src/legacy-route-parity-gap-routes.mjs';

function harness() {
  const handlers = new Map();
  return {
    handlers,
    get(path, ...fns) { handlers.set('GET ' + path, fns[fns.length - 1]); },
    post(path, ...fns) { handlers.set('POST ' + path, fns[fns.length - 1]); }
  };
}
function response() {
  return {
    statusCode: 200, headers: {}, body: null,
    status(code) { this.statusCode = code; return this; },
    set(name, value) {
      if (typeof name === 'object') Object.assign(this.headers, name);
      else this.headers[name] = value;
      return this;
    },
    json(body) { this.body = body; return this; }
  };
}
function request({body={},token='astro',params={},query={},contentType='application/json'}={}) {
  return {
    body, params, query,
    get(name) {
      const key = String(name).toLowerCase();
      if (key === 'authorization') return 'Bearer ' + token;
      if (key === 'content-type') return contentType;
      return '';
    }
  };
}
function fixture({docs={},queries={}}={}) {
  const calls={reads:[],queries:[],writes:[],sets:[],deletes:[]};
  const get = async path => {
    calls.reads.push(path);
    return docs[path] || {exists:false,data:null};
  };
  const firestore = {
    calls,
    async getDocument(path) { return get(path); },
    async runQuery(options={}) {
      calls.queries.push(options);
      return queries[options.collectionPath] || [];
    },
    async setDocument(path,data,options) {
      calls.sets.push({path,data,options});
    },
    async deleteDocument(path) { calls.deletes.push(path); },
    async runTransaction(callback) {
      const tx = {
        async getDocument(path) { return get(path); },
        set(path,data,options={}) { calls.writes.push({type:'set',path,data,options}); },
        create(path,data) { calls.writes.push({type:'create',path,data}); },
        update(path,data) { calls.writes.push({type:'update',path,data}); },
        delete(path) { calls.writes.push({type:'delete',path}); }
      };
      return callback(tx);
    }
  };
  return firestore;
}
const identities = {
  async authenticateAuthorization(header) {
    if (header === 'Bearer admin') return {uid:'admin-1',email:'admin@example.com',role:'admin',isAdmin:true};
    if (header === 'Bearer astro') return {uid:'astro-1',email:'astro@example.com',role:'astrologer',isAdmin:false};
    if (header === 'Bearer customer') return {uid:'customer-1',email:'customer@example.com',role:'customer',isAdmin:false};
    throw Object.assign(new Error('Invalid token'),{httpStatus:401,code:'AUTH_REQUIRED'});
  }
};
function identityDb() {
  const batches=[];
  return {
    batches,
    prepare(sql) { return { bind(...values) { return { sql, values }; } }; },
    async batch(statements) { batches.push(statements); return statements.map(() => ({ success:true })); }
  };
}
function register(options={}) {
  const app=harness();
  const firestore=options.firestore || fixture();
  const config={
    app,firestore,identityService:options.identityService||identities,
    authAdmin:options.authAdmin||{async lookupByUid(uid){return{uid,email:uid+'@example.com',emailVerified:true,disabled:false};}},
    env:{SMV_WALLET_DOMAIN_CUTOVER_COMPLETE:'true',ADMIN_UID:'admin-1',...options.env},
    ...options
  };
  const registered=registerLegacyRouteParityGapRoutes(config);
  return {app,firestore,registered};
}

test('registers every one of the 18 in-scope active legacy routes literally',()=>{
  const {app,registered}=register();
  assert.equal(registered.paths.length,18);
  for(const item of registered.paths) {
    const [method,...rest]=item.split(' ');
    const route=rest.join(' ');
    assert.ok(app.handlers.has(method+' '+route),item);
  }
});

test('Customer ID login lookup resolves only a Customer public ID and never returns Firebase UID',async()=>{
  const firestore=fixture({queries:{smv_users:[{id:'uid-123',data:{uid:'uid-123',role:'customer',publicId:'smvcr-48372'}}]}});
  const authAdmin={async lookupByUid(uid){assert.equal(uid,'uid-123');return{localId:uid,email:'customer@example.com',emailVerified:true,disabled:false};}};
  const {app}=register({firestore,authAdmin});
  const res=response();
  await app.handlers.get('POST /lookup-customer-login')(request({body:{customerId:'smvcr-48372'}}),res);
  assert.equal(res.statusCode,200);
  assert.deepEqual(res.body,{ok:true,email:'customer@example.com',customerId:'smvcr-48372'});
  assert.equal(JSON.stringify(res.body).includes('uid-123'),false);
});

test('ID login lookup rejects invalid IDs and role mismatches before Auth Admin calls',async()=>{
  let calls=0;
  const firestore=fixture({queries:{smv_users:[{id:'u1',data:{uid:'u1',role:'customer',publicId:'smvar-12345'}}]}});
  const {app}=register({firestore,authAdmin:{async lookupByUid(){calls++;return{email:'x@example.com'};}}});
  const invalid=response();
  await app.handlers.get('POST /lookup-id-login')(request({body:{publicId:'not-an-id'}}),invalid);
  assert.equal(invalid.statusCode,400);
  const mismatch=response();
  await app.handlers.get('POST /lookup-id-login')(request({body:{publicId:'smvar-12345'}}),mismatch);
  assert.equal(mismatch.statusCode,403);
  assert.equal(calls,0);
});

test('Customer registration claims a normalized unique phone and creates public ID and initial Wallet in one transaction',async()=>{
  const firestore=fixture();
  const db=identityDb();
  const {app}=register({firestore,db,projectId:'smv-astro',env:{SMV_WALLET_DOMAIN_CUTOVER_COMPLETE:'false'}});
  const res=response();
  await app.handlers.get('POST /register-customer-profile')?.(request({token:'customer',body:{name:'Customer One',phone:'+91 98765 43210'}}),res);
  assert.equal(res.statusCode,200,JSON.stringify(res.body));
  assert.match(res.body.publicId,/^smvcr-\d{5}$/);
  assert.equal(res.body.phone,'+919876543210');
  assert.ok(firestore.calls.writes.some(w=>w.path.startsWith('smv_phone_registry/')));
  assert.ok(firestore.calls.writes.some(w=>w.path==='smv_users/customer-1'&&w.data.role==='customer'));
  assert.ok(firestore.calls.writes.some(w=>w.path==='smv_wallets/customer-1'&&w.data.ownerRole==='customer'));
  assert.equal(db.batches.length,1);
  assert.ok(db.batches[0].some(statement=>statement.sql.includes('smv_domain_identity_users')));
  assert.ok(db.batches[0].some(statement=>statement.sql.includes('smv_domain_identity_public_ids')));
  assert.ok(db.batches[0].some(statement=>statement.sql.includes('smv_domain_identity_phones')));
  const firstWrite=firestore.calls.writes.findIndex(w=>w.type!=='read');
  assert.ok(firstWrite>=0);
});

test('Customer registration cannot overwrite an existing Astrologer role or claim another account phone',async()=>{
  const roleStore=fixture({docs:{'smv_users/customer-1':{exists:true,data:{role:'astrologer'}}}});
  const roleResult=register({firestore:roleStore});
  const roleRes=response();
  await roleResult.app.handlers.get('POST /register-customer-profile')(request({token:'customer',body:{name:'X',phone:'9876543210'}}),roleRes);
  assert.equal(roleRes.statusCode,409);
  assert.equal(roleStore.calls.writes.length,0);

  const phoneStore=fixture({queries:{smv_users:[{id:'other-user',data:{phone:'+919876543210'}}]}});
  const phoneResult=register({firestore:phoneStore});
  const phoneRes=response();
  await phoneResult.app.handlers.get('POST /register-customer-profile')(request({body:{name:'X',phone:'9876543210'}}),phoneRes);
  assert.equal(phoneRes.statusCode,409);
  assert.equal(phoneRes.body.code,'PHONE_ALREADY_REGISTERED');
});

test('Astrologer registration validates required fields and saves approval-pending profile and payout securely',async()=>{
  const firestore=fixture();
  const db=identityDb();
  const {app}=register({firestore,db,projectId:'smv-astro'});
  const invalid=response();
  await app.handlers.get('POST /register-astrologer-profile')(request({body:{name:'Astrologer'}}),invalid);
  assert.equal(invalid.statusCode,400);
  const res=response();
  await app.handlers.get('POST /register-astrologer-profile')(request({body:{
    name:'Astrologer One',mobile:'9876543210',specialization:'Vedic Astrology',
    experience:8,bio:'Profile bio',languages:['Tamil','English'],
    bankName:'Test Bank',accountName:'Astrologer One',accountNumber:'12345678',
    ifsc:'ABCD0123456',upi:'',photoData:'data:image/png;base64,AAAA'
  }}),res);
  assert.equal(res.statusCode,200,JSON.stringify(res.body));
  assert.match(res.body.publicId,/^smvar-\d{5}$/);
  assert.ok(firestore.calls.writes.some(w=>w.path==='smv_astrologers/astro-1'&&w.data.status==='pending'));
  assert.ok(firestore.calls.writes.some(w=>w.path==='smv_payouts/astro-1'&&w.data.status==='pending_admin_review'));
  assert.ok(firestore.calls.writes.some(w=>w.path.startsWith('smv_notifications/')));
  assert.equal(db.batches.length,1);
  assert.ok(db.batches[0].some(statement=>statement.sql.includes('smv_domain_identity_users')));
  assert.ok(db.batches[0].some(statement=>statement.sql.includes('smv_domain_identity_astrologers')));
  assert.ok(db.batches[0].some(statement=>statement.sql.includes('smv_domain_identity_public_ids')));
  assert.ok(db.batches[0].some(statement=>statement.sql.includes('smv_domain_identity_phones')));
});

test('Public astrologer listing excludes unverified and disabled Firebase accounts',async()=>{
  const firestore=fixture({queries:{smv_astrologers:[
    {id:'approved-1',data:{status:'approved',name:'Verified Astro',languages:['Tamil'],liveCallEnabled:true,availabilityStatus:'online'}},
    {id:'approved-2',data:{status:'approved',name:'Unverified Astro'}}
  ]}});
  const authAdmin={async lookupByUid(uid){return uid==='approved-1'
    ?{uid,email:'a@example.com',emailVerified:true,disabled:false}
    :{uid,email:'b@example.com',emailVerified:false,disabled:false};}};
  const {app}=register({firestore,authAdmin});
  const res=response();
  await app.handlers.get('GET /public/astrologers')(request(),res);
  assert.equal(res.statusCode,200);
  assert.equal(res.body.astrologers.length,1);
  assert.equal(res.body.astrologers[0].id,'approved-1');
  assert.equal(res.body.astrologers[0].availabilityStatus,'online');
});

test('Public Astrologer directory provides approved-review average and count for list cards',async()=>{
  const firestore=fixture({queries:{
    smv_astrologers:[{id:'approved-1',data:{status:'approved',name:'Verified Astro'}}],
    smv_reviews:[
      {id:'r1',data:{astrologerId:'approved-1',approved:true,rating:5,review:'Excellent'}},
      {id:'r2',data:{astrologerId:'approved-1',status:'approved',rating:3,review:'Helpful'}},
      {id:'r3',data:{astrologerId:'approved-1',status:'pending',rating:1,review:'Pending'}},
      {id:'r4',data:{astrologerId:'another-astro',approved:true,rating:5,review:'Other profile'}}
    ]
  }});
  const {app}=register({firestore});
  const res=response();
  await app.handlers.get('GET /public/astrologers')(request(),res);
  assert.equal(res.statusCode,200,JSON.stringify(res.body));
  assert.equal(res.body.astrologers.length,1);
  assert.equal(res.body.astrologers[0].rating,4);
  assert.equal(res.body.astrologers[0].averageRating,4);
  assert.equal(res.body.astrologers[0].reviewCount,2);
  assert.equal(res.body.astrologers[0].ratingCount,2);
  assert.equal('review' in res.body.astrologers[0],false);
  const query=firestore.calls.queries.find(item=>item.collectionPath==='smv_reviews');
  assert.equal(query.limit,1000);
});

test('Public Astrologer directory uses positive legacy average/count when primary values are zero',async()=>{
  const firestore=fixture({queries:{
    smv_astrologers:[{id:'approved-legacy',data:{
      status:'approved',name:'Legacy Astro',rating:0,averageRating:5,reviewCount:0,ratingCount:15
    }}],
    smv_reviews:[]
  }});
  const {app}=register({firestore});
  const res=response();
  await app.handlers.get('GET /public/astrologers')(request(),res);
  assert.equal(res.statusCode,200,JSON.stringify(res.body));
  assert.equal(res.body.astrologers[0].rating,5);
  assert.equal(res.body.astrologers[0].averageRating,5);
  assert.equal(res.body.astrologers[0].reviewCount,15);
  assert.equal(res.body.astrologers[0].ratingCount,15);
});

test('Public Astrologer directory aggregates legacy approved reviews absent from the newest createdAt scan',async()=>{
  const legacyReviews=Array.from({length:15},(_,index)=>({
    id:'legacy-review-'+index,
    data:{astrologerId:'approved-legacy',approved:true,rating:5,review:'Helpful'}
  }));
  const firestore=fixture({queries:{
    smv_astrologers:[{id:'approved-legacy',data:{status:'approved',name:'Legacy Astro'}}]
  }});
  const baseRunQuery=firestore.runQuery.bind(firestore);
  firestore.runQuery=async options=>{
    if(options.collectionPath==='smv_reviews'){
      firestore.calls.queries.push(options);
      return options.orderBy ? [] : legacyReviews;
    }
    return baseRunQuery(options);
  };
  const {app}=register({firestore});
  const res=response();
  await app.handlers.get('GET /public/astrologers')(request(),res);
  assert.equal(res.statusCode,200,JSON.stringify(res.body));
  assert.equal(res.body.astrologers[0].rating,5);
  assert.equal(res.body.astrologers[0].averageRating,5);
  assert.equal(res.body.astrologers[0].reviewCount,15);
  assert.equal(res.body.astrologers[0].ratingCount,15);
  const targeted=firestore.calls.queries.find(query=>query.collectionPath==='smv_reviews'&&query.filters?.some(filter=>filter.field==='astrologerId'));
  assert.equal(targeted.limit,1000);
});

test('Public Astrologer directory includes total previously started sessions without changing Busy state',async()=>{
  const firestore=fixture({queries:{
    smv_astrologers:[{id:'approved-1',data:{
      status:'approved',name:'Verified Astro',liveCallEnabled:true,activeSessionCount:0,startedSessionCount:0
    }}]
  }});
  const liveService={
    async listStartedSessionCountsForAstrologers({astrologerUids}) {
      assert.deepEqual(astrologerUids,['approved-1']);
      return {'approved-1':17};
    }
  };
  const {app}=register({firestore,liveService});
  const res=response();
  await app.handlers.get('GET /public/astrologers')(request(),res);
  assert.equal(res.statusCode,200,JSON.stringify(res.body));
  assert.equal(res.body.astrologers[0].totalSessionCount,17);
  assert.equal(res.body.astrologers[0].startedSessionCount,0);
  assert.equal(res.body.astrologers[0].availabilityStatus,'online');
});

test('Astrologer payout method is owner-scoped, approved-only and pending Admin review',async()=>{
  const firestore=fixture({docs:{
    'smv_users/astro-1':{exists:true,data:{role:'astrologer'}},
    'smv_astrologers/astro-1':{exists:true,data:{status:'approved',name:'Astro One'}}
  }});
  const {app}=register({firestore});
  const denied=response();
  await app.handlers.get('POST /astrologer/change-payout')(request({token:'customer',body:{
    bankName:'Bank',accountName:'A',accountNumber:'123456',ifsc:'ABCD1234'
  }}),denied);
  assert.equal(denied.statusCode,403);
  const res=response();
  await app.handlers.get('POST /astrologer/change-payout')(request({body:{
    bankName:'Bank',accountName:'Astro One',accountNumber:'12345678',ifsc:'ABCD0123456'
  }}),res);
  assert.equal(res.statusCode,200);
  assert.equal(res.body.status,'pending_admin_review');
  assert.ok(firestore.calls.writes.some(w=>w.path==='smv_payouts/astro-1'&&w.data.status==='pending_admin_review'));
});

test('Admin payout review allows exactly one transition and writes notification/audit transactionally',async()=>{
  const firestore=fixture({docs:{'smv_payouts/astro-target':{exists:true,data:{uid:'astro-target',status:'pending_admin_review'}}}});
  const {app}=register({firestore});
  const rejected=response();
  await app.handlers.get('POST /admin/payout-change-status')(request({token:'customer',body:{astrologerId:'astro-target',status:'approved'}}),rejected);
  assert.equal(rejected.statusCode,403);
  const res=response();
  await app.handlers.get('POST /admin/payout-change-status')(request({token:'admin',body:{astrologerId:'astro-target',status:'rejected',reason:'Please re-check details.'}}),res);
  assert.equal(res.statusCode,200);
  assert.ok(firestore.calls.writes.some(w=>w.path==='smv_payouts/astro-target'&&w.data.status==='rejected'));
  assert.ok(firestore.calls.writes.some(w=>w.path.startsWith('smv_notifications/')));
  assert.ok(firestore.calls.writes.some(w=>w.path.startsWith('smv_admin_audit/')));
});

test('Admin payout review rejects missing requests, invalid statuses and empty rejection reasons',async()=>{
  const {app}=register();
  for(const body of [{astrologerId:'missing',status:'approved'},{astrologerId:'missing',status:'other'},{astrologerId:'missing',status:'rejected',reason:''}]){
    const res=response();
    await app.handlers.get('POST /admin/payout-change-status')(request({token:'admin',body}),res);
    assert.ok([400,404].includes(res.statusCode));
  }
});

test('Android APK upload fails closed until the dedicated Cloudflare release service is bound',async()=>{
  const {app}=register();
  const missing=response();
  await app.handlers.get('POST /admin/android-app/upload')(request({
    token:'admin',body:new Uint8Array(1024),contentType:'application/vnd.android.package-archive'
  }),missing);
  assert.equal(missing.statusCode,503);
  assert.equal(missing.body.code,'APK_RELEASE_SERVICE_NOT_READY');
  const wrong=response();
  await app.handlers.get('POST /admin/android-app/upload')(request({
    token:'admin',body:new Uint8Array(1024),contentType:'application/octet-stream'
  }),wrong);
  assert.equal(wrong.statusCode,415);
});

test('Admin content save accepts only allowlisted English content fields in one transaction',async()=>{
  const firestore=fixture();
  const {app}=register({firestore});
  const denied=response();
  await app.handlers.get('POST /admin/content/save')(request({token:'customer',body:{id:'blog-1',data:{title:'Title'}}}),denied);
  assert.equal(denied.statusCode,403);
  const res=response();
  await app.handlers.get('POST /admin/content/save')(request({token:'admin',body:{id:'blog-1',data:{
    kind:'blog',title:'English article',language:'en',published:false,adminOnlyInjected:'do-not-save'
  }}}),res);
  assert.equal(res.statusCode,200);
  const saved=firestore.calls.writes.find(w=>w.path==='smv_content/blog-1');
  assert.ok(saved);
  assert.equal(saved.data.title,'English article');
  assert.equal('adminOnlyInjected' in saved.data,false);
  const invalid=response();
  await app.handlers.get('POST /admin/content/save')(request({token:'admin',body:{id:'blog-2',data:{language:'ta'}}}),invalid);
  assert.equal(invalid.statusCode,400);
});

test('Admin content toggle requires an existing document and a boolean publish state',async()=>{
  const firestore=fixture({docs:{'smv_content/blog-1':{exists:true,data:{title:'A',published:false}}}});
  const {app}=register({firestore});
  const missing=response();
  await app.handlers.get('POST /admin/content/toggle')(request({token:'admin',body:{id:'missing',published:true}}),missing);
  assert.equal(missing.statusCode,404);
  const invalid=response();
  await app.handlers.get('POST /admin/content/toggle')(request({token:'admin',body:{id:'blog-1',published:'true'}}),invalid);
  assert.equal(invalid.statusCode,400);
  const res=response();
  await app.handlers.get('POST /admin/content/toggle')(request({token:'admin',body:{id:'blog-1',published:true}}),res);
  assert.equal(res.statusCode,200);
  assert.ok(firestore.calls.writes.some(w=>w.path==='smv_content/blog-1'&&w.data.published===true));
});

test('Admin content delete is Admin-only and targets a single validated document',async()=>{
  const firestore=fixture();
  const {app}=register({firestore});
  const denied=response();
  await app.handlers.get('POST /admin/content/delete')(request({token:'customer',body:{id:'blog-1'}}),denied);
  assert.equal(denied.statusCode,403);
  const invalid=response();
  await app.handlers.get('POST /admin/content/delete')(request({token:'admin',body:{id:'../other'}}),invalid);
  assert.equal(invalid.statusCode,400);
  const res=response();
  await app.handlers.get('POST /admin/content/delete')(request({token:'admin',body:{id:'blog-1'}}),res);
  assert.equal(res.statusCode,200);
  assert.deepEqual(firestore.calls.deletes,['smv_content/blog-1']);
});

test('Content archive and mirror flags fail closed unless their Firestore adapter is configured',async()=>{
  const {app}=register({env:{SMV_CONTENT_BACKFILL_COMPLETE:'true'}});
  const res=response();
  await app.handlers.get('POST /admin/content/delete')(request({token:'admin',body:{id:'blog-1'}}),res);
  assert.equal(res.statusCode,503);
  assert.equal(res.body.code,'CONTENT_ARCHIVE_NOT_READY');
});

test('Admin dashboard touch increments one realtime signal and adds an audit row',async()=>{
  const firestore=fixture();
  const {app}=register({firestore});
  const denied=response();
  await app.handlers.get('POST /admin/dashboard-touch')(request({token:'astro'}),denied);
  assert.equal(denied.statusCode,403);
  const res=response();
  await app.handlers.get('POST /admin/dashboard-touch')(request({token:'admin'}),res);
  assert.equal(res.statusCode,200);
  assert.ok(firestore.calls.writes.some(w=>w.path==='smv_settings/dashboardChange'));
  assert.ok(firestore.calls.writes.some(w=>w.path.startsWith('smv_admin_audit/')));
});

test('Admin Wallet ledger route is read-only, bounded and fail-closed unless both schema attestations pass',async()=>{
  const calls=[];
  const db={prepare(sql){return{bind(...values){return{
    async all(){calls.push({sql,values});return{results:[]};},
    async first(){calls.push({sql,values});return null;}
  };}};}};
  const walletAdapter={async getWallet(uid){return{ownerRole:'customer',availableBalancePaise:1200,reservedBalancePaise:0,updatedAt:1};}};
  const {app}=register({db,walletAdapter,isWalletReady:async()=>true,isWalletBackfillReady:async()=>true});
  const denied=response();
  await app.handlers.get('GET /admin/wallet/transactions')(request({token:'customer'}),denied);
  assert.equal(denied.statusCode,403);
  const res=response();
  await app.handlers.get('GET /admin/wallet/transactions')(request({token:'admin',query:{limit:'999',ownerUid:'customer-1'}}),res);
  assert.equal(res.statusCode,200);
  assert.equal(res.body.limit,100);
  assert.equal(res.body.sampled,true);
  assert.equal(calls.length,2);
  assert.ok(calls.every(call=>/^SELECT/i.test(call.sql)));
  const closed=register({db,walletAdapter,isWalletReady:async()=>false,isWalletBackfillReady:async()=>true});
  const closedRes=response();
  await closed.app.handlers.get('GET /admin/wallet/transactions')(request({token:'admin'}),closedRes);
  assert.equal(closedRes.statusCode,503);
});

test('Astrologer Push status reports only UID-scoped registered devices',async()=>{
  const firestore=fixture({queries:{smv_push_tokens:[{id:'token-1',data:{uid:'astro-1'}}]}});
  const {app}=register({firestore});
  const res=response();
  await app.handlers.get('GET /live/push/status')(request({token:'astro'}),res);
  assert.equal(res.statusCode,200);
  assert.equal(res.body.registeredDevices,1);
  const denied=response();
  await app.handlers.get('GET /live/push/status')(request({token:'customer'}),denied);
  assert.equal(denied.statusCode,403);
});

test('Push registration hashes tokens and refuses tokens owned by another account',async()=>{
  const firestore=fixture();
  const {app}=register({firestore});
  const invalid=response();
  await app.handlers.get('POST /live/push/register')(request({token:'astro',body:{token:'short'}}),invalid);
  assert.equal(invalid.statusCode,400);
  const legacyToken='f'.repeat(48);
  const res=response();
  await app.handlers.get('POST /live/push/register')(request({token:'astro',body:{token:legacyToken,platform:'android-native'}}),res);
  assert.equal(res.statusCode,200);
  const saved=firestore.calls.writes.find(w=>w.path.startsWith('smv_push_tokens/'));
  assert.ok(saved);
  assert.notEqual(saved.path,'smv_push_tokens/'+legacyToken);
  assert.equal(saved.data.platform,'native-android');

  const canonicalToken='k'.repeat(48);
  const canonical=response();
  await app.handlers.get('POST /live/push/register')(request({token:'astro',body:{token:canonicalToken,platform:'native-android'}}),canonical);
  assert.equal(canonical.statusCode,200);
  const canonicalId=await sha(canonicalToken);
  const canonicalSaved=firestore.calls.writes.find(w=>w.path==='smv_push_tokens/'+canonicalId);
  assert.equal(canonicalSaved.data.platform,'native-android');

  const takenStore=fixture({docs:{['smv_push_tokens/'+(await sha('g'.repeat(48)))]:{exists:true,data:{uid:'someone-else'}}}});
  const taken=register({firestore:takenStore});
  const takenRes=response();
  await taken.app.handlers.get('POST /live/push/register')(request({token:'astro',body:{token:'g'.repeat(48)}}),takenRes);
  assert.equal(takenRes.statusCode,403);
});

async function sha(value) {
  const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}

test('Push unregister deletes only the requesting Astrologer token',async()=>{
  const id=await sha('h'.repeat(48));
  const firestore=fixture({docs:{['smv_push_tokens/'+id]:{exists:true,data:{uid:'astro-1',token:'h'.repeat(48)}}}});
  const {app}=register({firestore});
  const denied=response();
  await app.handlers.get('POST /live/push/unregister')(request({token:'customer',body:{token:'h'.repeat(48)}}),denied);
  assert.equal(denied.statusCode,403);
  const res=response();
  await app.handlers.get('POST /live/push/unregister')(request({token:'astro',body:{token:'h'.repeat(48)}}),res);
  assert.equal(res.statusCode,200);
  assert.deepEqual(firestore.calls.writes.map(w=>w.path),['smv_push_tokens/'+id]);
  assert.equal(firestore.calls.writes[0].type,'delete');
});

test('Push test requires a registered device and a configured FCM sender',async()=>{
  const noProvider=register({firestore:fixture({queries:{smv_push_tokens:[{id:'t',data:{token:'p'.repeat(48)}}]}})});
  const missing=response();
  await noProvider.app.handlers.get('POST /live/push/test')(request({token:'astro'}),missing);
  assert.equal(missing.statusCode,503);
  assert.equal(missing.body.code,'FCM_NOT_READY');

  const firestore=fixture({queries:{smv_push_tokens:[{id:'t',data:{token:'p'.repeat(48)}}]}});
  const sent=[];
  const ready=register({firestore,fcmSender:{async send(token,payload){sent.push({token,payload});return 'projects/test/messages/1';}}});
  const res=response();
  await ready.app.handlers.get('POST /live/push/test')(request({token:'astro'}),res);
  assert.equal(res.statusCode,200);
  assert.equal(res.body.sent,1);
  assert.equal(sent[0].payload.title,'SMV ASTRO Test Alert');
});

test('Scheduled Call/Chat start returns 503 before touching booking or Wallet while Live infrastructure is disabled',async()=>{
  const firestore=fixture({docs:{'smv_appointments/apt-1':{exists:true,data:{astrologerUid:'astro-1',bookingKind:'scheduled_call_request',bookingStatus:'accepted'}}}});
  const liveService={async createRequest(){throw new Error('must not run');},async acceptSession(){throw new Error('must not run');},async endSession(){throw new Error('must not run');}};
  const {app}=register({firestore,liveService,isLiveReady:async()=>false,env:{LIVE_SESSION_COORDINATOR:{},LIVE_USER_EVENT_HUB:{}}});
  const res=response();
  await app.handlers.get('POST /live/scheduled-appointments/:id/start')(request({token:'astro',params:{id:'apt-1'}}),res);
  assert.equal(res.statusCode,503);
  assert.equal(res.body.code,'LIVE_SCHEMA_NOT_READY');
  assert.equal(firestore.calls.writes.length,0);
});

test('Scheduled in-progress retry passes the D1 Live service listSessions object contract and does not create a duplicate session',async()=>{
  const firestore=fixture({docs:{
    'smv_appointments/apt-1':{exists:true,data:{
      astrologerUid:'astro-1',bookingKind:'scheduled_call_request',
      bookingStatus:'in_progress',liveSessionId:'session-1'
    }}
  }});
  const inputs=[];
  const liveService={
    async createRequest(){throw new Error('must not create a duplicate request');},
    async acceptSession(){throw new Error('must not re-accept an existing session');},
    async acceptBooking(){throw new Error('must not promote a booking when a session already exists');},
    async endSession(){throw new Error('must not end an existing session');},
    async listSessions(input){
      inputs.push(input);
      return [{id:'session-1',state:'active',astrologerUid:'astro-1',customerUid:'customer-1'}];
    }
  };
  const {app}=register({
    firestore,liveService,isLiveReady:async()=>true,
    env:{SMV_ENVIRONMENT:'staging',SMV_LIVE_SESSION_ROUTES_ENABLED:'true',LIVE_SESSION_COORDINATOR:{},LIVE_USER_EVENT_HUB:{}}
  });
  const res=response();
  await app.handlers.get('POST /live/scheduled-appointments/:id/start')(
    request({token:'astro',params:{id:'apt-1'}}),res
  );
  assert.equal(res.statusCode,200,JSON.stringify(res.body));
  assert.equal(res.body.alreadyProcessed,true);
  assert.equal(res.body.session.id,'session-1');
  assert.deepEqual(inputs,[{uid:'astro-1',role:'astrologer'}]);
  assert.equal(firestore.calls.writes.length,0);
});

test('Firebase Auth Admin lookup uses scoped OAuth and never returns disabled accounts as active',async()=>{
  let tokenCalls=0,requestPayload;
  const client=createFirebaseAuthAdminClient({
    projectId:'smv-astro-staging',
    tokenProvider:{async getAccessToken(){tokenCalls++;return'access-token';}},
    fetchImpl:async(url,options)=>{
      assert.match(url,/identitytoolkit\.googleapis\.com\/v1\/projects\/smv-astro-staging\/accounts:lookup/);
      assert.equal(options.headers.Authorization,'Bearer access-token');
      requestPayload=JSON.parse(options.body);
      return{ok:true,status:200,json:async()=>({users:[{localId:'u-1',email:'u@example.com',emailVerified:true,disabled:true}]})};
    }
  });
  const row=await client.lookupByUid('u-1');
  assert.equal(tokenCalls,1);
  assert.deepEqual(requestPayload,{localId:['u-1']});
  assert.equal(row.disabled,true);
});

test('FCM HTTP v1 sender uses the Firebase project endpoint and rejects invalid device tokens',async()=>{
  const calls=[];
  const sender=createFcmSender({
    projectId:'smv-astro-staging',
    tokenProvider:{async getAccessToken(){return'access-token';}},
    fetchImpl:async(url,options)=>{
      calls.push({url,options});
      return{ok:true,status:200,json:async()=>({name:'projects/smv-astro-staging/messages/1'})};
    }
  });
  await assert.rejects(()=>sender.send('short',{}),error=>error.code==='FCM_TOKEN_INVALID');
  const name=await sender.send('x'.repeat(48),{title:'Test',body:'hello',data:{type:'test'}});
  assert.equal(name,'projects/smv-astro-staging/messages/1');
  assert.match(calls[0].url,/fcm\.googleapis\.com\/v1\/projects\/smv-astro-staging\/messages:send/);
  assert.equal(calls[0].options.headers.Authorization,'Bearer access-token');
});

test('FCM HTTP v1 sends native incoming-call alerts as high-priority data-only messages',async()=>{
  let requestBody=null;
  const sender=createFcmSender({
    projectId:'smv-astro',
    tokenProvider:{async getAccessToken(){return 'test-access-token';}},
    fetchImpl:async(_url,options)=>{
      requestBody=JSON.parse(options.body);
      return new Response(JSON.stringify({name:'projects/smv-astro/messages/2'}),{
        status:200,headers:{'Content-Type':'application/json'}
      });
    }
  });
  await sender.send('d'.repeat(64),{
    title:'Incoming Live Chat',
    body:'A Customer is requesting a Live Chat.',
    dataOnly:true,
    data:{type:'live_request',mode:'chat',sessionId:'session-2',bookingId:'',tag:'smv-live-request-session-2'}
  });
  const message=requestBody.message;
  assert.equal(message.data.type,'live_request');
  assert.equal(message.data.mode,'chat');
  assert.equal(message.data.sessionId,'session-2');
  assert.equal(Object.hasOwn(message,'notification'),false,
    'FCM must not let Android display the notification itself instead of invoking the native ringtone service');
  assert.equal(Object.hasOwn(message.android,'notification'),false);
  assert.equal(message.android.priority,'HIGH');
  assert.equal(message.android.ttl,'120s');
});

test('Worker registers parity-gap routes at initialization, outside the authorization request handler', async () => {
  const source = await readFile(new URL('../src/index.mjs', import.meta.url), 'utf8');
  const authorizationStart = source.indexOf("app.get('/api/auth/authorization'");
  assert.ok(authorizationStart >= 0, 'Authorization endpoint must remain present');
  const authorizationEnd = source.indexOf('\n});', authorizationStart);
  const registration = source.indexOf('registerLegacyRouteParityGapRoutes({');
  const readiness = source.indexOf('const checkLiveSessionSchemaReady = async');
  const firestoreScope = source.indexOf('const requiresFirestoreAdmin =');
  assert.ok(registration > authorizationEnd, 'Parity routes must not be lazily registered by an incoming auth request');
  assert.ok(readiness >= 0 && registration > readiness, 'Parity routes must be registered after Live schema readiness helpers exist');
  assert.ok(firestoreScope >= 0 && registration > firestoreScope, 'Parity routes must be wired inside the Firebase/D1 service construction scope');
});


function liveBindings() {
  const calls = { coordinator: [], hub: [] };
  const makeBinding = (name, bucket) => ({
    idFromName(id) { return id; },
    get(id) {
      return {
        async fetch(url, init = {}) {
          bucket.push({ id, url, body: init.body ? JSON.parse(init.body) : null });
          return Response.json({ ok: true, id, path: new URL(url).pathname });
        }
      };
    }
  });
  return {
    calls,
    LIVE_SESSION_COORDINATOR: makeBinding('coordinator', calls.coordinator),
    LIVE_USER_EVENT_HUB: makeBinding('hub', calls.hub)
  };
}

function futureLocalAppointment(offsetMs = -60_000) {
  const local = new Date(Date.now() + offsetMs + 330 * 60_000);
  const pad = value => String(value).padStart(2, '0');
  return {
    preferredDate: [local.getUTCFullYear(), pad(local.getUTCMonth() + 1), pad(local.getUTCDate())].join('-'),
    preferredTime: pad(local.getUTCHours()) + ':' + pad(local.getUTCMinutes())
  };
}

test('Production Scheduled Call/Chat start creates, accepts, schedules and links a session without changing the wallet directly', async () => {
  const appointmentTime = futureLocalAppointment();
  const session = {
    id: 'scheduled-session-1',
    customerUid: 'customer-1',
    astrologerUid: 'astro-1',
    preparationUntil: new Date(Date.now() + 135_000).toISOString()
  };
  const calls = { create: [], accept: [], end: [], list: [] };
  const firestore = fixture({
    docs: {
      'smv_appointments/booking-1': { exists: true, data: {
        astrologerUid: 'astro-1', customerUid: 'customer-1',
        bookingKind: 'scheduled_call_request', bookingStatus: 'accepted',
        ...appointmentTime, scheduledMinutes: 7, name: 'Test Customer'
      } },
      'smv_astrologers/astro-1': { exists: true, data: { availabilityStatus: 'online' } }
    }
  });
  const bindings = liveBindings();
  const liveService = {
    async getPricing() { return { maxConcurrentSessions: 1 }; },
    async listSessions(input) {
      calls.list.push(input);
      return [];
    },
    async createRequest(input) {
      calls.create.push(input);
      return { kind: 'session', session };
    },
    async acceptSession(input) {
      calls.accept.push(input);
      return { session: { ...session, state: 'preparing' } };
    },
    async endSession(input) { calls.end.push(input); return { success: true }; }
  };
  const { app } = register({
    firestore,
    liveService,
    isLiveReady: async () => true,
    env: {
      SMV_ENVIRONMENT: 'production',
      SMV_LIVE_SESSION_ROUTES_ENABLED: 'true',
      ...bindings
    }
  });
  const res = response();
  await app.handlers.get('POST /live/scheduled-appointments/:id/start')(
    request({ token: 'astro', params: { id: 'booking-1' } }), res
  );
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.kind, 'session');
  assert.equal(res.body.session.state, 'preparing');
  assert.equal(calls.create.length, 1);
  assert.equal(calls.create[0].requestId, 'smv-scheduled-booking-1');
  assert.equal(calls.create[0].mode, 'call');
  assert.equal(calls.create[0].minutes, 7);
  assert.deepEqual(calls.list, [{ uid: 'astro-1', role: 'astrologer' }]);
  assert.deepEqual(calls.accept, [{ sessionId: 'scheduled-session-1', astrologerUid: 'astro-1' }]);
  assert.equal(bindings.calls.coordinator.length, 2);
  assert.equal(bindings.calls.coordinator[0].id, 'scheduled-session-1');
  assert.equal(bindings.calls.coordinator[0].body.state, 'preparing');
  assert.equal(bindings.calls.coordinator[0].body.deadlines[0].atMs, Date.parse(session.preparationUntil),
    'the Scheduled Call/Chat Durable Object receives the accepted session 2:15 deadline');
  assert.equal(bindings.calls.coordinator[1].id, 'scheduled-booking-booking-1');
  assert.equal(new URL(bindings.calls.coordinator[1].url).pathname, '/stop-booking-ringtone');
  assert.equal(bindings.calls.hub.length, 2);
  const appointmentWrite = firestore.calls.writes.find(row => row.path === 'smv_appointments/booking-1');
  assert.equal(appointmentWrite.data.bookingStatus, 'in_progress');
  assert.equal(appointmentWrite.data.liveSessionId, 'scheduled-session-1');
  assert.equal(calls.end.length, 0);
});

test('Scheduled Call/Chat retry returns the existing session with the D1 Live object contract and no duplicate reservation', async () => {
  const existingSession = { id: 'existing-session-1', state: 'preparing', customerUid: 'customer-1', astrologerUid: 'astro-1' };
  const calls = [];
  const firestore = fixture({
    docs: {
      'smv_appointments/booking-1': { exists: true, data: {
        astrologerUid: 'astro-1', customerUid: 'customer-1',
        bookingKind: 'scheduled_chat_request', bookingStatus: 'in_progress',
        liveSessionId: 'existing-session-1'
      } }
    }
  });
  const liveService = {
    async createRequest() { throw new Error('retry must not create another reservation'); },
    async acceptSession() { throw new Error('retry must not accept twice'); },
    async endSession() {},
    async listSessions(input) {
      calls.push(input);
      return [existingSession];
    }
  };
  const { app } = register({
    firestore,
    liveService,
    isLiveReady: async () => true,
    env: {
      SMV_ENVIRONMENT: 'staging',
      SMV_LIVE_SESSION_ROUTES_ENABLED: 'true',
      ...liveBindings()
    }
  });
  const res = response();
  await app.handlers.get('POST /live/scheduled-appointments/:id/start')(
    request({ token: 'astro', params: { id: 'booking-1' } }), res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.alreadyProcessed, true);
  assert.deepEqual(res.body.session, existingSession);
  assert.deepEqual(calls, [{ uid: 'astro-1', role: 'astrologer' }]);
  assert.equal(firestore.calls.writes.length, 0);
});

test('FCM HTTP v1 keeps the standard notification envelope for ordinary alerts',async()=>{
  let requestUrl='',requestBody=null;
  const sender=createFcmSender({
    projectId:'smv-astro',
    tokenProvider:{async getAccessToken(){return 'test-access-token';}},
    fetchImpl:async(url,options)=>{
      requestUrl=String(url);
      requestBody=JSON.parse(options.body);
      return new Response(JSON.stringify({name:'projects/smv-astro/messages/1'}),{
        status:200,headers:{'Content-Type':'application/json'}
      });
    }
  });
  const result=await sender.send('n'.repeat(64),{
    title:'Incoming Live Call',
    body:'A Customer is requesting a Live Call.',
    data:{type:'live_request',mode:'call',sessionId:'session-1',bookingId:'',tag:'smv-live-request-session-1'}
  });
  assert.match(requestUrl,/projects\/smv-astro\/messages:send$/);
  assert.equal(result,'projects/smv-astro/messages/1');
  const message=requestBody.message;
  assert.equal(message.notification.title,'Incoming Live Call');
  assert.equal(message.notification.body,'A Customer is requesting a Live Call.');
  assert.equal(message.data.type,'live_request');
  assert.equal(message.data.sessionId,'session-1');
  assert.equal(message.android.priority,'HIGH');
  assert.equal(message.android.ttl,'120s');
  assert.equal(message.android.notification.channel_id,'smv_native_background_alerts_v2');
  assert.equal(message.android.notification.sound,'default');
  assert.equal(message.android.notification.tag,'smv-live-request-session-1');
});
