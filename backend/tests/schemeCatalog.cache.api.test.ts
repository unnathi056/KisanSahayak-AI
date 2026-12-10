import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Scheme } from '../src/types.js';

process.env.NODE_ENV='test';
let supabaseServer:Server;
let apiServer:Server;
let supabaseOrigin='';
let endpoint='';
let catalogueReads=0;

const scheme:Scheme={
  id:'cached-scheme',
  name:'Cached Scheme',
  nameKn:'ಕ್ಯಾಶ್ ಯೋಜನೆ',
  shortDescription:'A test scheme',
  shortDescriptionKn:'ಪರೀಕ್ಷಾ ಯೋಜನೆ',
  description:'Test description',
  descriptionKn:'ಪರೀಕ್ಷಾ ವಿವರಣೆ',
  level:'Central',
  stateAvailability:['Karnataka'],
  districts:null,
  targetBeneficiaries:[],
  eligibleCrops:null,
  landholdingRules:[],
  otherEligibility:[],
  benefits:[],
  benefitsKn:[],
  requiredDocuments:[],
  requiredDocumentsKn:[],
  applicationSteps:[],
  applicationStepsKn:[],
  officialUrl:'https://example.gov',
  sourceName:'Example',
  sourceUrl:'https://example.gov/source',
  lastVerifiedAt:'2026-01-01',
  status:'active',
  notes:'',
  notesKn:'',
};

before(async()=>{
  supabaseServer=createServer((req,res)=>{
    const url=new URL(req.url||'/',supabaseOrigin);
    if(url.pathname==='/rest/v1/scheme_catalog'){
      catalogueReads+=1;
      setTimeout(()=>{
        res.writeHead(200,{'Content-Type':'application/json'});
        res.end(JSON.stringify([{data:scheme,verification_status:'verified'}]));
      },25);
      return;
    }
    res.writeHead(404,{'Content-Type':'application/json'});
    res.end(JSON.stringify({message:'Not found'}));
  });
  await new Promise<void>(resolve=>supabaseServer.listen(0,'127.0.0.1',resolve));
  supabaseOrigin=`http://127.0.0.1:${(supabaseServer.address() as AddressInfo).port}`;
  process.env.SUPABASE_URL=supabaseOrigin;
  process.env.SUPABASE_PUBLISHABLE_KEY='test-publishable-key';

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

test('scheme catalogue requests share a cached Supabase read',async()=>{
  const [first,second]=await Promise.all([
    fetch(`${endpoint}/api/schemes`),
    fetch(`${endpoint}/api/schemes`),
  ]);
  assert.equal(first.status,200);
  assert.equal(second.status,200);
  assert.equal(catalogueReads,1);

  const cached=await fetch(`${endpoint}/api/schemes/cached-scheme`);
  assert.equal(cached.status,200);
  assert.equal(catalogueReads,1);
});
