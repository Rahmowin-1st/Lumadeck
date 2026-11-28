import { StudioError } from '../lib/deck.mjs';
const summary=row=>({id:row.id,userId:row.user_id,title:row.title,status:row.status,progress:row.progress,model:row.model,error:row.error_message||'',errorCode:row.error_code||'',version:row.version,createdAt:row.created_at,updatedAt:row.updated_at,...(row.spec?{spec:row.spec}:{}),...(row.deck?{deck:row.deck}:{})});
export function postgresStore(sql) {
  return {
    async health(){await sql`select 1`;},
    async authenticate(token){const user=(await sql`select public.ld_edge_session(${token}) as user_data`)[0]?.user_data;return user?.userId?{id:user.userId,email:user.email}:null;},
    async list(userId){
      await sql`update private.lumadeck_studio_decks set status='failed',error_code='INTERRUPTED',error_message='The generation worker was interrupted. Try again manually.',updated_at=now() where user_id=${userId}::uuid and status in ('queued','generating') and updated_at < now()-interval '5 minutes'`;
      return (await sql`select id,user_id,title,status,progress,model,error_message,error_code,version,created_at,updated_at from private.lumadeck_studio_decks where user_id=${userId}::uuid order by updated_at desc limit 100`).map(summary);
    },
    async create(userId,spec,key,model){return sql.begin(async tx=>{
      await tx`select pg_advisory_xact_lock(hashtextextended(${userId}, 72026))`;
      const existing=await tx`select * from private.lumadeck_studio_decks where user_id=${userId}::uuid and request_key=${key}::uuid`;
      if(existing.length)return {job:summary(existing[0]),created:false};
      await tx`select pg_advisory_xact_lock(72026, 20261128)`;
      const global=(await tx`select count(*) filter(where status in ('queued','generating') and created_at>now()-interval '5 minutes')::int as active,count(*) filter(where generated=true and created_at>now()-interval '24 hours')::int as daily from private.lumadeck_studio_decks`)[0];
      if(global.active>=4||global.daily>=24)throw new StudioError('The studio generation limit has been reached. Please return later. Your drafts and exports remain available.',429,'STUDIO_LIMIT');
      const counts=(await tx`select count(*) filter(where status in ('queued','generating') and created_at > now()-interval '5 minutes')::int as active,count(*) filter(where generated=true and created_at>now()-interval '24 hours')::int as daily,count(*)::int as total from private.lumadeck_studio_decks where user_id=${userId}::uuid`)[0];
      if(counts.active>=2)throw new StudioError('Two presentations are already being generated. Let one finish first.',429,'ACTIVE_LIMIT');
      if(counts.daily>=12)throw new StudioError('Your daily limit of 12 generations has been reached.',429,'DAILY_LIMIT');
      if(counts.total>=200)throw new StudioError('This account has reached its 200 saved presentations limit.',429,'STORAGE_LIMIT');
      const row=(await tx`insert into private.lumadeck_studio_decks (user_id,title,spec,request_key,model,generated,status,progress) values (${userId}::uuid,${spec.prompt.slice(0,110)},${tx.json(spec)},${key}::uuid,${model},true,'queued',5) returning *`)[0];
      return {job:summary(row),created:true};
    });},
    async claim(id,userId){return !!(await sql`update private.lumadeck_studio_decks set status='generating',progress=20,updated_at=now() where id=${id}::uuid and user_id=${userId}::uuid and status='queued' returning id`).length;},
    async complete(id,userId,deck,model){await sql`update private.lumadeck_studio_decks set title=${deck.title},deck=${sql.json(deck)},model=${model},status='ready',progress=100,version=version+1,updated_at=now() where id=${id}::uuid and user_id=${userId}::uuid and status='generating'`;},
    async fail(id,userId,message,code){await sql`update private.lumadeck_studio_decks set status='failed',error_message=${message},error_code=${code},updated_at=now() where id=${id}::uuid and user_id=${userId}::uuid and status in ('queued','generating')`;},
    async get(id,userId){const row=(await sql`select * from private.lumadeck_studio_decks where id=${id}::uuid and user_id=${userId}::uuid`)[0];return row?summary(row):null;},
    async save(id,userId,deck,version){const row=(await sql`update private.lumadeck_studio_decks set deck=${sql.json(deck)},title=${deck.title},version=version+1,updated_at=now() where id=${id}::uuid and user_id=${userId}::uuid and version=${version} and status='ready' returning *`)[0];return row?summary(row):null;},
    async saveNew(userId,deck){return sql.begin(async tx=>{
      await tx`select pg_advisory_xact_lock(hashtextextended(${userId}, 72026))`;
      const count=(await tx`select count(*)::int as total from private.lumadeck_studio_decks where user_id=${userId}::uuid`)[0].total;
      if(count>=200)throw new StudioError('This account has reached its 200 saved presentations limit.',429,'STORAGE_LIMIT');
      const row=(await tx`insert into private.lumadeck_studio_decks (user_id,title,deck,status,progress,generated) values (${userId}::uuid,${deck.title},${tx.json(deck)},'ready',100,false) returning *`)[0];return summary(row);
    });},
  };
}
