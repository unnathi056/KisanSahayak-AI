import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Scheme } from '../src/types.js';

type ChecklistRow={user_id:string;scheme_id:string;document_key:string;completed:boolean};
const rows:ChecklistRow[]=[];
let supabaseServer:Server;
let apiServer:Server;
let supabaseOrigin='';
let endpoint='';

const scheme={
  id:'checklist-scheme',
  name:'Checklist Scheme',
  nameKn:'ಯೋಜನೆ',
  shortDescription:'',
  shortDescriptionKn:'',
  description:'',
  descriptionKn:'',
  level:'Central',
  stateAvailability:['Karnataka'],
  districts:null,
  targetBeneficiaries:[],
  eligibleCrops:null,
  landholdingRules:[],
  otherEligibility:[],
  benefits:[],
  benefitsKn:[],
  requiredDocuments:['Documents depend on current government instructions.'],
  requiredDocumentsKn:[],
  requiredDocumentChecklist:['Land record','Identity document'],
  requiredDocumentChecklistKn:['ಭೂ ದಾಖಲೆ','ಗುರುತಿನ ದಾಖಲೆ'],
  documentChecklist:{
    version:1,
    status:'VERIFIED_ITEMS_AVAILABLE',
    documents:[
      {
        documentKey:'Land record',
        label:'Land record',
        labelKn:'ಭೂ ದಾಖಲೆ',
        category:'MANDATORY',
        component:null,
        conditionExplanation:null,
        conditionExplanationKn:null,
        officialSourceUrl:'https://pmkisan.gov.in/scheme/land-record',
        verificationStatus:'VERIFIED',
        lastVerifiedAt:'2026-01-01',
      },
      {
        documentKey:'Conditional proof',
        label:'Conditional proof',
        labelKn:'ಷರತ್ತುಬದ್ಧ ದಾಖಲೆ',
        category:'CONDITIONAL',
        component:'C-IPS',
        conditionExplanation:'Only for the stated applicant situation.',
        conditionExplanationKn:'ನಿರ್ದಿಷ್ಟ ಅರ್ಜಿದಾರರ ಪರಿಸ್ಥಿತಿಗೆ ಮಾತ್ರ.',
        officialSourceUrl:'https://pmfby.gov.in/scheme/conditional-proof',
        verificationStatus:'VERIFIED',
        lastVerifiedAt:'2026-01-01',
      },
      {
        documentKey:'Unverified item',
        label:'Unverified item',
        labelKn:'ದೃಢೀಕರಿಸದ ಅಂಶ',
        category:'MANDATORY',
        component:null,
        conditionExplanation:null,
        conditionExplanationKn:null,
        officialSourceUrl:null,
        verificationStatus:'UNVERIFIED',
        lastVerifiedAt:null,
      },
    ],
  },
  applicationSteps:[],
  applicationStepsKn:[],
  officialUrl:'https://example.gov',
  sourceName:'Government source',
  sourceUrl:'https://example.gov/scheme',
  lastVerifiedAt:'2026-01-01',
  status:'active',
  notes:'',
  notesKn:'',
  verification_status:'verified',
} as Scheme & {verification_status:string};

function authUserId(request:import('node:http').IncomingMessage):string {
  return request.headers.authorization==='Bearer user-b-token'?'user-b':'user-a';
}

before(async()=>{
  process.env.NODE_ENV='test';
  supabaseServer=createServer((req,res)=>{
    const url=new URL(req.url||'/',supabaseOrigin);
    if(url.pathname==='/auth/v1/user'){
      const id=authUserId(req);
      res.writeHead(200,{'Content-Type':'application/json'});
      res.end(JSON.stringify({id,aud:'authenticated',role:'authenticated',email:`${id}@example.test`,app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00.000Z'}));
      return;
    }
    if(url.pathname==='/rest/v1/scheme_document_checklist'&&req.method==='GET'){
      const id=authUserId(req);
      const ownRows=rows.filter(row=>row.user_id===id&&row.scheme_id===url.searchParams.get('scheme_id')?.replace(/^eq\./,''));
      res.writeHead(200,{'Content-Type':'application/json'});
      res.end(JSON.stringify(ownRows.map(({document_key,completed})=>({document_key,completed}))));
      return;
    }
    if(url.pathname==='/rest/v1/scheme_document_checklist'&&req.method==='POST'){
      let rawBody='';
      req.on('data',chunk=>{rawBody+=chunk.toString()});
      req.on('end',()=>{
        const body=JSON.parse(rawBody) as ChecklistRow;
        const id=authUserId(req);
        if(body.user_id!==id){
          res.writeHead(403,{'Content-Type':'application/json'});
          res.end(JSON.stringify({message:'row-level security violation'}));
          return;
        }
        const index=rows.findIndex(row=>row.user_id===id&&row.scheme_id===body.scheme_id&&row.document_key===body.document_key);
        if(index<0)rows.push(body);else rows[index]=body;
        res.writeHead(200,{'Content-Type':'application/vnd.pgrst.object+json'});
        res.end(JSON.stringify({document_key:body.document_key,completed:body.completed}));
      });
      return;
    }
    res.writeHead(404,{'Content-Type':'application/json'});
    res.end(JSON.stringify({message:'Not found'}));
  });
  await new Promise<void>(resolve=>supabaseServer.listen(0,'127.0.0.1',resolve));
  supabaseOrigin=`http://127.0.0.1:${(supabaseServer.address() as AddressInfo).port}`;
  process.env.SUPABASE_URL=supabaseOrigin;
  process.env.SUPABASE_PUBLISHABLE_KEY='test-publishable-key';
  process.env.SUPABASE_ANON_KEY='test-anon-key';
  delete process.env.SUPABASE_SECRET_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const {app,setRecommendationCatalogForTests}=await import('../src/server.js');
  setRecommendationCatalogForTests([scheme]);
  apiServer=app.listen(0,'127.0.0.1');
  await new Promise<void>(resolve=>apiServer.once('listening',resolve));
  endpoint=`http://127.0.0.1:${(apiServer.address() as AddressInfo).port}`;
});

after(async()=>{
  for(const server of [apiServer,supabaseServer]){
    if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));
  }
});

async function callApi(user:string,path:string,method='GET',body?:unknown){
  return fetch(`${endpoint}${path}`,{
    method,
    headers:{Authorization:`Bearer ${user==='user-b'?'user-b-token':'user-a-token'}`,'Content-Type':'application/json'},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),
  });
}

test('checklist state is user-specific and persists across reads',async()=>{
  rows.length=0;
  const path='/api/me/schemes/checklist-scheme/checklist';
  const initial=await callApi('user-a',path);
  assert.equal(initial.status,200);
  assert.deepEqual((await initial.json() as {data:unknown[]}).data,[]);

  const completed=await callApi('user-a',path,'PATCH',{documentKey:'Land record',completed:true});
  assert.equal(completed.status,200);
  assert.deepEqual((await completed.json() as {data:unknown}).data,{document_key:'Land record',completed:true});

  const revisited=await callApi('user-a',path);
  assert.deepEqual((await revisited.json() as {data:unknown[]}).data,[{document_key:'Land record',completed:true}]);
  const otherUser=await callApi('user-b',path);
  assert.deepEqual((await otherUser.json() as {data:unknown[]}).data,[]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].user_id,'user-a');
});

test('legacy completion rows remain stored even when their keys are not verified manifest items',async()=>{
  rows.length=0;
  rows.push({user_id:'user-a',scheme_id:'checklist-scheme',document_key:'Identity document',completed:true});
  const response=await callApi('user-a','/api/me/schemes/checklist-scheme/checklist');

  assert.equal(response.status,200);
  assert.deepEqual((await response.json() as {data:unknown[]}).data,[]);
  assert.deepEqual(rows,[{user_id:'user-a',scheme_id:'checklist-scheme',document_key:'Identity document',completed:true}]);
});

test('scheme details preserve checklist API fields and add manifest metadata',async()=>{
  const response=await callApi('user-a','/api/schemes/checklist-scheme');
  assert.equal(response.status,200);
  const body=await response.json() as {data:{checklistDocuments:Array<{documentKey:string;label:string;index:number;category:string;component:string|null;officialSourceUrl:string|null}>;documentChecklist:{version:number;status:string}}};
  assert.equal(body.data.documentChecklist.version,1);
  assert.equal(body.data.documentChecklist.status,'VERIFIED_ITEMS_AVAILABLE');
  assert.deepEqual(body.data.checklistDocuments.map(({documentKey,label,index})=>({documentKey,label,index})),[
    {documentKey:'Land record',label:'Land record',index:0},
    {documentKey:'Conditional proof',label:'Conditional proof',index:1},
  ]);
  assert.equal(body.data.checklistDocuments[1].category,'CONDITIONAL');
  assert.equal(body.data.checklistDocuments[1].component,'C-IPS');
});

test('checklist rejects undocumented items and unauthenticated access',async()=>{
  const path='/api/me/schemes/checklist-scheme/checklist';
  const invalid=await callApi('user-a',path,'PATCH',{documentKey:'Passport',completed:true});
  assert.equal(invalid.status,400);
  assert.equal((await invalid.json() as {error:string}).error,'This document is not in the scheme catalogue.');
  const unverified=await callApi('user-a',path,'PATCH',{documentKey:'Unverified item',completed:true});
  assert.equal(unverified.status,400);
  assert.equal((await unverified.json() as {error:string}).error,'This document is not in the scheme catalogue.');
  const unauthorized=await fetch(`${endpoint}${path}`);
  assert.equal(unauthorized.status,401);
  const unauthorizedUpdate=await fetch(`${endpoint}${path}`,{
    method:'PATCH',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({documentKey:'Land record',completed:true}),
  });
  assert.equal(unauthorizedUpdate.status,401);
});
