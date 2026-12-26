import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {LANGUAGES,sonioxLanguage} from './cloud/languages.mjs';
import {createSonioxRelay} from './cloud/soniox-relay.mjs';
test('all requested languages preserve original locale and reach Soniox with valid codes',async()=>{
 const context={window:{},localStorage:{getItem(){},setItem(){}}};vm.runInNewContext(fs.readFileSync('dist/language-routing.js','utf8'),context);
 const relay=createSonioxRelay({getKey:()=> 'test-key',fetcher:async()=>Response.json({api_key:'test-temporary'})});
 for(const source of LANGUAGES)for(const target of LANGUAGES){
  assert(context.window.languageRouting.recognition(source).locale);assert(context.window.languageRouting.labels[source]);
  const result=await relay.session({id:'teacher',role:'teacher',language:source},{id:'test-room',student_language:target});
  assert.equal(result.config.language_hints[0],sonioxLanguage(source));assert.equal(result.target,target);
  if(sonioxLanguage(source)===sonioxLanguage(target))assert.equal(result.config.translation,undefined);
  else if([source,target].sort().join('/')==='en/zh')assert.deepEqual(result.config.translation,{type:'two_way',language_a:source,language_b:target});
  else assert.equal(result.config.translation.target_language,sonioxLanguage(target));
 }
 assert.equal(context.window.languageRouting.supports('browser','yue'),false);await assert.rejects(relay.session({id:'t',role:'teacher',language:'yue'},{id:'r',student_language:'pt'}),/não está disponível/);
 assert.equal(context.window.languageRouting.supports('device','th'),false);
});
test('migration widens existing language checks without changing stored rooms or ciphertext',async()=>{
 const db=new PGlite();try{
  await db.exec(fs.readFileSync('db/schema.sql','utf8'));
  await db.exec("INSERT INTO ag_users(id,email,name,salt,password_hash) VALUES('u','migration@example.test','Test','s','h'); INSERT INTO ag_rooms(id,owner_id,title,student_language) VALUES('existing','u','Existing','pt');");
  // Recreate the old restrictions to exercise a real upgrade, then apply twice.
  await db.exec("ALTER TABLE ag_rooms DROP CONSTRAINT ag_rooms_student_language_check; ALTER TABLE ag_rooms ADD CONSTRAINT ag_rooms_student_language_check CHECK(student_language IN ('pt','en','es','zh')); ALTER TABLE ag_participants DROP CONSTRAINT ag_participants_language_check; ALTER TABLE ag_participants ADD CONSTRAINT ag_participants_language_check CHECK(language IN ('pt','en','es','zh'));");
  const migration=fs.readFileSync('db/migrations/20261223-languages.sql','utf8');await db.exec(migration);await db.exec(migration);
  for(const code of LANGUAGES){await db.query("INSERT INTO ag_rooms(id,owner_id,title,student_language) VALUES($1,'u','Language',$2)",['room-'+code,code]);await db.query("INSERT INTO ag_participants(id,room_id,name,language,role,status,token_hash) VALUES($1,$2,'Test',$3,'teacher','accepted',$4)",['member-'+code,'room-'+code,code,'token-'+code]);}
  assert.equal((await db.query("SELECT title FROM ag_rooms WHERE id='existing'")).rows[0].title,'Existing');
  await assert.rejects(db.query("INSERT INTO ag_rooms(id,owner_id,title,student_language) VALUES('invalid','u','Invalid','xx')"));
 }finally{await db.close();}
});
