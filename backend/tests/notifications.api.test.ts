import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

type RestRequest = { method:string; url:string; body?:Record<string,unknown> };
const restRequests:RestRequest[]=[];
const profileRequests:RestRequest[]=[];
const ownNotice={id:'notice-a',user_id:'user-a',scheme_id:'scheme-a',title:'Own notice',message:'Own message',is_read:false,created_at:'2026-01-01T00:00:00.000Z'};
const otherNotice={id:'notice-b',user_id:'user-b',scheme_id:'scheme-b',title:'Other notice',message:'Other message',is_read:false,created_at:'2026-01-02T00:00:00.000Z'};
let supabaseServer:Server;
let apiServer:Server;
let endpoint='';
let savedProfile:Record<string,unknown>|null=null;

before(async()=>{
  process.env.NODE_ENV='test';
  supabaseServer=createServer((req,res)=>{
    const url=new URL(req.url||'/',supabaseOrigin);
    if(url.pathname==='/auth/v1/user'){
      res.writeHead(200,{'Content-Type':'application/json'});
      res.end(JSON.stringify({id:'user-a',aud:'authenticated',role:'authenticated',email:'farmer-a@example.test',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-01-01T00:00:00.000Z'}));
      return;
    }
    if(url.pathname==='/rest/v1/profiles'&&req.method==='GET'){
      res.writeHead(200,{'Content-Type':'application/json'});
      res.end(JSON.stringify(savedProfile?[savedProfile]:[]));
      return;
    }
    if(url.pathname==='/rest/v1/scheme_catalog'&&req.method==='GET'){
      res.writeHead(200,{'Content-Type':'application/json'});
      res.end('[]');
      return;
    }
    if(url.pathname==='/rest/v1/profiles'&&req.method==='POST'){
      let rawBody='';
      req.on('data',chunk=>{rawBody+=chunk.toString()});
      req.on('end',()=>{
        const body=JSON.parse(rawBody) as Record<string,unknown>;
        profileRequests.push({method:req.method||'',url:url.toString(),body});
        savedProfile=body;
        res.writeHead(201,{'Content-Type':'application/json','Content-Range':'0-0/*'});
        res.end(JSON.stringify(body));
      });
      return;
    }
    if(url.pathname==='/rest/v1/notifications'){
      restRequests.push({method:req.method||'',url:url.toString()});
      res.setHeader('Content-Type','application/json');
      if(req.method==='GET'){
        const rows=url.searchParams.get('user_id')==='eq.user-a'?[ownNotice]:[ownNotice,otherNotice];
        res.writeHead(200);
        res.end(JSON.stringify(rows));
        return;
      }
      if(req.method==='PATCH'&&req.headers.prefer?.includes('return=representation')){
        const idFilter=url.searchParams.get('id');
        const userFilter=url.searchParams.get('user_id');
        const row=idFilter==='eq.notice-a'?ownNotice:idFilter==='eq.notice-b'?otherNotice:null;
        const rows=row&&(!userFilter||userFilter===`eq.${row.user_id}`)?[{id:row.id,is_read:true}]:[];
        res.writeHead(200);
        res.end(JSON.stringify(rows));
        return;
      }
      if(req.method==='PATCH'){
        res.writeHead(204);
        res.end();
        return;
      }
    }
    res.writeHead(404,{'Content-Type':'application/json'});
    res.end(JSON.stringify({message:'Not found'}));
  });
  await new Promise<void>(resolve=>supabaseServer.listen(0,'127.0.0.1',resolve));
  const supabaseAddress=supabaseServer.address() as AddressInfo;
  supabaseOrigin=`http://127.0.0.1:${supabaseAddress.port}`;
  process.env.SUPABASE_URL=supabaseOrigin;
  process.env.SUPABASE_PUBLISHABLE_KEY='test-publishable-key';
  process.env.SUPABASE_ANON_KEY='test-anon-key';
  delete process.env.SUPABASE_SECRET_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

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

let supabaseOrigin='';
function lastRestRequest():RestRequest{
  const request=restRequests[restRequests.length-1];
  assert.ok(request);
  return request;
}
function lastProfileRequest():RestRequest{
  const request=profileRequests[profileRequests.length-1];
  assert.ok(request);
  return request;
}

async function callApi(path:string,method='GET',body?:unknown){
  return fetch(`${endpoint}${path}`,{
    method,
    headers:{Authorization:'Bearer test-access-token','Content-Type':'application/json'},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),
  });
}

test('landless profile with zero land is accepted and saved unchanged',async()=>{
  profileRequests.length=0;
  const response=await callApi('/api/me/profile','PUT',{
    full_name:'Farmer',
    state:'Karnataka',
    district:'Mysuru',
    crops:['ragi'],
    land_size:0,
    land_unit:'acre',
    landholding_status:'landless',
  });
  assert.equal(response.status,200);
  const payload=await response.json() as {success:boolean;data:{land_size:number;landholding_status:string}};
  assert.equal(payload.success,true);
  assert.equal(payload.data.land_size,0);
  assert.equal(payload.data.landholding_status,'landless');
  assert.equal(lastProfileRequest().body?.land_size,0);
  assert.equal(lastProfileRequest().body?.landholding_status,'landless');
});

test('zero land is rejected for non-landless profiles and positive land for landless profiles',async()=>{
  const base={full_name:'Farmer',state:'Karnataka',district:'Mysuru',crops:['ragi'],land_unit:'acre'};
  const zeroLandOwner=await callApi('/api/me/profile','PUT',{...base,land_size:0,landholding_status:'owner'});
  assert.equal(zeroLandOwner.status,400);
  assert.equal((await zeroLandOwner.json() as {error:string}).error,'Land size must be greater than zero.');

  const positiveLandless=await callApi('/api/me/profile','PUT',{...base,land_size:1,landholding_status:'landless'});
  assert.equal(positiveLandless.status,400);
  assert.equal((await positiveLandless.json() as {error:string}).error,'Land size must be zero for landless farmers.');
});

test('existing owner profiles with positive land remain saveable',async()=>{
  const response=await callApi('/api/me/profile','PUT',{
    full_name:'Farmer',
    state:'Karnataka',
    district:'Mysuru',
    crops:['ragi'],
    land_size:2,
    land_unit:'acre',
    landholding_status:'owner',
    annual_family_income:450000,
  });
  assert.equal(response.status,200);
  const payload=await response.json() as {data:{land_size:number;landholding_status:string}};
  assert.equal(payload.data.land_size,2);
  assert.equal(payload.data.landholding_status,'owner');
  assert.equal(lastProfileRequest().body?.annual_family_income,450000);
});

test('annual family income is optional but rejects invalid values',async()=>{
  const base={full_name:'Farmer',state:'Karnataka',district:'Mysuru',crops:['ragi'],land_size:2,land_unit:'acre',landholding_status:'owner'};
  const omitted=await callApi('/api/me/profile','PUT',base);
  assert.equal(omitted.status,200);
  const saved=await callApi('/api/me/profile','PUT',{...base,annual_family_income:450000.25});
  assert.equal(saved.status,200);
  assert.equal(lastProfileRequest().body?.annual_family_income,450000.25);
  const loaded=await callApi('/api/me/profile');
  assert.equal(loaded.status,200);
  assert.equal((await loaded.json() as {data:{annual_family_income:number}}).data.annual_family_income,450000.25);
  const cleared=await callApi('/api/me/profile','PUT',{...base,annual_family_income:null});
  assert.equal(cleared.status,200);
  assert.equal(lastProfileRequest().body?.annual_family_income,null);
  const invalid=await callApi('/api/me/profile','PUT',{...base,annual_family_income:-1});
  assert.equal(invalid.status,400);
  assert.equal((await invalid.json() as {error:string}).error,'Enter a valid annual family income or leave it blank.');
});

test('social category accepts every supported optional value and rejects invalid values',async()=>{
  const base={full_name:'Farmer',state:'Karnataka',district:'Mysuru',crops:['ragi'],land_size:2,land_unit:'acre',landholding_status:'owner'};
  const omitted=await callApi('/api/me/profile','PUT',base);
  assert.equal(omitted.status,200);
  assert.equal('social_category' in (lastProfileRequest().body||{}),false);
  for (const social_category of ['general','obc','sc','st','prefer_not_to_say'] as const) {
    const response=await callApi('/api/me/profile','PUT',{...base,social_category});
    assert.equal(response.status,200);
    assert.equal(lastProfileRequest().body?.social_category,social_category);
    const loaded=await callApi('/api/me/profile');
    assert.equal(loaded.status,200);
    assert.equal((await loaded.json() as {data:{social_category:string}}).data.social_category,social_category);
  }
  const blank=await callApi('/api/me/profile','PUT',{...base,social_category:null});
  assert.equal(blank.status,200);
  assert.equal(lastProfileRequest().body?.social_category,null);
  const invalid=await callApi('/api/me/profile','PUT',{...base,social_category:'other'});
  assert.equal(invalid.status,400);
  assert.equal((await invalid.json() as {error:string}).error,'Choose a valid social category or leave it blank.');
  const invalidArray=await callApi('/api/me/profile','PUT',{...base,social_category:['general']});
  assert.equal(invalidArray.status,400);
  assert.equal((await invalidArray.json() as {error:string}).error,'Choose a valid social category or leave it blank.');
});

test('irrigation types support multi-select, custom Other input, retrieval, and validation',async()=>{
  const base={full_name:'Farmer',state:'Karnataka',district:'Mysuru',crops:['ragi'],land_size:2,land_unit:'acre',landholding_status:'owner'};
  const omitted=await callApi('/api/me/profile','PUT',base);
  assert.equal(omitted.status,200);
  assert.equal('irrigation_types' in (lastProfileRequest().body||{}),false);

  const allOptions=['rainfed','borewell','open_well','canal','drip_irrigation','sprinkler_irrigation','other'] as const;
  const multiResponse=await callApi('/api/me/profile','PUT',{...base,irrigation_types:[...allOptions,'borewell'],irrigation_other:'  Farm pond  '});
  assert.equal(multiResponse.status,200);
  assert.deepEqual(lastProfileRequest().body?.irrigation_types,[...allOptions]);
  assert.equal(lastProfileRequest().body?.irrigation_other,'Farm pond');

  const loaded=await callApi('/api/me/profile');
  assert.equal(loaded.status,200);
  const loadedBody=await loaded.json() as {data:{irrigation_types:string[];irrigation_other:string|null}};
  assert.deepEqual(loadedBody.data.irrigation_types,[...allOptions]);
  assert.equal(loadedBody.data.irrigation_other,'Farm pond');

  const withoutOther=await callApi('/api/me/profile','PUT',{...base,irrigation_types:['rainfed','canal'],irrigation_other:'Farm pond'});
  assert.equal(withoutOther.status,200);
  assert.deepEqual(lastProfileRequest().body?.irrigation_types,['rainfed','canal']);
  assert.equal(lastProfileRequest().body?.irrigation_other,null);

  const cleared=await callApi('/api/me/profile','PUT',{...base,irrigation_types:[],irrigation_other:null});
  assert.equal(cleared.status,200);
  assert.equal(lastProfileRequest().body?.irrigation_types,null);
  assert.equal(lastProfileRequest().body?.irrigation_other,null);

  const invalidOption=await callApi('/api/me/profile','PUT',{...base,irrigation_types:['flood']});
  assert.equal(invalidOption.status,400);
  assert.equal((await invalidOption.json() as {error:string}).error,'Choose valid irrigation types or leave them blank.');

  const invalidType=await callApi('/api/me/profile','PUT',{...base,irrigation_types:'rainfed'});
  assert.equal(invalidType.status,400);
  assert.equal((await invalidType.json() as {error:string}).error,'Choose valid irrigation types or leave them blank.');

  const missingOther=await callApi('/api/me/profile','PUT',{...base,irrigation_types:['other'],irrigation_other:'   '});
  assert.equal(missingOther.status,400);
  assert.equal((await missingOther.json() as {error:string}).error,'Specify the other irrigation type.');

  const tooLongOther=await callApi('/api/me/profile','PUT',{...base,irrigation_types:['other'],irrigation_other:'x'.repeat(121)});
  assert.equal(tooLongOther.status,400);
  assert.equal((await tooLongOther.json() as {error:string}).error,'Other irrigation type must be 120 characters or fewer.');
});

test('notification list is explicitly scoped to the authenticated user',async()=>{
  restRequests.length=0;
  const response=await callApi('/api/me/notifications?status=unread');
  assert.equal(response.status,200);
  const payload=await response.json() as {success:boolean;data:Array<{id:string;user_id:string}>};
  assert.equal(payload.success,true);
  assert.deepEqual(payload.data.map(row=>row.id),['notice-a']);
  const request=lastRestRequest();
  assert.equal(request.method,'GET');
  const query=new URL(request.url).searchParams;
  assert.equal(query.get('user_id'),'eq.user-a');
  assert.equal(query.get('is_read'),'eq.false');
});

test('marking one notification read filters by both notification and user IDs',async()=>{
  restRequests.length=0;
  const response=await callApi('/api/me/notifications/notice-a','PATCH',{is_read:true});
  assert.equal(response.status,200);
  const payload=await response.json() as {success:boolean;data:{id:string;is_read:boolean}};
  assert.deepEqual(payload,{success:true,data:{id:'notice-a',is_read:true}});
  const query=new URL(lastRestRequest().url).searchParams;
  assert.equal(query.get('id'),'eq.notice-a');
  assert.equal(query.get('user_id'),'eq.user-a');
});

test('marking another user notification returns not found',async()=>{
  restRequests.length=0;
  const response=await callApi('/api/me/notifications/notice-b','PATCH',{is_read:true});
  assert.equal(response.status,404);
  const query=new URL(lastRestRequest().url).searchParams;
  assert.equal(query.get('id'),'eq.notice-b');
  assert.equal(query.get('user_id'),'eq.user-a');
});

test('mark-all-read remains scoped to the authenticated user and unread rows',async()=>{
  restRequests.length=0;
  const response=await callApi('/api/me/notifications/read-all','POST',{});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{success:true,data:{updated:true}});
  const query=new URL(lastRestRequest().url).searchParams;
  assert.equal(query.get('user_id'),'eq.user-a');
  assert.equal(query.get('is_read'),'eq.false');
});
