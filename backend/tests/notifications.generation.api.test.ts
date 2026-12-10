import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

type JsonRecord = Record<string,unknown>;
type StoredNotice = JsonRecord & { id:string; user_id:string; event_key:string; is_read:boolean };
const notices = new Map<string,StoredNotice>();
const profile:JsonRecord={
  id:'user-a',
  full_name:'Farmer A',
  email:'farmer-a@example.test',
  mobile_number:null,
  state:'Karnataka',
  district:'Mysuru',
  village:null,
  crops:['ragi'],
  land_size:2,
  land_unit:'acre',
  landholding_status:'owner',
  updated_at:'2026-12-09T10:00:00.000Z',
};
const today=new Date().toISOString().slice(0,10);
const scheme:JsonRecord={
  id:'scheme-a',
  data:{
    id:'scheme-a',
    name:'Verified Farm Support',
    status:'active',
    conditions:[{
      id:'state-check',
      category:'location',
      conditionType:'inclusion',
      field:'state',
      operator:'eq',
      expectedValue:'Karnataka',
      description:'Scheme is available in Karnataka.',
      sourceUrl:'https://example.gov.in/scheme',
      sourcePublicationDate:null,
      verificationStatus:'verified',
      lastVerifiedAt:today,
      applicableState:null,
      applicableSeasonOrPeriod:null,
      schemeComponent:null,
      required:true,
      manualVerificationRequired:false,
    }],
  },
  verification_status:'verified',
  created_at:'2026-12-09T09:00:00.000123Z',
  updated_at:'2026-12-09T09:00:00.000123Z',
};
let supabaseServer:Server;
let apiServer:Server;
let supabaseOrigin='';
let endpoint='';

before(async()=>{
  process.env.NODE_ENV='test';
  process.env.SCHEME_NOTIFICATION_JOB_TOKEN='test-job-token';
  process.env.SUPABASE_SECRET_KEY='test-service-secret';
  supabaseServer=createServer((req,res)=>{
    const url=new URL(req.url||'/',supabaseOrigin);
    res.setHeader('Content-Type','application/json');
    if(url.pathname==='/auth/v1/user'){
      res.writeHead(200);
      res.end(JSON.stringify({id:'user-a',aud:'authenticated',role:'authenticated',email:'farmer-a@example.test',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00.000Z'}));
      return;
    }
    if(url.pathname==='/rest/v1/profiles'&&req.method==='POST'){
      let raw='';
      req.on('data',chunk=>{raw+=chunk.toString()});
      req.on('end',()=>{
        const saved={...JSON.parse(raw) as JsonRecord,...profile};
        Object.assign(profile,saved);
        res.writeHead(201,{'Content-Range':'0-0/*'});
        res.end(JSON.stringify(saved));
      });
      return;
    }
    if(url.pathname==='/rest/v1/profiles'&&req.method==='GET'){
      const userFilter=url.searchParams.get('id');
      res.writeHead(200);
      res.end(JSON.stringify(userFilter==='eq.user-a'?[profile]:[profile]));
      return;
    }
    if(url.pathname==='/rest/v1/scheme_catalog'&&req.method==='GET'){
      const id=url.searchParams.get('id');
      const verified=url.searchParams.get('verification_status');
      const rows=(id===null||id==='eq.scheme-a')&&(verified===null||verified==='eq.verified')?[scheme]:[];
      res.writeHead(200);
      res.end(JSON.stringify(rows));
      return;
    }
    if(url.pathname==='/rest/v1/notifications'&&req.method==='POST'){
      let raw='';
      req.on('data',chunk=>{raw+=chunk.toString()});
      req.on('end',()=>{
        const incoming=JSON.parse(raw) as JsonRecord|JsonRecord[];
        const rows=Array.isArray(incoming)?incoming:[incoming];
        const inserted:StoredNotice[]=[];
        for(const row of rows){
          const eventKey=`${row.user_id}:${row.event_key}`;
          if(notices.has(eventKey))continue;
          const created={...row,id:`notice-${notices.size+1}`} as StoredNotice;
          notices.set(eventKey,created);
          inserted.push(created);
        }
        res.writeHead(201,{'Content-Range':`0-${inserted.length-1}/*`});
        res.end(JSON.stringify(inserted.map(row=>({id:row.id}))));
      });
      return;
    }
    if(url.pathname==='/rest/v1/notifications'&&req.method==='GET'){
      const userFilter=url.searchParams.get('user_id');
      const readFilter=url.searchParams.get('is_read');
      const rows=[...notices.values()].filter(row=>
        (!userFilter||userFilter===`eq.${row.user_id}`)&&
        (!readFilter||readFilter===`eq.${row.is_read}`),
      );
      res.writeHead(200);
      res.end(JSON.stringify(rows));
      return;
    }
    if(url.pathname==='/rest/v1/notifications'&&req.method==='PATCH'){
      const idFilter=url.searchParams.get('id');
      const userFilter=url.searchParams.get('user_id');
      for(const row of notices.values()){
        if((!idFilter||idFilter===`eq.${row.id}`)&&(!userFilter||userFilter===`eq.${row.user_id}`)){
          row.is_read=true;
        }
      }
      if(req.headers.prefer?.includes('return=representation')){
        const row=[...notices.values()].find(item=>idFilter===`eq.${item.id}`&&userFilter===`eq.${item.user_id}`);
        res.writeHead(200);
        res.end(JSON.stringify(row?[{id:row.id,is_read:row.is_read}]:[]));
      }else{
        res.writeHead(204);
        res.end();
      }
      return;
    }
    res.writeHead(404);
    res.end(JSON.stringify({message:'Not found'}));
  });
  await new Promise<void>(resolve=>supabaseServer.listen(0,'127.0.0.1',resolve));
  supabaseOrigin=`http://127.0.0.1:${(supabaseServer.address() as AddressInfo).port}`;
  process.env.SUPABASE_URL=supabaseOrigin;
  process.env.SUPABASE_PUBLISHABLE_KEY='test-publishable-key';
  process.env.SUPABASE_ANON_KEY='test-anon-key';
  const {app}=await import('../src/server.js');
  apiServer=app.listen(0,'127.0.0.1');
  await new Promise<void>(resolve=>apiServer.once('listening',resolve));
  endpoint=`http://127.0.0.1:${(apiServer.address() as AddressInfo).port}`;
});

after(async()=>{
  for(const server of [apiServer,supabaseServer]){
    if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));
  }
});

async function callApi(path:string,method='GET',body?:unknown,jobToken?:string){
  return fetch(`${endpoint}${path}`,{
    method,
    headers:{
      ...(path.startsWith('/api/me/')?{Authorization:'Bearer test-access-token'}:{}),
      ...(jobToken?{'x-notification-job-token':jobToken}:{}),
      'Content-Type':'application/json',
    },
    ...(body===undefined?{}:{body:JSON.stringify(body)}),
  });
}

async function readNotices(){
  const response=await callApi('/api/me/notifications');
  assert.equal(response.status,200);
  return (await response.json() as {data:StoredNotice[]}).data;
}

test('successful profile save creates a persistent user-specific notification',async()=>{
  scheme.verification_status='needs_review';
  const response=await callApi('/api/me/profile','PUT',{
    full_name:'Farmer A',state:'Karnataka',district:'Mysuru',crops:['ragi'],
    land_size:2,land_unit:'acre',landholding_status:'owner',
  });
  scheme.verification_status='verified';
  assert.equal(response.status,200);
  const rows=await readNotices();
  assert.equal(rows.filter(row=>row.event_type==='profile_saved').length,1);
  assert.equal(rows.find(row=>row.event_type==='profile_saved')?.scheme_id,null);
});

test('new matching schemes and later verified updates notify once per version',async()=>{
  const first=await callApi('/api/notify-new-schemes','POST',{schemeId:'scheme-a'},'test-job-token');
  assert.equal(first.status,200);
  assert.deepEqual((await first.json() as {data:{created:number}}).data,{created:1});

  const repeated=await callApi('/api/notify-new-schemes','POST',{schemeId:'scheme-a'},'test-job-token');
  assert.equal((await repeated.json() as {data:{created:number}}).data.created,0);

  scheme.updated_at='2026-12-09T11:00:00.001234Z';
  const updated=await callApi('/api/notify-new-schemes','POST',{schemeId:'scheme-a'},'test-job-token');
  assert.equal(updated.status,200);
  assert.equal((await updated.json() as {data:{created:number}}).data.created,1);

  const rows=await readNotices();
  assert.equal(rows.filter(row=>row.event_type==='scheme_match').length,1);
  assert.equal(rows.filter(row=>row.event_type==='scheme_updated').length,1);
});

test('unverified schemes cannot create notifications',async()=>{
  scheme.verification_status='needs_review';
  const response=await callApi('/api/notify-new-schemes','POST',{schemeId:'scheme-a'},'test-job-token');
  assert.equal(response.status,200);
  assert.equal((await response.json() as {data:{created:number}}).data.created,0);
  scheme.verification_status='verified';
});
