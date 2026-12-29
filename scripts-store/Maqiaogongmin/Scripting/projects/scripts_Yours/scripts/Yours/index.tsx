import{Button as Al,Device as Wu,HStack as Sl,Image as Gp,Label as Vp,Navigation as Qu,GeometryReader as Kp,Script as qp,Spacer as Zp,Tab as _p,TabView as $p,Text as Fi,VStack as Wi,ZStack as Fu,useEffect as zu,useMemo as ja,useObservable as eh,useState as Le}from"scripting";var Ja=[{remoteId:73,key:"built_in:bench_press",japaneseName:"ベンチプレス",chineseName:"杠铃卧推",englishName:"Bench Press",bodyPart:"胸",equipment:"卧推凳、杠铃",primaryMuscles:"胸大肌 · 三头 · 前束",description:"仰卧在卧推凳上，肩胛下沉稳定，控制杠铃降至胸前，用胸部和三头协同推起。握距可调节侧重不同胸区。",imagePaths:[],isCustom:!1},{remoteId:184,key:"built_in:deadlift",japaneseName:"デッドリフト",chineseName:"传统硬拉",englishName:"Deadlifts",bodyPart:"背",equipment:"杠铃",primaryMuscles:"臀腿后侧 · 背部 · 核心",description:"双脚与肩同宽站于杠铃后方，保持背部挺直，双手握杠，髋膝协同发力将杠铃拉起至站直，控制下放归位。",imagePaths:[],isCustom:!1},{remoteId:348,key:"built_in:lateral_raise",japaneseName:"ダンベルサイドレイズ",chineseName:"哑铃侧平举",englishName:"Lateral Raises",bodyPart:"肩",equipment:"哑铃",primaryMuscles:"三角肌中束",description:"双手持哑铃置于身体两侧，手肘微屈，向两侧抬起至肩部高度，顶峰稍停后控制下放，全程避免耸肩借力。",imagePaths:[],isCustom:!1},{remoteId:615,key:"built_in:barbell_squat",japaneseName:"バーベルスクワット",chineseName:"杠铃深蹲",englishName:"Squats",bodyPart:"腿",equipment:"杠铃",primaryMuscles:"股四头 · 臀部 · 核心",description:"杠铃置于斜方肌上方，双脚与肩同宽，膝盖顺着脚尖方向缓慢下蹲至大腿与地面平行，保持核心收紧后站起。",imagePaths:[],isCustom:!1},{remoteId:458,key:"built_in:plank",japaneseName:"プランク",chineseName:"平板支撑",englishName:"Plank",bodyPart:"核心",equipment:"自重",primaryMuscles:"腹直肌 · 腹斜肌 · 核心稳定",description:"前臂撑地，身体保持一条直线，收紧腹部和臀部，避免塌腰或抬臀，保持自然呼吸尽量坚持。",imagePaths:[],isCustom:!1}];function On(e,n){let t=Ja.find(r=>r.key===e);return t?n==="ja"?t.japaneseName:n==="en"&&t.englishName?t.englishName:t.chineseName:e}function Ga(e){return{schemaVersion:()=>e.schemaVersion(),execute:(n,t)=>e.execute(n,t),fetchAll:(n,t)=>e.fetchAll(n,t),async fetchOne(n,t){try{let r=await e.fetchOne(n,t);return r===void 0?null:r}catch{return null}},transaction:n=>e.transaction(n.map(t=>({sql:t.sql,args:t.args??null})),{kind:"immediate"})}}function Wn(e){return e?1:0}function jn(e){return e===1||e===!0||e==="1"}function ro(e,n){if(typeof e!="string"||!e.trim())return n;try{return JSON.parse(e)}catch{return n}}var zr=["great","good","meh","tired","sore"];function zo(e){return e&&zr.includes(e)?e:null}function $e(e){return e==="free"?"free":"standard"}function Gt(e,n){return $e(e)==="free"?typeof n=="number"&&Number.isFinite(n)&&n>0?Math.floor(n):1:typeof n=="number"&&Number.isFinite(n)&&n>0?Math.floor(n):3}function Vt(){let e=globalThis;return typeof e.crypto?.randomUUID=="function"?e.crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,n=>{let t=Math.floor(Math.random()*16);return(n==="x"?t:t&3|8).toString(16)})}function Ie(){return Math.floor(Date.now()/1e3)}function En(e){let n=new Date(e*1e3),t=n.getFullYear(),r=String(n.getMonth()+1).padStart(2,"0"),o=String(n.getDate()).padStart(2,"0");return`${t}-${r}-${o}`}function vl(e){return e?e.split(/\r?\n/).map(t=>t.trim()).filter(t=>t.length>0&&!t.includes("未完成训练计划")).join(`
`):""}function Va(e){return{id:Number(e.id),syncId:String(e.sync_id??""),remoteId:e.remote_id==null?null:Number(e.remote_id),chineseName:String(e.chinese_name??""),englishName:String(e.english_name??""),bodyPart:String(e.body_part??""),equipment:String(e.equipment??""),primaryMuscles:String(e.primary_muscles??""),description:String(e.description??""),imagePaths:ro(e.image_paths_json,[]),isCustom:jn(e.is_custom),syncStatus:String(e.sync_status??"pending"),deleted:jn(e.deleted),createdAt:Number(e.created_at??0),updatedAt:Number(e.updated_at??0)}}var Qo=class{db;constructor(n){this.db=n}async countAll(){let n=await this.db.fetchOne("SELECT COUNT(*) AS cnt FROM custom_exercises");return Number(n?.cnt??0)}async seedIfEmpty(n){if(await this.countAll()>0||n.length===0)return 0;let r=Ie(),o=n.map(i=>({sql:`INSERT INTO custom_exercises
        (sync_id, remote_id, chinese_name, english_name, body_part, equipment, primary_muscles,
         description, image_paths_json, is_custom, sync_status, deleted, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', 0, ?, ?)`,args:[Vt(),i.remoteId??null,i.chineseName.trim(),(i.englishName??"").trim(),i.bodyPart.trim(),(i.equipment??"").trim(),(i.primaryMuscles??"").trim(),(i.description??"").trim(),JSON.stringify(i.imagePaths??[]),Wn(i.isCustom??!1),r,r]}));return await this.db.transaction(o),n.length}async listExercises(n){let t=n?.includeDeleted?"":"WHERE deleted = 0";return(await this.db.fetchAll(`SELECT * FROM custom_exercises ${t} ORDER BY body_part ASC, chinese_name ASC, id ASC`)).map(Va)}async getById(n){let t=await this.db.fetchOne("SELECT * FROM custom_exercises WHERE id = ?",[n]);return t?Va(t):null}async getBySyncId(n){let t=await this.db.fetchOne("SELECT * FROM custom_exercises WHERE sync_id = ?",[n]);return t?Va(t):null}async findByName(n){let t=n.trim().toLowerCase();return t?(await this.listExercises()).find(o=>o.chineseName.trim().toLowerCase()===t||o.englishName.trim().toLowerCase()===t)??null:null}async saveExercise(n){let t=Ie(),r=n.id!=null?await this.getById(n.id):n.syncId?await this.getBySyncId(n.syncId):null,o=r?.syncId||n.syncId||Vt(),i=n.chineseName.trim(),a=(n.englishName??r?.englishName??"").trim(),d=n.bodyPart.trim(),g=(n.equipment??r?.equipment??"").trim(),s=(n.primaryMuscles??r?.primaryMuscles??"").trim(),u=(n.description??r?.description??"").trim(),l=n.imagePaths??r?.imagePaths??[],f=n.isCustom??r?.isCustom??!0;r?await this.db.execute(`UPDATE custom_exercises
         SET remote_id = ?, chinese_name = ?, english_name = ?, body_part = ?,
             equipment = ?, primary_muscles = ?, description = ?, image_paths_json = ?,
             is_custom = ?, sync_status = 'pending', deleted = 0, updated_at = ?
         WHERE id = ?`,[n.remoteId??r.remoteId,i,a,d,g,s,u,JSON.stringify(l),Wn(f),t,r.id]):await this.db.execute(`INSERT INTO custom_exercises
          (sync_id, remote_id, chinese_name, english_name, body_part, equipment, primary_muscles,
           description, image_paths_json, is_custom, sync_status, deleted, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)`,[o,n.remoteId??null,i,a,d,g,s,u,JSON.stringify(l),Wn(f),t,t]);let p=await this.getBySyncId(o);if(!p)throw new Error("Failed to read back saved exercise");return p}async deleteExercise(n){let t=Ie();await this.db.execute("UPDATE custom_exercises SET deleted = 1, sync_status = 'pending', updated_at = ? WHERE id = ?",[t,n])}resolveImagePath(n,t){let r=n.trim();if(!r)return"";let o=Math.max(r.lastIndexOf("/"),r.lastIndexOf("\\")),i=o>=0?r.slice(o+1):r;return`${t.endsWith("/")?t.slice(0,-1):t}/${i}`}};function Ju(e){return $e(e.recordMode)==="free"?0:(Number(e.weight)||0)*(Number(e.reps)||0)}function Gu(e,n,t=1){let r=new Date(n*1e3);switch(r.setHours(0,0,0,0),e){case"day":return Math.floor(r.getTime()/1e3);case"week":{let o=r.getDay(),a=((o===0?7:o)-t+7)%7;return r.setDate(r.getDate()-a),Math.floor(r.getTime()/1e3)}case"month":return r.setDate(1),Math.floor(r.getTime()/1e3);case"year":return r.setMonth(0,1),Math.floor(r.getTime()/1e3)}}function kl(e,n){let t=n.filter(i=>$e(i.recordMode)!=="free"),r=t.reduce((i,a)=>i+Ju(a),0),o=e.reduce((i,a)=>a.endedAt==null||a.endedAt<a.startedAt?i:i+(a.endedAt-a.startedAt),0);return{sessionCount:e.length,setCount:t.length,totalVolume:r,durationSeconds:o,freeRecordCount:n.length-t.length}}function Tl(e){let n=new Map;for(let t of e){if(!t.sets&&!t.free&&t.endedAt!=null)continue;let r=new Date(t.startedAt*1e3),o=En(t.startedAt),i=n.get(o);i||(i={dateKey:o,year:r.getFullYear(),month:r.getMonth()+1,day:r.getDate(),sessionCount:0,setCount:0,freeRecordCount:0,totalVolume:0,durationSeconds:0,mood:null,dayNames:[],notes:[],userNotes:[],incomplete:!1},n.set(o,i)),i.sessionCount+=1,i.setCount+=t.sets,i.freeRecordCount+=t.free,i.totalVolume+=t.volume,t.endedAt!=null&&t.endedAt>=t.startedAt&&(i.durationSeconds+=t.endedAt-t.startedAt);let a=zo(t.mood);a&&(i.mood=a);let d=t.dayName.trim();d&&!i.dayNames.includes(d)&&i.dayNames.push(d);let g=t.note.trim();if(g){i.notes.push(g);let s=vl(g);s&&i.userNotes.push(s),g.includes("未完成训练计划")&&(i.incomplete=!0)}}return n}function wl(e,n,t=1){let r={day:0,week:0,month:0,year:0},o=Object.keys(r),i=o.map(g=>En(Gu(g,n,t))),a=null,d=0;for(let[g,s]of e)!s.setCount&&!s.freeRecordCount||((!a||g<a)&&(a=g),d++,o.forEach((u,l)=>{g>=i[l]&&(r[u]+=s.totalVolume)}));return{firstWorkoutDayKey:a,totalWorkoutDays:d,volumeByRange:r}}function Qi(e){return!Number.isFinite(e)||e===0?"0":Math.abs(e-Math.round(e))<.001?Math.round(e).toLocaleString("en-US"):e.toFixed(1)}function Uo(e){let n=Math.max(0,Math.floor(e)),t=Math.floor(n/3600),r=Math.floor(n%3600/60),o=n%60;return t>0?`${t}:${String(r).padStart(2,"0")}:${String(o).padStart(2,"0")}`:`${r}:${String(o).padStart(2,"0")}`}function Ka(e){return{id:Number(e.id),syncId:String(e.sync_id??""),remoteId:e.remote_id==null?null:Number(e.remote_id),name:String(e.name??""),totalWeeks:Number(e.total_weeks??4),daysPerWeek:Number(e.days_per_week??4),archived:jn(e.archived),completedWeeks:ro(e.completed_weeks_json,[]),syncStatus:String(e.sync_status??"pending"),deleted:jn(e.deleted),createdAt:Number(e.created_at??0),updatedAt:Number(e.updated_at??0)}}var Ui="SELECT MAX(id) FROM local_training_days GROUP BY routine_id, week, day";function Xi(e){let n=$e(e.recordMode);return{exerciseName:String(e.exerciseName??e.name??"").trim(),exerciseId:e.exerciseId??null,exerciseSyncId:e.exerciseSyncId??null,targetSets:Gt(n,e.targetSets),targetReps:n==="free"?null:e.targetReps??null,targetWeight:e.targetWeight??null,targetDurationSeconds:n==="free"?e.targetDurationSeconds??0:null,restSeconds:e.restSeconds??e.targetRestSeconds??null,recordMode:n,note:e.note??""}}function qa(e){let n=ro(e.actions_json,[]);return{id:Number(e.id),syncId:String(e.sync_id??""),remoteId:e.remote_id==null?null:Number(e.remote_id),routineId:Number(e.routine_id),week:Number(e.week),day:Number(e.day),name:String(e.name??""),actions:n.map(Xi),syncStatus:String(e.sync_status??"pending"),updatedAt:Number(e.updated_at??0)}}function Yo(e){let n=ro(e.actions_snapshot_json,[]);return{id:Number(e.id),syncId:String(e.sync_id??""),remoteId:e.remote_id==null?null:Number(e.remote_id),routineId:Number(e.routine_id),dayId:e.day_id==null?null:Number(e.day_id),routineNameSnapshot:String(e.routine_name_snapshot??""),routineSyncIdSnapshot:String(e.routine_sync_id_snapshot??""),dayNameSnapshot:String(e.day_name_snapshot??""),dayWeekSnapshot:e.day_week_snapshot==null?null:Number(e.day_week_snapshot),dayIndexSnapshot:e.day_index_snapshot==null?null:Number(e.day_index_snapshot),daySyncIdSnapshot:String(e.day_sync_id_snapshot??""),actionsSnapshot:n.map(Xi),actionsCustomized:jn(e.actions_customized),startedAt:Number(e.started_at??0),endedAt:e.ended_at==null?null:Number(e.ended_at),note:String(e.note??""),mood:zo(e.mood),syncStatus:String(e.sync_status??"pending"),updatedAt:Number(e.updated_at??0)}}function Yi(e){return{id:Number(e.id),syncId:String(e.sync_id??""),remoteId:e.remote_id==null?null:Number(e.remote_id),sessionId:Number(e.session_id),routineId:Number(e.routine_id),dayId:e.day_id==null?null:Number(e.day_id),exerciseName:String(e.exercise_name??""),actionIndex:Number(e.action_index??-1),setIndex:Number(e.set_index??1),weight:Number(e.weight??0),reps:Number(e.reps??0),rir:e.rir==null?null:Number(e.rir),durationSeconds:Number(e.duration_seconds??0),actualWeight:e.actual_weight==null?null:Number(e.actual_weight),actualReps:e.actual_reps==null?null:Number(e.actual_reps),actualDurationSeconds:e.actual_duration_seconds==null?null:Number(e.actual_duration_seconds),restSeconds:e.rest_seconds==null?null:Number(e.rest_seconds),hasActualValues:jn(e.has_actual_values),recordMode:$e(e.record_mode),note:String(e.note??""),noteEdited:jn(e.note_edited),syncStatus:String(e.sync_status??"pending"),createdAt:Number(e.created_at??0)}}function Vu(e){return{id:Number(e.id),sessionId:Number(e.session_id),actionIndex:Number(e.action_index),setIndex:Number(e.set_index),weightText:String(e.weight_text??""),repsText:String(e.reps_text??""),durationText:String(e.duration_text??""),restText:String(e.rest_text??""),noteText:String(e.note_text??""),noteEdited:jn(e.note_edited),updatedAt:Number(e.updated_at??0)}}var Xo=class{db;getDeviceId;constructor(n,t=()=>"local-device"){this.db=n,this.getDeviceId=t}queueStep(n,t,r,o,i,a){return{sql:`INSERT INTO local_sync_queue
        (event_id, device_id, entity_type, entity_id, entity_sync_id, action, payload, status, attempts, created_at, updated_at)
        VALUES (?, ?, ?, (${t}), ?, ?, ?, 'pending', 0, ?, ?)`,args:[Vt(),this.getDeviceId(),n,`${n}:${r}`,o,JSON.stringify(i),a,a]}}async listRoutines(n){let t=[];n?.includeDeleted||t.push("deleted = 0"),n?.includeArchived===!1&&t.push("archived = 0");let r=t.length>0?`WHERE ${t.join(" AND ")}`:"";return(await this.db.fetchAll(`SELECT *, (SELECT count(*) FROM local_training_days d
         WHERE d.routine_id = local_routines.id AND d.id IN (${Ui}) AND json_array_length(d.actions_json) > 0) AS scheduled_days
       FROM local_routines ${r} ORDER BY archived ASC, updated_at DESC, id DESC`)).map(i=>({...Ka(i),scheduledDays:Number(i.scheduled_days)}))}async getRoutine(n){let t=await this.db.fetchOne("SELECT * FROM local_routines WHERE id = ?",[n]);return t?Ka(t):null}async getRoutineBySyncId(n){let t=await this.db.fetchOne("SELECT * FROM local_routines WHERE sync_id = ?",[n]);return t?Ka(t):null}async listDaysForRoutine(n){return(await this.db.fetchAll(`SELECT * FROM local_training_days WHERE routine_id = ? AND id IN (${Ui}) ORDER BY week, day`,[n])).map(qa)}async getTrainingDay(n){let t=await this.db.fetchOne("SELECT * FROM local_training_days WHERE id = ?",[n]);return t?qa(t):null}async saveRoutine(n){let t=Ie(),r=Math.max(1,Math.floor(n.totalWeeks??4)),o=Math.max(1,Math.floor(n.daysPerWeek??4)),i=n.archived??!1,a=[...new Set(n.completedWeeks??[])].sort((f,p)=>f-p),d=n.id!=null?await this.getRoutine(n.id):n.syncId?await this.getRoutineBySyncId(n.syncId):null,g=d?.syncId||n.syncId||Vt(),s=[];if(d?s.push({sql:`UPDATE local_routines
          SET name = ?, total_weeks = ?, days_per_week = ?, archived = ?, completed_weeks_json = ?,
              sync_status = 'pending', deleted = 0, updated_at = ?
          WHERE id = ?`,args:[n.name.trim(),r,o,Wn(i),JSON.stringify(a),t,d.id]}):s.push({sql:`INSERT INTO local_routines
          (sync_id, name, total_weeks, days_per_week, archived, completed_weeks_json, sync_status, deleted, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)`,args:[g,n.name.trim(),r,o,Wn(i),JSON.stringify(a),t,t]}),n.days)for(let f of n.days){let p=JSON.stringify(f.actions.map(Xi)),h=f.syncId||Vt(),m=`SELECT id FROM local_routines WHERE sync_id = '${g.replace(/'/g,"''")}'`;s.push({sql:`UPDATE local_training_days
            SET name = ?, actions_json = ?, sync_status = 'pending', updated_at = ?
            WHERE routine_id = (${m}) AND week = ? AND day = ?`,args:[f.name.trim(),p,t,f.week,f.day]}),s.push({sql:`INSERT INTO local_training_days
            (sync_id, routine_id, week, day, name, actions_json, sync_status, updated_at)
            SELECT ?, (${m}), ?, ?, ?, ?, 'pending', ?
            WHERE NOT EXISTS (
              SELECT 1 FROM local_training_days
              WHERE routine_id = (${m}) AND week = ? AND day = ?
            )`,args:[h,f.week,f.day,f.name.trim(),p,t,f.week,f.day]})}let u=`SELECT id FROM local_routines WHERE sync_id = '${g.replace(/'/g,"''")}'`;s.push(this.queueStep("routine",u,g,"upsert",{syncId:g,name:n.name.trim(),totalWeeks:r,daysPerWeek:o,archived:i,completedWeeks:a,deleted:!1,updatedAt:t},t)),await this.db.transaction(s);let l=await this.getRoutineBySyncId(g);if(!l)throw new Error("Failed to read back saved routine");return l}async saveTrainingDay(n,t,r,o,i){let a=Ie(),d=i.map(Xi),g=JSON.stringify(d),s=await this.db.fetchOne(`SELECT * FROM local_training_days WHERE routine_id = ? AND week = ? AND day = ? AND id IN (${Ui})`,[n,t,r]),u=await this.getRoutine(n);if(!u)throw new Error(`Routine ${n} not found`);let l=[];s?l.push({sql:"UPDATE local_training_days SET name = ?, actions_json = ?, sync_status = 'pending', updated_at = ? WHERE id = ?",args:[o.trim(),g,a,Number(s.id)]}):l.push({sql:`INSERT INTO local_training_days (sync_id, routine_id, week, day, name, actions_json, sync_status, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,args:[Vt(),n,t,r,o.trim(),g,a]}),l.push({sql:"UPDATE local_routines SET updated_at = ?, sync_status = 'pending' WHERE id = ?",args:[a,n]}),l.push(this.queueStep("routine",`SELECT ${n}`,u.syncId,"upsert",{syncId:u.syncId,updatedAt:a},a)),await this.db.transaction(l);let f=await this.db.fetchOne(`SELECT * FROM local_training_days WHERE routine_id = ? AND week = ? AND day = ? AND id IN (${Ui})`,[n,t,r]);if(!f)throw new Error("Failed to read back training day");return qa(f)}async setRoutineArchived(n,t){let r=await this.getRoutine(n);if(!r)return;let o=Ie();await this.db.transaction([{sql:"UPDATE local_routines SET archived = ?, sync_status = 'pending', updated_at = ? WHERE id = ?",args:[Wn(t),o,n]},this.queueStep("routine",`SELECT ${n}`,r.syncId,"upsert",{syncId:r.syncId,archived:t,updatedAt:o},o)])}async toggleRoutineWeekCompleted(n,t){let r=await this.getRoutine(n);if(!r)return[];let o=new Set(r.completedWeeks);o.has(t)?o.delete(t):o.add(t);let i=[...o].sort((d,g)=>d-g),a=Ie();return await this.db.transaction([{sql:"UPDATE local_routines SET completed_weeks_json = ?, sync_status = 'pending', updated_at = ? WHERE id = ?",args:[JSON.stringify(i),a,n]},this.queueStep("routine",`SELECT ${n}`,r.syncId,"upsert",{syncId:r.syncId,completedWeeks:i,updatedAt:a},a)]),i}async deleteRoutine(n){let t=await this.getRoutine(n);if(!t)return;let r=Ie();await this.db.transaction([{sql:"UPDATE local_routines SET deleted = 1, sync_status = 'pending', updated_at = ? WHERE id = ?",args:[r,n]},this.queueStep("routine",`SELECT ${n}`,t.syncId,"delete",{syncId:t.syncId,deleted:!0,updatedAt:r},r)])}async startSessionFromDay(n,t){let r=await this.getRoutine(n);if(!r)throw new Error(`Routine ${n} not found`);let o=await this.getTrainingDay(t);if(!o)throw new Error(`TrainingDay ${t} not found`);let i=Ie(),a=Vt();await this.db.transaction([{sql:`INSERT INTO local_workout_sessions
          (sync_id, routine_id, day_id, routine_name_snapshot, routine_sync_id_snapshot,
           day_name_snapshot, day_week_snapshot, day_index_snapshot, day_sync_id_snapshot,
           actions_snapshot_json, actions_customized, started_at, ended_at, note, mood, sync_status, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL, '', '', 'pending', ?)`,args:[a,r.id,o.id,r.name,r.syncId,o.name,o.week,o.day,o.syncId,JSON.stringify(o.actions),i,i]},this.queueStep("workout_session",`SELECT id FROM local_workout_sessions WHERE sync_id = '${a}'`,a,"upsert",{syncId:a,routineSyncId:r.syncId,daySyncId:o.syncId,routineNameSnapshot:r.name,dayNameSnapshot:o.name,startedAt:i,updatedAt:i},i)]);let d=await this.db.fetchOne("SELECT * FROM local_workout_sessions WHERE sync_id = ?",[a]);if(!d)throw new Error("Failed to read back created session");return Yo(d)}async getSession(n){let t=await this.db.fetchOne("SELECT * FROM local_workout_sessions WHERE id = ?",[n]);return t?Yo(t):null}async getSessionWithLogs(n){let t=await this.getSession(n);if(!t)return null;let r=await this.getLogsForSession(n),o=await this.getDraftsForSession(n);return{session:t,logs:r,drafts:o}}async getLogsForSession(n){return(await this.db.fetchAll(`SELECT * FROM local_workout_logs
       WHERE session_id = ?
       ORDER BY created_at ASC, id ASC, set_index ASC`,[n])).map(Yi)}async getDraftsForSession(n){return(await this.db.fetchAll(`SELECT * FROM local_workout_set_drafts
       WHERE session_id = ?
       ORDER BY action_index ASC, set_index ASC`,[n])).map(Vu)}async findResumableSession(){let n=Ie(),t=await this.db.fetchOne(`SELECT s.* FROM local_workout_sessions s
       WHERE s.ended_at IS NULL AND s.started_at BETWEEN ? AND ?
         AND CASE WHEN json_valid(s.actions_snapshot_json) THEN json_array_length(s.actions_snapshot_json) > 0 ELSE 0 END
         AND (
         EXISTS (SELECT 1 FROM local_workout_logs WHERE session_id = s.id) OR
         EXISTS (SELECT 1 FROM local_workout_set_drafts WHERE session_id = s.id)
       )
       ORDER BY s.started_at DESC, s.id DESC LIMIT 1`,[n-1440*60,n]);if(!t)return null;let r=Yo(t),o=await this.getLogsForSession(r.id),i=await this.getDraftsForSession(r.id);return{session:r,logs:o,drafts:i}}async upsertSetDraft(n){let t=this.draftStep(n);await this.db.execute(t.sql,t.args)}draftStep(n){return{sql:`INSERT INTO local_workout_set_drafts
        (session_id, action_index, set_index, weight_text, reps_text, duration_text, rest_text, note_text, note_edited, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (session_id, action_index, set_index)
       DO UPDATE SET
         weight_text = excluded.weight_text,
         reps_text = excluded.reps_text,
         duration_text = excluded.duration_text,
         rest_text = excluded.rest_text,
         note_text = excluded.note_text,
         note_edited = excluded.note_edited,
         updated_at = excluded.updated_at`,args:[n.sessionId,n.actionIndex,n.setIndex,n.weightText,n.repsText,n.durationText,n.restText,n.noteText,Wn(n.noteEdited),Ie()]}}async deleteSetDraft(n,t,r){await this.db.execute("DELETE FROM local_workout_set_drafts WHERE session_id = ? AND action_index = ? AND set_index = ?",[n,t,r])}async deleteDraftsForAction(n,t){await this.db.execute("DELETE FROM local_workout_set_drafts WHERE session_id = ? AND action_index = ?",[n,t])}async saveSetLog(n,t){let r=await this.db.fetchOne(`SELECT * FROM local_workout_logs
       WHERE session_id = ? AND action_index = ? AND set_index = ?
       ORDER BY id DESC LIMIT 1`,[n.sessionId,n.actionIndex,n.setIndex]),o=t&&!r?await this.restUpdateSteps(t.logId,t.seconds):[];return this.writeSetLog(n,r,!0,o)}completedNoteSteps(n,t,r){let o=n.syncId||Vt();return{steps:[this.draftStep(t),{sql:`UPDATE local_workout_logs SET note = ?, note_edited = 1, sync_id = ?, sync_status = 'pending'
              WHERE id = ? AND session_id = ?`,args:[t.noteText,o,n.id,t.sessionId]},{sql:"UPDATE local_workout_sessions SET updated_at = ?, sync_status = 'pending' WHERE id = ?",args:[r,t.sessionId]},this.queueStep("workout_log",`SELECT ${Number(n.id)}`,o,"upsert",{...n,syncId:o,note:t.noteText,noteEdited:!0,updatedAt:r},r)],apply:()=>Object.assign(n,{syncId:o,note:t.noteText,noteEdited:!0})}}async saveCompletedNote(n,t){let r=this.completedNoteSteps(n,t,Ie());await this.db.transaction(r.steps),r.apply()}async updateSetLog(n,t){let r=await this.db.fetchOne("SELECT * FROM local_workout_logs WHERE id = ?",[n]);if(!r)throw new Error(`Workout log ${n} not found`);return this.writeSetLog({...Yi(r),...t},r,!1)}async writeSetLog(n,t,r,o=[]){let i=this.appendLogSteps(n,t,r,o);await this.db.transaction(o);let a=t?await this.db.fetchOne("SELECT * FROM local_workout_logs WHERE id = ?",[Number(t.id)]):await this.db.fetchOne("SELECT * FROM local_workout_logs WHERE sync_id = ?",[i]);if(!a)throw new Error("Failed to read back saved log");return Yi(a)}appendLogSteps(n,t,r,o,i){let a=Ie(),d=t?String(t.sync_id||Vt()):Vt(),g=$e(n.recordMode);return t?o.push({sql:`UPDATE local_workout_logs
          SET exercise_name = ?, weight = ?, reps = ?, rir = ?, duration_seconds = ?,
              actual_weight = ?, actual_reps = ?, actual_duration_seconds = ?,
              rest_seconds = ?, has_actual_values = 1, record_mode = ?,
              note = ?, note_edited = ?, sync_status = 'pending', sync_id = ?
          WHERE id = ?`,args:[n.exerciseName,n.weight,n.reps,n.rir??null,n.durationSeconds,n.actualWeight,n.actualReps,n.actualDurationSeconds,n.restSeconds,g,n.note,Wn(n.noteEdited),d,Number(t.id)]}):o.push({sql:`INSERT INTO local_workout_logs
          (sync_id, session_id, routine_id, day_id, exercise_name, action_index, set_index,
           weight, reps, rir, duration_seconds, actual_weight, actual_reps, actual_duration_seconds,
           rest_seconds, has_actual_values, record_mode, note, note_edited, sync_status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'pending', ?)`,args:[d,n.sessionId,n.routineId,n.dayId,n.exerciseName,n.actionIndex,n.setIndex,n.weight,n.reps,n.rir??null,n.durationSeconds,n.actualWeight,n.actualReps,n.actualDurationSeconds,n.restSeconds,g,n.note,Wn(n.noteEdited),i??a]}),r&&o.push({sql:"DELETE FROM local_workout_set_drafts WHERE session_id = ? AND action_index = ? AND set_index = ?",args:[n.sessionId,n.actionIndex,n.setIndex]}),o.push({sql:"UPDATE local_workout_sessions SET updated_at = ?, sync_status = 'pending' WHERE id = ?",args:[a,n.sessionId]}),o.push(this.queueStep("workout_log",t?`SELECT id FROM local_workout_logs WHERE id = ${Number(t.id)}`:`SELECT id FROM local_workout_logs WHERE sync_id = '${d.replace(/'/g,"''")}'`,d,"upsert",{syncId:d,sessionId:n.sessionId,actionIndex:n.actionIndex,setIndex:n.setIndex,exerciseName:n.exerciseName,recordMode:g,weight:n.weight,reps:n.reps,durationSeconds:n.durationSeconds,restSeconds:n.restSeconds,note:n.note,noteEdited:n.noteEdited,updatedAt:a},a)),d}async saveHistory(n){let t=[];for(let{sessionId:r,meta:o,logs:i}of n){let a=await this.getSession(r);if(a?.endedAt==null)throw new Error("Session missing or still active");if(o&&t.push(...this.metaSteps(a,o)),!i.length)continue;let d=await this.getLogsForSession(r),g=d.reduce((s,u)=>Math.max(s,u.actionIndex+1),a.actionsSnapshot.length);for(let s of i)if(s.id>0){let u=d.find(l=>l.id===s.id);if(!u||u.syncId!==s.syncId)throw new Error("Workout log changed");this.appendLogSteps(s,{id:u.id,sync_id:u.syncId},!1,t)}else{let u={...s,sessionId:r,routineId:a.routineId,dayId:a.dayId,actionIndex:g++,setIndex:1};this.appendLogSteps(u,null,!1,t,o?.startedAt??a.startedAt)}}t.length&&await this.db.transaction(t)}async undoSetLog(n){let{sessionId:t,actionIndex:r,setIndex:o}=n,i=await this.db.fetchOne(`SELECT * FROM local_workout_logs
       WHERE session_id = ? AND action_index = ? AND set_index = ?
       LIMIT 1`,[t,r,o]);if(!i)throw new Error("Workout log not found");let a=Ie(),d=String(i.sync_id||""),g=[this.draftStep(n),{sql:"DELETE FROM local_workout_logs WHERE id = ?",args:[Number(i.id)]},{sql:"UPDATE local_workout_sessions SET updated_at = ?, sync_status = 'pending' WHERE id = ?",args:[a,t]}];d&&g.push(this.queueStep("workout_log",`SELECT ${Number(i.id)}`,d,"delete",{syncId:d,deleted:!0,updatedAt:a},a)),await this.db.transaction(g)}async updateLogRestSeconds(n,t){let r=await this.restUpdateSteps(n,t);r.length&&await this.db.transaction(r)}async restUpdateSteps(n,t){let r=await this.db.fetchOne("SELECT * FROM local_workout_logs WHERE id = ?",[n]);if(!r||r.rest_seconds===t)return[];let o=Ie(),i=String(r.sync_id||""),a=[{sql:"UPDATE local_workout_logs SET rest_seconds = ?, sync_status = 'pending' WHERE id = ?",args:[t,n]}];return i&&a.push(this.queueStep("workout_log",`SELECT ${n}`,i,"upsert",{syncId:i,restSeconds:t,updatedAt:o},o)),a}async updateSessionActionsSnapshot(n,t,r){let o=await this.getSession(n);if(!o||o.endedAt!=null)throw new Error("Workout session is no longer active");let i=Ie();await this.db.transaction([{sql:`UPDATE local_workout_sessions
          SET actions_snapshot_json = ?, actions_customized = 1, sync_status = 'pending', updated_at = ?
          WHERE id = ?`,args:[JSON.stringify(t),i,n]},{sql:"DELETE FROM local_workout_set_drafts WHERE session_id = ? AND action_index = ?",args:[n,r]},this.queueStep("workout_session",`SELECT ${n}`,o.syncId,"upsert",{syncId:o.syncId,actionsCustomized:!0,actionsSnapshot:t,updatedAt:i},i)])}async finishSession(n,t={},r=[]){let o=await this.getSession(n);if(!o)return;let i=Ie(),a=t.endedAt??i,d=t.note!==void 0?t.note:o.note,g=t.mood!==void 0?t.mood??"":o.mood??"",s=r.map(({log:u,draft:l})=>this.completedNoteSteps(u,l,i));await this.db.transaction([...s.flatMap(u=>u.steps),{sql:`UPDATE local_workout_sessions
          SET ended_at = ?, note = ?, mood = ?, sync_status = 'pending', updated_at = ?
          WHERE id = ?`,args:[a,d,g,i,n]},this.queueStep("workout_session",`SELECT ${n}`,o.syncId,"upsert",{syncId:o.syncId,endedAt:a,note:d,mood:g,updatedAt:i},i)]);for(let u of s)u.apply()}async updateSessionMeta(n,t){let r=await this.getSession(n);r&&await this.db.transaction(this.metaSteps(r,t))}metaSteps(n,t){let r=n.id,o=Ie(),i=t.startedAt??n.startedAt,a=t.endedAt!==void 0?t.endedAt:n.endedAt,d=t.note!==void 0?t.note:n.note,g=t.mood!==void 0?t.mood??"":n.mood??"";return[{sql:`UPDATE local_workout_sessions
          SET started_at = ?, ended_at = ?, note = ?, mood = ?, sync_status = 'pending', updated_at = ?
          WHERE id = ?`,args:[i,a,d,g,o,r]},this.queueStep("workout_session",`SELECT ${r}`,n.syncId,"upsert",{syncId:n.syncId,startedAt:i,endedAt:a,note:d,mood:g,updatedAt:o},o)]}async deleteSession(n){let t=await this.getSession(n);if(!t)return;let r=await this.getLogsForSession(n),o=Ie(),i=[{sql:"DELETE FROM local_workout_set_drafts WHERE session_id = ?",args:[n]},{sql:"DELETE FROM local_workout_logs WHERE session_id = ?",args:[n]},{sql:"DELETE FROM local_workout_sessions WHERE id = ?",args:[n]}];for(let a of r)a.syncId&&i.push(this.queueStep("workout_log",`SELECT ${a.id}`,a.syncId,"delete",{syncId:a.syncId,deleted:!0,updatedAt:o},o));i.push(this.queueStep("workout_session",`SELECT ${n}`,t.syncId,"delete",{syncId:t.syncId,deleted:!0,updatedAt:o},o)),await this.db.transaction(i)}async listSessionsInRange(n,t){return(await this.db.fetchAll(`SELECT * FROM local_workout_sessions
       WHERE started_at >= ? AND started_at <= ?
       ORDER BY started_at ASC, id ASC`,[n,t])).map(Yo)}async listSessionsForDate(n){let[t,r,o]=n.split("-").map(Number),i=Math.floor(new Date(t,r-1,o,0,0,0,0).getTime()/1e3),a=Math.floor(new Date(t,r-1,o,23,59,59,999).getTime()/1e3),d=await this.listSessionsInRange(i,a),g=[];for(let s of d){if(En(s.startedAt)!==n)continue;let u=await this.getLogsForSession(s.id),l=await this.getDraftsForSession(s.id);g.push({session:s,logs:u,drafts:l})}return g}async listAllSessionsWithLogs(){let t=(await this.db.fetchAll("SELECT * FROM local_workout_sessions ORDER BY started_at DESC, id DESC")).map(Yo),r=[];for(let o of t){let i=await this.getLogsForSession(o.id),a=await this.getDraftsForSession(o.id);r.push({session:o,logs:i,drafts:a})}return r}async getStats(n,t){let r=await this.listSessionsInRange(n,t),o=await this.db.fetchAll("SELECT * FROM local_workout_logs WHERE created_at >= ? AND created_at <= ?",[n,t]);return kl(r,o.map(Yi))}async getMonthRecords(n,t){let r=new Date(n,t-1,1).getTime()/1e3,o=new Date(n,t,1).getTime()/1e3-1;return this.getDailyRecords(r,o)}async latestMood(n){let t=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1),r=await this.db.fetchOne(`SELECT mood FROM local_workout_sessions s WHERE started_at < ?
       AND mood IN (${zr.map(()=>"?").join(",")})
       AND (ended_at IS NULL OR EXISTS (SELECT 1 FROM local_workout_logs WHERE session_id=s.id))
       ORDER BY started_at DESC, id DESC LIMIT 1`,[t.getTime()/1e3,...zr]);return zo(r?.mood)}async getDailyRecords(n,t){let r=await this.db.fetchAll(`SELECT s.started_at AS startedAt, s.ended_at AS endedAt, s.mood, s.note,
              COALESCE(NULLIF(TRIM(s.day_name_snapshot), ''), d.name, '') AS dayName,
              COUNT(l.id) - COUNT(CASE WHEN l.record_mode='free' THEN 1 END) AS sets,
              COUNT(CASE WHEN l.record_mode='free' THEN 1 END) AS free,
              TOTAL(CASE WHEN l.record_mode='free' THEN 0 ELSE l.weight*l.reps END) AS volume
       FROM local_workout_sessions s
       LEFT JOIN local_training_days d ON d.id=s.day_id
       LEFT JOIN local_workout_logs l ON l.session_id=s.id
       WHERE s.started_at BETWEEN ? AND ?
       GROUP BY s.id ORDER BY s.started_at, s.id`,[n,t]);return Tl(r)}async getProfileSummary(n,t=1){return wl(await this.getDailyRecords(0,n+86400),n,t)}async listPendingSyncEvents(n=50){return this.db.fetchAll("SELECT * FROM local_sync_queue WHERE status = 'pending' ORDER BY id ASC LIMIT ?",[n])}async countPendingSyncEvents(){let n=await this.db.fetchOne("SELECT COUNT(*) AS cnt FROM local_sync_queue WHERE status = 'pending'");return Number(n?.cnt??0)}async markSyncEventsSynced(n,t){if(n.length===0)return;let r=Ie(),o=n.map(i=>({sql:`UPDATE local_sync_queue
        SET status = 'synced', server_seq = COALESCE(?, server_seq), updated_at = ?
        WHERE event_id = ?`,args:[t??null,r,i]}));await this.db.transaction(o)}async hasAnyVisibleData(){let n=await this.db.fetchOne("SELECT COUNT(*) AS cnt FROM local_routines WHERE deleted = 0"),t=await this.db.fetchOne("SELECT COUNT(*) AS cnt FROM local_workout_sessions"),r=await this.db.fetchOne("SELECT COUNT(*) AS cnt FROM local_workout_logs");return Number(n?.cnt??0)>0||Number(t?.cnt??0)>0||Number(r?.cnt??0)>0}};var ji={zh:{appName:"有思",tabHome:"首页",tabPlan:"训练计划",tabExercises:"动作库",tabProfile:"我的",commonCancel:"取消",commonDelete:"删除",commonEdit:"编辑",commonSave:"保存",commonAdd:"添加",commonRestore:"恢复",commonUnknownError:"未知错误",language:"语言",languageSystem:"跟随系统",aboutYours:"关于有思（Yours）",planTitle:"训练计划",planCreate:"新建",planNewName:"新训练计划",planActive:"使用中",planArchived:"已归档",planArchive:"归档",planRestoreActive:"恢复使用",planNoActive:"还没有训练计划。",planNoArchived:"还没有已归档的训练计划。",planCount:"共 {count} 个计划 · 本地优先",planDeleteTitle:"删除训练计划",planDeleteMessage:"确定要删除「{name}」吗？此操作会先在本地生效，并进入待同步队列。",planLocalSaveFailed:"本地训练计划保存失败：{error}",planDaySelection:"训练日选择",planSummary:"{weeks} 周 · 每周 {days} 天",planScheduledDays:"{summary} · 已编排 {count} 个训练日",planWeek:"第 {week} 周",planMarkWeekComplete:"标记为已完成",planUnmarkWeekComplete:"取消完成标记",planNoActions:"当天未安排动作，点击添加",planRestoreArchivedTitle:"恢复使用这份计划？",planRestoreArchivedMessage:"已归档计划需要先恢复为使用中，才能开始训练。",planDatabaseInitFailed:"本地训练数据库初始化失败：{error}",planEditTitle:"编辑训练计划",planName:"计划名称",planCycle:"训练周期",planWeeksSuffix:" 周  (1–12)",planDaysPerWeek:"每周训练日",planDaysSuffix:" 天  (1–7)",planArrangement:"动作安排",planDayTitle:"第 {week} 周 · D{day}",planDayName:"训练日名称",planAddExercise:"添加动作",planActionList:"动作列表 ({count})",planNoExerciseHint:"还没有动作。点击「添加动作」从动作库选择。",planRemove:"移除",planSetSuffix:"组",planRepSuffix:"次",planRest:"休息",planDuration:"持续时间",planWeight:"重量",planNoteHint:"备注：例如 RIR 2；次数范围 6-8；动作节奏慢下放",planAddFromLibrary:"从动作库添加",planSelectedCount:"已选 {count}",planSearchLibrary:"搜索本地动作库",planNoMatchingExercise:"没有找到匹配动作。可以先到动作库页面添加。",planAdded:"已添加",workoutEndTitle:"结束训练？",workoutEndIncomplete:"已记录的训练数据会保留。你可以补充本次训练备注。",workoutEndEmpty:"当前训练还没有保存任何组记录。确认后会直接关闭训练模式。",workoutPostNote:"练后备注",workoutPostNoteHint:"例如：肩部不适，放弃侧平举",workoutEnd:"结束训练",workoutTimer:"训练计时",workoutSummary:"训练总结",workoutElapsed:"用时",workoutRestSeconds:"休息时间 s",workoutRest:"休息时间",workoutWeight:"重量",workoutUnitKg:"kg",workoutUnitSeconds:"s",workoutUndoSet:"撤销当前组记录",workoutComplete:"训练完成",workoutFinishSave:"结束并保存训练",workoutNote:"备注",workoutTrainingNote:"训练备注",workoutSavedBackup:"训练已保存，并已自动备份：{name}",workoutSavedBackupFailed:"训练已保存，但自动备份失败：{error}",workoutSetUndone:"已撤销当前组记录",workoutTimerStartFailed:"训练计时启动失败：{error}",workoutNoActions:"这个训练计划还没有可执行动作。请先编辑计划并补充动作。",workoutUndoLastReturnLog:"撤销最后一组，返回记录页",homeMonthTitle:"{year}年{month}月",homeWeekdays:"一,二,三,四,五,六,日",homeIncomplete:"未完成",homeDefaultRecordName:"训练记录",homeDefaultIncompleteRecordName:"未完成训练",moodGreat:"状态好",moodGood:"正好",moodMeh:"一般",moodTired:"累",moodSore:"不舒服",homeToday:"今天",homeRest:"休息",homeInProgress:"进行中",homeMetricSetsUnit:"组",homeMetricItemsUnit:"项",homeMetricMinutesUnit:"分钟",homeDateMonthDayWeekday:"{month}月{day}日 周{weekday}",homeMoodSemantics:"感受：{mood}",homeTrainedSemantics:"已训练",homeSelectedSemantics:"已选中",homeRecordUpdated:"训练记录已更新",homeSaveFailed:"保存失败：{error}",homeDeleteSessionTitle:"删除本次训练记录？",homeDeleteSessionMessage:"将删除 {time} 的训练记录及其 {count} 组数据。这个操作会进入服务器同步队列。",homeSessionDeleted:"本次训练记录已删除",homeDeleteFailed:"删除失败：{error}",homeWorkoutRecordTitle:"{month}月{day}日训练记录",homeSaving:"保存中...",homeNoSetRecords:"当天还没有可查看的训练组记录。",homeRecordCount:"{count} 组记录",homeStartedAt:"{time} 开始",homeSets:"组数",homeReps:"次数",homeWeightKg:"重量 kg",homeDashboardSettings:"仪表盘设置",homeCalendar:"日历",commonDone:"完成",sharePosterCreate:"生成海报",sharePosterSaving:"正在保存",sharePosterSaveFailed:"保存失败：{error}",sharePosterRenderFailed:"无法生成训练海报图片。",sharePosterPhotoFailed:"选择照片失败：{error}",sharePosterWorkoutName:"训练名称",sharePosterDate:"日期",sharePosterDuration:"总用时",sharePosterExerciseCount:"动作数",sharePosterSetCount:"总组数",sharePosterTotalVolume:"总容量",sharePosterNote:"训练备注",sharePosterBrand:"有思标识",sharePosterBrandPill:"有思",sharePosterExercisesUnit:"动作",sharePosterChangePhoto:"换一张",sharePosterSaveShort:"保存",sharePosterDateLabel:"{year}年{month}月{day}日 周{weekday}",sharePosterMoveTopLeft:"移到左上",sharePosterMoveTopRight:"移到右上",sharePosterMoveBottomLeft:"移到左下",sharePosterMoveBottomRight:"移到右下",sharePosterFreeRecord:"自由",sharePosterBackSemantics:"关闭分享海报",sharePosterSaveSemantics:"保存到照片",sharePosterSavedSemantics:"已保存到照片",sharePosterSaveNeedPhoto:"请先选择背景照片",sharePosterPosterIndex:"{label}海报（{index}/{total}）",sharePosterKindDate:"日历",sharePosterKindMood:"心情",sharePosterKindPhoto:"照片",sharePosterHideElement:"从海报中隐藏",sharePosterRestoreElement:"放回{label}",exerciseLibrary:"动作库",profileTitle:"我的",dataManagement:"数据管理",profileBackupPlaintextWarning:"备份文件包含训练数据，请妥善保存，不要公开分享。",profileICloudSignedOut:"当前设备未登录 iCloud，或 iCloud Drive 未启用。",profileICloudContainerUnavailable:"当前设备没有可用的 iCloud 数据目录。请检查 iCloud Drive 与 App ID 配置。",profileICloudUnsupported:"当前平台不支持 iCloud Drive。",profileICloudUnknown:"iCloud Drive 状态未知。",profileCheckUpdates:"检查更新",serverSync:"服务器同步",notCategorized:"未分类",all:"全部",exerciseAdd:"添加动作",exerciseEmpty:"本地动作库还没有动作。点击右上角「添加」先建立你的精选动作。",exerciseName:"名称",exerciseDescription:"介绍",profileVaultExportSummary:"Yours Vault 已导出：{plans} 个计划、{workouts} 份记录、{exercises} 个动作。",profileVaultExportAndroidSummary:"Yours Vault 已导出：{plans} 个计划、{workouts} 份记录、{exercises} 个动作。公共 Documents 会在后台同步。",profileVaultExportFailed:"Yours Vault 导出失败：{error}",profileVaultImportSummary:"已从 inbox 导入 {plans} 个计划、{exercises} 个动作{skipped}。",profileSkippedFiles:"，跳过 {count} 个文件",profileVaultImportFailed:"Yours Vault 导入失败：{error}",profileVaultImportArchiveFailed:"{count} 个已导入文件未能归档，可能会再次显示",profileVaultImportNoFiles:"未在 {sources} 找到可导入的 inbox 文件。",profileVaultImportSourcesUnavailable:"无法访问：{sources}。",profileBackupCreated:"备份包已创建：{name}",profileBackupShareTimedOut:"备份已创建；请确认所选位置已有文件。",profileBackupFailed:"备份失败：{error}",profileBackupExportedICloud:"备份包已导出到 iCloud Drive：{name}",profileICloudExportFailed:"iCloud Drive 导出失败：{error}",profileServerAddressSaved:"服务器备份地址已保存。",profileServerAddressCleared:"已清空服务器备份地址。",profileConfigureServerFirst:"请先配置服务器备份地址。",profileServerSyncFailed:"服务器同步失败：{error}",profileServerSyncComplete:"服务器同步完成。",profileServerAlreadyLatest:"已是最新，并刷新服务器快照。",profileServerSyncSummary:"已上传 {uploaded} 条变化，拉取 {downloaded} 条服务器事件，应用 {applied} 条。",profileNormalSyncFailedMessage:`普通同步失败：{error}

可以尝试从服务器备份恢复本机。恢复前会自动创建本地安全快照。`,profileRestoreComplete:"恢复完成",profileDatabasePreparing:"数据库刚刚完成恢复，连接正在重新准备。请稍后重试。",profileServerReturnedHtml:"服务器返回了网页页面，请检查地址是否为 Yours 备份服务器。",profileTargetServer:"目标服务器",planRecordModeStandard:"标准记录",planRecordModeFree:"自由记录",workoutRecordMode:"记录方式",workoutReplaceExercise:"替换本次动作",workoutChooseExercise:"选择",workoutExerciseReplaced:"已将「{from}」替换为「{to}」",workoutCompleteFreeRecord:"完成本项",workoutUndoFreeRecord:"撤销本项记录",workoutActivityElapsed:"本项用时",workoutSavedLocal:"训练已保存到本地。",workoutCompletedMixedSummary:"完成 {exercises} 个动作 · {sets} 组 · {freeRecords} 个自由项目",homeActivityRecordCount:"{count} 个活动记录",settingsTitle:"设置",appearanceTitle:"外观",themeLight:"浅色",themeDark:"深色",errorBackupMissing:"备份包不存在。",errorBackupEmpty:"服务器返回的备份包为空。",errorInvalidBackup:"所选文件不是有效的有思备份包。",errorBackupManifestMissing:"备份包缺少 manifest.json，无法确认格式。",errorBackupDatabaseMissing:"备份包缺少必要数据库文件。",errorInvalidServerAddress:"服务器地址格式不正确，请使用 https://example.com 这样的格式。",errorServerTimeout:"网络超时。请检查服务器地址、HTTPS 和当前网络。",errorServerTls:"HTTPS 握手失败。请检查服务器域名、证书和当前网络。",errorServerUnreachable:"无法连接服务器。请检查地址、端口、HTTPS 和反向代理配置。",errorServerInterrupted:"网络请求被中断。请检查服务器地址和当前网络。",errorInvalidServerResponse:"服务器返回格式不正确。请确认地址指向有思自托管同步服务。",errorInvalidServerEvents:"服务器事件接口返回格式不正确。",errorInvalidServerStatus:"服务器状态接口返回格式不正确。",errorNoServerBackup:"没有找到可恢复的备份包。",errorServerOutdated:"自托管同步服务版本过旧。当前协议 v{current}，需要 v{required}。",errorUnappliedServerChanges:"有 {count} 条服务器变化暂时无法应用，建议从服务器备份恢复本机。",errorWorkoutEmptySessionActionRequired:"请先添加动作",backupShareTitle:"导出有思备份包",backupShareSubject:"有思备份包",backupShareText:"这是有思备份包。你可以将它保存到 iCloud Drive、文件 App 或其他位置，需要时再从文件恢复。",yoursVaultName:"Yours Vault",privacyPolicy:"隐私政策",privacyConsentTitle:"有思（Yours）隐私政策",privacyConsentMessage:"有思采用本地优先的数据策略。训练数据默认保存在你的设备上。",privacyPolicyUpdatedAt:"更新日期：2026-07-11",privacyPolicyDataTitle:"我们处理哪些信息",privacyPolicyDataBody:`有思默认不要求注册账号，也不主动收集姓名、手机号、邮箱、定位或通讯录。

你在应用中填写的训练计划、动作、训练记录、重量、次数、时长和备注，仅用于提供训练记录与统计功能。`,privacyPolicyStorageTitle:"训练数据保存在哪里",privacyPolicyStorageBody:`训练计划、动作、训练记录和应用设置默认保存在应用本地存储中。

本机备份包同样保存在应用的本地目录中。你主动执行恢复时，可以通过系统文件选择器读取已有的有思备份包。`,privacyPolicySyncTitle:"网络与同步",privacyPolicySyncBody:`有思不提供或运营用于接收、存储训练数据的服务器，也不会将训练数据发送给有思。

只有在你主动配置并使用自托管同步服务器时，应用才会通过网络向该服务器上传或下载训练数据、同步事件和备份快照。服务器地址、访问令牌及服务器中的数据由你或服务器管理者负责保管。`,privacyPolicyPhotosTitle:"照片权限与分享海报",privacyPolicyPhotosBody:"只有在你主动保存训练分享海报时，有思才会请求系统照片写入权限。应用不会读取你的照片库，也不会在后台上传海报。",privacyPolicyBackupTitle:"数据备份与恢复",privacyPolicyBackupBody:"备份文件可能包含训练计划、动作、记录和备注。恢复前，应用会在本地创建安全快照，以降低误操作造成的数据损失风险。请妥善保管备份文件和自托管服务器凭据。",privacyPolicyDeletionTitle:"数据删除",privacyPolicyDeletionBody:`你可以通过以下方式删除有思中的数据：

• 在应用内删除训练计划、训练记录或自定义动作。
• 卸载有思应用，删除该应用保存在设备本地的数据。
• 删除应用本地目录或其他位置中由你保管的备份文件。

第三方位置中的备份，需要到对应位置删除。`,privacyPolicyChildrenTitle:"儿童隐私",privacyPolicyChildrenBody:"未成年人请在监护人指导下使用训练功能。",privacyPolicyThirdPartyTitle:"第三方服务",privacyPolicyThirdPartyBody:"App Store、AppGallery、GitHub Releases、Cloudflare 等分发或托管平台会按照各自的隐私政策处理访问、下载或必要的服务日志。有思无法控制这些平台独立进行的处理。",privacyPolicyContactTitle:"联系我们",privacyPolicyContactBody:"如对本政策或个人信息处理有疑问，请发送邮件至 mail@yours-app.uk。",privacyPolicyUpdatesTitle:"政策更新",privacyPolicyUpdatesBody:"当功能或数据处理方式发生变化时，我们会更新本政策及更新日期。需要重新取得同意时，应用会再次展示隐私政策确认页。",privacyConsentAgree:"同意并继续",privacyConsentDecline:"不同意并退出",privacyInitializationFailed:"应用初始化失败，请重试。",commonRetry:"重试",workoutRestSkipShort:"跳过",workoutLessRest15:"少休息 15 秒",workoutMoreRest15:"多休息 15 秒",workoutRestDoneToast:"休息结束，该做下一组了",workoutRestBubble:"休息 {time}",workoutRestBubbleOver:"该练了",workoutCompleteSetAction:"完成第 {set} 组",workoutUpdateSetAction:"更新第 {set} 组",workoutSetUpdated:"第 {set} 组已更新",workoutSetOfTotal:"/ {total} 组",workoutScrubberTip:"{exercise} · 第 {set} 组",workoutScrubberSemantic:"组别进度滑块",workoutEditRest:"调整组间休息",workoutEditNote:"编辑备注",workoutAddNote:"添加备注",workoutUnitReps:"次",profileCompanionPrefix:"有思陪你记录了",profileDaysUnit:"天",profileSinceDate:"从 {date} 开始",profileVolumeTitle:"训练量",profileRangeDay:"日",profileRangeWeek:"周",profileRangeMonth:"月",profileRangeYear:"年",navMainTabsLabel:"主导航",profileVolumeRangeLabel:"时间范围",profileSkillsTitle:"有思技能",profileBackedUpAt:"{time} 已备份",settingsAppearanceSystem:"系统",aboutVersionLine:"版本 {version} · 开源 · 本地优先",aboutOpenSourceLocal:"开源 · 本地优先",aboutWebsiteTitle:"官网",aboutGithubTitle:"GitHub",aboutUpdateChecking:"检查中",aboutUpdateLatest:"已是最新",aboutUpdateNewVersion:"有新版本 {version}",aboutUpdateFailed:"检查失败",aboutLinkOpenFailed:"打不开",exerciseSearchOrCreateHint:"搜索或新建",exerciseCreateInline:"新建「{name}」",exerciseUncategorized:"未分类",exerciseHoldToDelete:"按住删除",exerciseDeleteDialogTitle:"删除动作",exerciseDeleteDialogMessage:"确定要删除「{name}」吗？",exerciseBodyPartHint:"部位",exerciseEquipmentHint:"器械",exerciseOptionalLabel:"可选",exerciseDescriptionPlaceholder:"简短说明，比如动作要点",exerciseNamePlaceholder:"动作名称",exerciseAddCustomChip:"其他",dataLastBackupLabel:"上次备份",dataNoBackupYet:"还没有备份",dataBackupAndShare:"备份并分享",dataCreateBackupOnly:"创建备份",dataSaveToICloud:"存到 iCloud",dataICloudAt:"iCloud · {time}",dataICloudSignedOut:"iCloud 未登录",dataICloudUnavailable:"iCloud 不可用",dataBackupPlaintextNote:"备份文件没有加密，别公开分享。",dataBackupAndroidPlaintextNote:"备份文件没有加密，别公开分享。可在 Documents/有思/backups 中查看。",dataRestoreFromBackup:"从备份恢复",dataVaultExportedAt:"{time} 导出",dataVaultNotExported:"尚未导出",dataVaultExportBtn:"导出",dataVaultImportBtn:"导入 inbox",dataServerUnconfigured:"未设置",dataServerPendingCount:"条待同步",dataServerAllSynced:"全部已同步",dataServerSyncNow:"立即同步",dataServerSettingsTooltip:"服务器设置",dataServerLatestSnapshot:"最近快照 {time}",dataServerNoSnapshot:"服务器上还没有快照",restoreSourceTitle:"从哪里恢复",restoreSourceFile:"文件",restoreSourceFileSub:"选一个有思备份",restoreSourceICloud:"iCloud Drive",restoreSourceICloudRecent:"最近一份 {time}",restoreSourceICloudPick:"选一个 iCloud 里的备份",restoreConfirmTitle:"恢复这一份？",restoreDefaultLabel:"有思备份",restoreServerSnapshotLabel:"服务器快照",restoreConfirmWarn:"本机现在的数据会被它替换。替换之前，会先自动另存一份。",restoreHoldAction:"按住恢复",restoreInProgress:"正在恢复…",restoreDoneTitle:"已恢复",restoreDoneSafety:"原来的数据另存为「{name}」",restoreDoneOk:"好",serverFieldUrl:"地址",serverFieldApiKey:"API 密钥",serverFieldOptional:"可以不填",serverFieldApiKeyHint:"留空就不发送",serverTestBtn:"测试连接",serverTestAvailable:"可用 · {count} 条记录",serverTestFailed:"连不上",serverCopyDiagnostics:"复制诊断",serverCopied:"已复制",serverClearBtn:"清空",serverShowKeyTooltip:"显示密钥",serverHideKeyTooltip:"隐藏密钥",skillsTitle:"有思技能",skillsLead:"有思负责记，你的 AI 负责想。",skillsSec1Sub:"能做什么",skillsSec2Sub:"怎么用",skillsCap1Title:"制定计划",skillsCap1Desc:"把目标、时间和器械，变成一份能直接导入的训练计划。",skillsCap2Title:"调整计划",skillsCap2Desc:"改现有的计划，练过的记录一条不动。",skillsCap3Title:"扩展动作库",skillsCap3Desc:"计划里用到、库里没有的动作，顺手补上。",skillsCap4Title:"分析训练记录",skillsCap4Desc:"读你导出的记录，力量组和跑步、拉伸分开算。",skillsCap5Title:"排下一个周期",skillsCap5Desc:"照着你实际练过的样子，安排接下来几周。",skillsFineNote:"它只往 inbox/ 里放文件，导入前会先自己检查一遍。导不导入，由你在有思里决定。",skillsStep1Title:"安装",skillsStep1DescPrefix:"把 YoursVault 里的 ",skillsStep1DescSuffix:" 放进你 AI 工具的技能目录。只需一次。",skillsStep1Action:"复制链接",skillsStep1Status:"链接已复制",skillsStep2Title:"导出",skillsStep2Desc:"把训练数据导出到 Vault。",skillsStep2Action:"导出",skillsStep2Status:"{when} 导出",skillsStep3Title:"告诉 AI",skillsStep3Desc:"把这句话发给它，后半句可以改。",skillsStep3Action:"复制",skillsStep3Status:"已复制",skillsStep4Title:"导入",skillsStep4Desc:"AI 把文件放进 inbox/，回到有思导入。",skillsStep4Action:"导入",skillsPromptPrefix:"用 ",skillsPromptMiddle:" 处理我的 Yours Vault。",skillsPromptEnd:"。",skillsPresetCycle:"排周期",skillsPresetLib:"补动作",skillsPresetBench:"看卧推",skillsPresetCycleText:"根据我最近 8 周的记录，安排下一个 4 周周期，每周练 4 天",skillsPresetLibText:"把我健身房能做的动作补进动作库：史密斯机、龙门架、哑铃到 30 kg",skillsPresetBenchText:"看看我近三个月的杠铃卧推是不是停滞了，下个月怎么调",skillsJustNow:"刚刚",aboutBrandTitle:"有思 Yours"},en:{appName:"Yours",tabHome:"Home",tabPlan:"Plans",tabExercises:"Exercises",tabProfile:"Profile",commonCancel:"Cancel",commonDelete:"Delete",commonEdit:"Edit",commonSave:"Save",commonAdd:"Add",commonRestore:"Restore",commonUnknownError:"Unknown error",language:"Language",languageSystem:"System",aboutYours:"About Yours",planTitle:"Training Plans",planCreate:"New",planNewName:"New Training Plan",planActive:"Active",planArchived:"Archived",planArchive:"Archive",planRestoreActive:"Restore",planNoActive:"No training plans yet.",planNoArchived:"No archived training plans.",planCount:"{count} plans · Local first",planDeleteTitle:"Delete Training Plan",planDeleteMessage:"Delete “{name}”? This change takes effect locally first and will be added to the sync queue.",planLocalSaveFailed:"Could not save the local training plan: {error}",planDaySelection:"Choose Training Day",planSummary:"{weeks} weeks · {days} days per week",planScheduledDays:"{summary} · {count} scheduled days",planWeek:"Week {week}",planMarkWeekComplete:"Mark as complete",planUnmarkWeekComplete:"Remove completion mark",planNoActions:"No exercises scheduled. Tap to add.",planRestoreArchivedTitle:"Restore this plan?",planRestoreArchivedMessage:"An archived plan must be restored before you can start a workout.",planDatabaseInitFailed:"Could not initialize the local training database: {error}",planEditTitle:"Edit Training Plan",planName:"Plan Name",planCycle:"Training Cycle",planWeeksSuffix:" weeks  (1–12)",planDaysPerWeek:"Days per Week",planDaysSuffix:" days  (1–7)",planArrangement:"Exercise Schedule",planDayTitle:"Week {week} · D{day}",planDayName:"Training Day Name",planAddExercise:"Add Exercise",planActionList:"Exercises ({count})",planNoExerciseHint:"No exercises yet. Tap Add Exercise to choose from the library.",planRemove:"Remove",planSetSuffix:"sets",planRepSuffix:"reps",planRest:"Rest",planDuration:"Duration",planWeight:"Weight",planNoteHint:"Note, such as RIR 2, 6–8 reps, or slow eccentric",planAddFromLibrary:"Add from Exercise Library",planSelectedCount:"{count} selected",planSearchLibrary:"Search local exercise library",planNoMatchingExercise:"No matching exercises. Add one in the Exercise Library first.",planAdded:"Added",workoutEndTitle:"End workout?",workoutEndIncomplete:"Saved workout data will be kept. You can add a note for this session.",workoutEndEmpty:"No sets have been saved. Confirm to close workout mode.",workoutPostNote:"Post-workout note",workoutPostNoteHint:"For example: shoulder discomfort, skipped lateral raises",workoutEnd:"End Workout",workoutTimer:"Workout Timer",workoutSummary:"Workout Summary",workoutElapsed:"Time",workoutRestSeconds:"Rest s",workoutRest:"Rest",workoutWeight:"Weight",workoutUnitKg:"kg",workoutUnitSeconds:"s",workoutUndoSet:"Undo Current Set",workoutComplete:"Workout Complete",workoutFinishSave:"End and Save Workout",workoutNote:"Note",workoutTrainingNote:"Workout Note",workoutSavedBackup:"Workout saved and backed up automatically: {name}",workoutSavedBackupFailed:"Workout saved, but automatic backup failed: {error}",workoutSetUndone:"Current set record undone",workoutTimerStartFailed:"Workout timer failed to start: {error}",workoutNoActions:"This training plan has no exercises yet. Edit the plan and add exercises first.",workoutUndoLastReturnLog:"Undo last set and return to logging",homeMonthTitle:"{month}/{year}",homeWeekdays:"Mon,Tue,Wed,Thu,Fri,Sat,Sun",homeIncomplete:"Incomplete",homeDefaultRecordName:"Workout Record",homeDefaultIncompleteRecordName:"Incomplete Workout",moodGreat:"Great",moodGood:"Good",moodMeh:"Okay",moodTired:"Tired",moodSore:"Sore",homeToday:"Today",homeRest:"Rest",homeInProgress:"In progress",homeMetricSetsUnit:"sets",homeMetricItemsUnit:"items",homeMetricMinutesUnit:"min",homeDateMonthDayWeekday:"{month}/{day} · {weekday}",homeMoodSemantics:"Mood: {mood}",homeTrainedSemantics:"Trained",homeSelectedSemantics:"Selected",homeRecordUpdated:"Workout record updated",homeSaveFailed:"Could not save: {error}",homeDeleteSessionTitle:"Delete this workout record?",homeDeleteSessionMessage:"Delete the workout record at {time} and its {count} sets? This change will be added to the server sync queue.",homeSessionDeleted:"Workout record deleted",homeDeleteFailed:"Could not delete: {error}",homeWorkoutRecordTitle:"Workout Records · {month}/{day}",homeSaving:"Saving...",homeNoSetRecords:"No workout sets are available for this day.",homeRecordCount:"{count} set records",homeStartedAt:"Started at {time}",homeSets:"Sets",homeReps:"Reps",homeWeightKg:"Weight kg",homeDashboardSettings:"Dashboard Settings",homeCalendar:"Calendar",commonDone:"Done",sharePosterCreate:"Create Poster",sharePosterSaving:"Saving",sharePosterSaveFailed:"Save failed: {error}",sharePosterRenderFailed:"Could not render the workout poster.",sharePosterPhotoFailed:"Could not choose photo: {error}",sharePosterWorkoutName:"Workout Name",sharePosterDate:"Date",sharePosterDuration:"Duration",sharePosterExerciseCount:"Exercises",sharePosterSetCount:"Sets",sharePosterTotalVolume:"Volume",sharePosterNote:"Training Note",sharePosterBrand:"Yours Mark",sharePosterBrandPill:"Yours",sharePosterExercisesUnit:"ex",sharePosterChangePhoto:"Change",sharePosterSaveShort:"Save",sharePosterDateLabel:"{weekday}, {month}/{day}/{year}",sharePosterMoveTopLeft:"Move to top-left",sharePosterMoveTopRight:"Move to top-right",sharePosterMoveBottomLeft:"Move to bottom-left",sharePosterMoveBottomRight:"Move to bottom-right",sharePosterFreeRecord:"Free",sharePosterBackSemantics:"Close share poster",sharePosterSaveSemantics:"Save to Photos",sharePosterSavedSemantics:"Saved to Photos",sharePosterSaveNeedPhoto:"Choose a photo first",sharePosterPosterIndex:"{label} poster ({index} of {total})",sharePosterKindDate:"Calendar",sharePosterKindMood:"Mood",sharePosterKindPhoto:"Photo",sharePosterHideElement:"Hide element",sharePosterRestoreElement:"Restore {label}",exerciseLibrary:"Exercise Library",profileTitle:"Profile",dataManagement:"Data Management",profileBackupPlaintextWarning:"Backup files contain training data. Store them carefully and do not share them publicly.",profileICloudSignedOut:"This device is not signed in to iCloud, or iCloud Drive is disabled.",profileICloudContainerUnavailable:"No iCloud data directory is available. Check iCloud Drive and the App ID configuration.",profileICloudUnsupported:"iCloud Drive is not supported on this platform.",profileICloudUnknown:"iCloud Drive status is unknown.",profileCheckUpdates:"Check for Updates",serverSync:"Server Sync",notCategorized:"Uncategorized",all:"All",exerciseAdd:"Add Exercise",exerciseEmpty:"Your local exercise library is empty. Tap Add to create an exercise.",exerciseName:"Name",exerciseDescription:"Description",profileVaultExportSummary:"Yours Vault exported: {plans} plans, {workouts} workout records, {exercises} exercises.",profileVaultExportAndroidSummary:"Yours Vault exported: {plans} plans, {workouts} workout records, {exercises} exercises. Public Documents will sync in the background.",profileVaultExportFailed:"Yours Vault export failed: {error}",profileVaultImportSummary:"Imported {plans} plans and {exercises} exercises from inbox{skipped}.",profileSkippedFiles:", skipped {count} files",profileVaultImportFailed:"Yours Vault import failed: {error}",profileVaultImportArchiveFailed:"{count} imported files could not be archived and may appear again",profileVaultImportNoFiles:"No importable inbox files were found in {sources}.",profileVaultImportSourcesUnavailable:"Unavailable: {sources}.",profileBackupCreated:"Backup package created: {name}",profileBackupShareTimedOut:"Backup created; please confirm the file exists in the selected location.",profileBackupFailed:"Backup failed: {error}",profileBackupExportedICloud:"Backup exported to iCloud Drive: {name}",profileICloudExportFailed:"iCloud Drive export failed: {error}",profileServerAddressSaved:"Server backup address saved.",profileServerAddressCleared:"Server backup address cleared.",profileConfigureServerFirst:"Configure the server backup address first.",profileServerSyncFailed:"Server sync failed: {error}",profileServerSyncComplete:"Server sync complete.",profileServerAlreadyLatest:"Already up to date. Server snapshot refreshed.",profileServerSyncSummary:"Uploaded {uploaded} changes, pulled {downloaded} server events, and applied {applied} events.",profileNormalSyncFailedMessage:`Normal sync failed: {error}

You can try restoring this device from the server backup. Yours will create a local safety snapshot first.`,profileRestoreComplete:"Restore complete",profileDatabasePreparing:"The database was just restored and is preparing its connection. Try again shortly.",profileServerReturnedHtml:"The server returned a web page. Check that the address points to the Yours backup server.",profileTargetServer:"target server",planRecordModeStandard:"Standard",planRecordModeFree:"Free",workoutRecordMode:"Record Mode",workoutReplaceExercise:"Replace This Exercise",workoutChooseExercise:"Choose",workoutExerciseReplaced:"Replaced {from} with {to}",workoutCompleteFreeRecord:"Complete Item",workoutUndoFreeRecord:"Undo Item Record",workoutActivityElapsed:"Item Time",workoutSavedLocal:"Workout saved locally.",workoutCompletedMixedSummary:"Completed {exercises} exercises · {sets} sets · {freeRecords} free items",homeActivityRecordCount:"{count} activity records",settingsTitle:"Settings",appearanceTitle:"Appearance",themeLight:"Light",themeDark:"Dark",errorBackupMissing:"The backup package does not exist.",errorBackupEmpty:"The server returned an empty backup package.",errorInvalidBackup:"The selected file is not a valid Yours backup package.",errorBackupManifestMissing:"The backup package is missing manifest.json, so its format cannot be verified.",errorBackupDatabaseMissing:"The backup package is missing required database files.",errorInvalidServerAddress:"The server address is invalid. Use a format such as https://example.com.",errorServerTimeout:"The network request timed out. Check the server address, HTTPS, and current network.",errorServerTls:"The HTTPS handshake failed. Check the domain, certificate, and current network.",errorServerUnreachable:"Could not connect to the server. Check the address, port, HTTPS, and reverse proxy.",errorServerInterrupted:"The network request was interrupted. Check the server address and current network.",errorInvalidServerResponse:"The server response is invalid. Confirm the address points to the Yours self-hosted sync service.",errorInvalidServerEvents:"The server events response is invalid.",errorInvalidServerStatus:"The server status response is invalid.",errorNoServerBackup:"No restorable backup package was found.",errorServerOutdated:"The self-hosted sync service is outdated. Current protocol v{current}; required v{required}.",errorUnappliedServerChanges:"{count} server changes could not be applied. Restore this device from the server backup.",errorWorkoutEmptySessionActionRequired:"Add an exercise first",backupShareTitle:"Export Yours Backup",backupShareSubject:"Yours Backup",backupShareText:"This is a Yours backup package. Save it to iCloud Drive, Files, or another location, then restore it from a file when needed.",yoursVaultName:"Yours Vault",privacyPolicy:"Privacy Policy",privacyConsentTitle:"Yours Privacy Policy",privacyConsentMessage:"Yours uses a local-first data strategy. Workout data is stored on your device by default.",privacyPolicyUpdatedAt:"Updated: July 11, 2026",privacyPolicyDataTitle:"Information we process",privacyPolicyDataBody:`Yours does not require an account by default and does not actively collect your name, phone number, email address, location, or contacts.

Workout plans, exercises, workout records, weights, repetitions, durations, and notes that you enter in the app are used only to provide workout logging and statistics.`,privacyPolicyStorageTitle:"Where workout data is stored",privacyPolicyStorageBody:`Workout plans, exercises, workout records, and app settings are stored in the app's local storage by default.

Local backup packages are also stored in the app's local directory. When you choose to restore, the system file picker can read an existing Yours backup package.`,privacyPolicySyncTitle:"Network and sync",privacyPolicySyncBody:`Yours does not provide or operate a server that receives or stores workout data, and it does not send workout data to Yours.

Only when you configure and use a self-hosted sync server will the app upload or download workout data, sync events, and backup snapshots to or from that server. You or the server administrator are responsible for safeguarding the server address, access token, and data on the server.`,privacyPolicyPhotosTitle:"Photo permission and share posters",privacyPolicyPhotosBody:"Yours requests photo write permission only when you choose to save a workout share poster. The app does not read your photo library or upload posters in the background.",privacyPolicyBackupTitle:"Backup and restore",privacyPolicyBackupBody:"Backup files may contain workout plans, exercises, records, and notes. Before restoring, the app creates a local safety snapshot to reduce the risk of data loss from mistakes. Keep backup files and self-hosted server credentials secure.",privacyPolicyDeletionTitle:"Deleting data",privacyPolicyDeletionBody:`You can delete data from Yours in the following ways:

• Delete workout plans, workout records, or custom exercises in the app.
• Uninstall Yours to delete data stored by the app locally on the device.
• Delete backup files that you keep in the app's local directory or elsewhere.

Backups in third-party locations must be deleted from those locations.`,privacyPolicyChildrenTitle:"Children's privacy",privacyPolicyChildrenBody:"Minors should use workout features with guidance from a parent or guardian.",privacyPolicyThirdPartyTitle:"Third-party services",privacyPolicyThirdPartyBody:"Distribution or hosting platforms such as the App Store, AppGallery, GitHub Releases, and Cloudflare process access, download, or necessary service logs under their own privacy policies. Yours does not control processing performed independently by these platforms.",privacyPolicyContactTitle:"Contact us",privacyPolicyContactBody:"For questions about this policy or personal information processing, email mail@yours-app.uk.",privacyPolicyUpdatesTitle:"Policy updates",privacyPolicyUpdatesBody:"When features or data processing change, we will update this policy and its update date. When renewed consent is required, the app will display the Privacy Policy confirmation again.",privacyConsentAgree:"Agree and Continue",privacyConsentDecline:"Decline and Exit",privacyInitializationFailed:"The app could not initialize. Try again.",commonRetry:"Retry",workoutRestSkipShort:"Skip",workoutLessRest15:"15s less rest",workoutMoreRest15:"15s more rest",workoutRestDoneToast:"Rest complete — next set",workoutRestBubble:"Rest {time}",workoutRestBubbleOver:"Ready",workoutCompleteSetAction:"Complete Set {set}",workoutUpdateSetAction:"Update Set {set}",workoutSetUpdated:"Set {set} updated",workoutSetOfTotal:"/ {total}",workoutScrubberTip:"{exercise} · Set {set}",workoutScrubberSemantic:"Set progress scrubber",workoutEditRest:"Edit rest time",workoutEditNote:"Edit note",workoutAddNote:"Add note",workoutUnitReps:"reps",profileCompanionPrefix:"Training with Yours",profileDaysUnit:"days",profileSinceDate:"Since {date}",profileVolumeTitle:"Volume",profileRangeDay:"Day",profileRangeWeek:"Week",profileRangeMonth:"Month",profileRangeYear:"Year",navMainTabsLabel:"Main navigation",profileVolumeRangeLabel:"Time range",profileSkillsTitle:"Yours Skills",profileBackedUpAt:"Backed up {time}",settingsAppearanceSystem:"System",aboutVersionLine:"v{version} · Open source · Local-first",aboutOpenSourceLocal:"Open source · Local-first",aboutWebsiteTitle:"Website",aboutGithubTitle:"GitHub",aboutUpdateChecking:"Checking",aboutUpdateLatest:"Up to date",aboutUpdateNewVersion:"New v{version}",aboutUpdateFailed:"Check failed",aboutLinkOpenFailed:"Can't open",exerciseSearchOrCreateHint:"Search or create",exerciseCreateInline:'Create "{name}"',exerciseUncategorized:"Uncategorized",exerciseHoldToDelete:"Hold to delete",exerciseDeleteDialogTitle:"Delete Exercise",exerciseDeleteDialogMessage:'Delete "{name}"?',exerciseBodyPartHint:"Body part",exerciseEquipmentHint:"Equipment",exerciseOptionalLabel:"Optional",exerciseDescriptionPlaceholder:"Short notes or form cues",exerciseNamePlaceholder:"Exercise name",exerciseAddCustomChip:"Other",dataLastBackupLabel:"Last Backup",dataNoBackupYet:"No backups yet",dataBackupAndShare:"Backup & Share",dataCreateBackupOnly:"Create Backup",dataSaveToICloud:"Save to iCloud",dataICloudAt:"iCloud · {time}",dataICloudSignedOut:"iCloud signed out",dataICloudUnavailable:"iCloud unavailable",dataBackupPlaintextNote:"Backups aren't encrypted; don't share publicly.",dataBackupAndroidPlaintextNote:"Backups aren't encrypted; don't share publicly. Saved under Documents/有思/backups.",dataRestoreFromBackup:"Restore from Backup",dataVaultExportedAt:"Exported {time}",dataVaultNotExported:"Not exported",dataVaultExportBtn:"Export",dataVaultImportBtn:"Import inbox",dataServerUnconfigured:"Not set",dataServerPendingCount:"pending",dataServerAllSynced:"All synced",dataServerSyncNow:"Sync Now",dataServerSettingsTooltip:"Server settings",dataServerLatestSnapshot:"Latest snapshot {time}",dataServerNoSnapshot:"No snapshot on server yet",restoreSourceTitle:"Restore from",restoreSourceFile:"File",restoreSourceFileSub:"Pick a Yours backup",restoreSourceICloud:"iCloud Drive",restoreSourceICloudRecent:"Latest {time}",restoreSourceICloudPick:"Pick a backup in iCloud",restoreConfirmTitle:"Restore this backup?",restoreDefaultLabel:"Yours Backup",restoreServerSnapshotLabel:"Server Snapshot",restoreConfirmWarn:"Current data on this device will be replaced. A safety backup will be saved first.",restoreHoldAction:"Hold to Restore",restoreInProgress:"Restoring…",restoreDoneTitle:"Restored",restoreDoneSafety:'Previous data saved as "{name}"',restoreDoneOk:"Done",serverFieldUrl:"Address",serverFieldApiKey:"API Key",serverFieldOptional:"Optional",serverFieldApiKeyHint:"Leave blank to omit",serverTestBtn:"Test Connection",serverTestAvailable:"Available · {count} events",serverTestFailed:"Can't connect",serverCopyDiagnostics:"Copy Diagnostics",serverCopied:"Copied",serverClearBtn:"Clear",serverShowKeyTooltip:"Show key",serverHideKeyTooltip:"Hide key",skillsTitle:"Yours Skills",skillsLead:"Yours records. Your AI thinks.",skillsSec1Sub:"Capabilities",skillsSec2Sub:"Workflow",skillsCap1Title:"Build a Plan",skillsCap1Desc:"Turn goals, schedule, and equipment into an importable plan.",skillsCap2Title:"Adjust a Plan",skillsCap2Desc:"Modify existing plans without touching logged workouts.",skillsCap3Title:"Expand Library",skillsCap3Desc:"Automatically add missing exercises referenced by a plan.",skillsCap4Title:"Analyze Logs",skillsCap4Desc:"Read exported logs, separating strength sets from cardio and mobility.",skillsCap5Title:"Plan Next Block",skillsCap5Desc:"Schedule the upcoming weeks based on what you actually trained.",skillsFineNote:"It only writes files into inbox/ and validates them first. You always decide whether to import inside Yours.",skillsStep1Title:"Install",skillsStep1DescPrefix:"Place ",skillsStep1DescSuffix:" from YoursVault into your AI tool's skills folder. Once only.",skillsStep1Action:"Copy link",skillsStep1Status:"Link copied",skillsStep2Title:"Export",skillsStep2Desc:"Export training data to Vault.",skillsStep2Action:"Export",skillsStep2Status:"Exported {when}",skillsStep3Title:"Ask AI",skillsStep3Desc:"Send this prompt—edit the second half as you like.",skillsStep3Action:"Copy",skillsStep3Status:"Copied",skillsStep4Title:"Import",skillsStep4Desc:"Once the AI places files into inbox/, come back here to import.",skillsStep4Action:"Import",skillsPromptPrefix:"Use ",skillsPromptMiddle:" on my Yours Vault. ",skillsPromptEnd:".",skillsPresetCycle:"Next cycle",skillsPresetLib:"Add exercises",skillsPresetBench:"Check bench",skillsPresetCycleText:"Based on my last 8 weeks of logs, plan the next 4-week block, 4 days per week",skillsPresetLibText:"Add exercises available at my gym to the library: Smith machine, cable crossover, dumbbells up to 30 kg",skillsPresetBenchText:"Check if my barbell bench press has plateaued over the past 3 months and how to adjust next month",skillsJustNow:"Just now",aboutBrandTitle:"Yours"},ja:{appName:"Yours",tabHome:"ホーム",tabPlan:"プラン",tabExercises:"種目",tabProfile:"ユーザー",commonCancel:"キャンセル",commonDelete:"削除",commonEdit:"編集",commonSave:"保存",commonAdd:"追加",commonRestore:"復元",commonUnknownError:"不明なエラー",language:"言語",languageSystem:"システム",aboutYours:"Yoursについて",planTitle:"トレーニングプラン",planCreate:"新規",planNewName:"新しいトレーニングプラン",planActive:"アクティブ",planArchived:"アーカイブ済み",planArchive:"アーカイブ",planRestoreActive:"復元",planNoActive:"トレーニングプランはまだありません。",planNoArchived:"アーカイブ済みのトレーニングプランはありません。",planCount:"{count} プラン · ローカルファースト",planDeleteTitle:"トレーニングプランを削除",planDeleteMessage:"「{name}」を削除しますか?この変更は最初にローカルで有効になり、同期キューに追加されます。",planLocalSaveFailed:"ローカル トレーニング プランを保存できませんでした: {error}",planDaySelection:"トレーニング日を選択してください",planSummary:"{weeks} 週 · {days} 日/週",planScheduledDays:"{summary}・{count}予定日",planWeek:"週 {week}",planMarkWeekComplete:"完了としてマークする",planUnmarkWeekComplete:"完了マークを削除する",planNoActions:"エクササイズはまだありません。タップして追加してください。",planRestoreArchivedTitle:"この計画を復元しますか?",planRestoreArchivedMessage:"ワークアウトを開始する前に、アーカイブされたプランを復元する必要があります。",planDatabaseInitFailed:"ローカル トレーニング データベースを初期化できませんでした: {error}",planEditTitle:"トレーニングプランを編集",planName:"プラン名",planCycle:"トレーニングサイクル",planWeeksSuffix:"週 (1 ～ 12)",planDaysPerWeek:"週あたりの日数",planDaysSuffix:"日 (1 ～ 7)",planArrangement:"運動スケジュール",planDayTitle:"週 {week} · D{day}",planDayName:"トレーニング日の名前",planAddExercise:"エクササイズを追加",planActionList:"エクササイズ（{count}）",planNoExerciseHint:"エクササイズはまだありません。「エクササイズを追加」をタップしてライブラリから選択してください。",planRemove:"削除",planSetSuffix:"セット",planRepSuffix:"回",planRest:"休憩",planDuration:"継続時間",planWeight:"重量",planNoteHint:"RIR 2、6 ～ 8 レップ、またはスローエキセントリックなどの注意事項",planAddFromLibrary:"エクササイズライブラリから追加",planSelectedCount:"{count} が選択されました",planSearchLibrary:"ローカルのエクササイズライブラリを検索",planNoMatchingExercise:"一致するエクササイズがありません。先にライブラリへ追加してください。",planAdded:"追加済み",workoutEndTitle:"トレーニングを終了しますか?",workoutEndIncomplete:"保存済みのトレーニングデータは保持されます。このセッションのメモを追加できます。",workoutEndEmpty:"セットは保存されていません。ワークアウトモードを閉じることを確認します。",workoutPostNote:"トレーニング後のメモ",workoutPostNoteHint:"例: 肩の不快感、横上げのスキップ",workoutEnd:"ワークアウトを終了する",workoutTimer:"ワークアウトタイマー",workoutSummary:"ワークアウトの概要",workoutElapsed:"時間",workoutRestSeconds:"休息",workoutRest:"休息",workoutWeight:"重量",workoutUnitKg:"kg",workoutUnitSeconds:"秒",workoutUndoSet:"現在のセットを元に戻す",workoutComplete:"ワークアウト完了",workoutFinishSave:"ワークアウトを終了して保存する",workoutNote:"メモ",workoutTrainingNote:"トレーニングノート",workoutSavedBackup:"ワークアウトが自動的に保存およびバックアップされました: {name}",workoutSavedBackupFailed:"ワークアウトは保存されましたが、自動バックアップに失敗しました: {error}",workoutSetUndone:"現在のセット記録を取り消しました",workoutTimerStartFailed:"ワークアウトタイマーを開始できませんでした: {error}",workoutNoActions:"このトレーニングプランにはエクササイズがありません。先にプランを編集して追加してください。",workoutUndoLastReturnLog:"最後の設定を元に戻してログ記録に戻ります",homeMonthTitle:"{month}/{year}",homeWeekdays:"月、火、水、木、金、土、日",homeIncomplete:"未完了",homeDefaultRecordName:"トレーニング記録",homeDefaultIncompleteRecordName:"未完了のトレーニング",moodGreat:"最高",moodGood:"ちょうどいい",moodMeh:"まあまあ",moodTired:"疲れた",moodSore:"不調",homeToday:"今日",homeRest:"休息",homeInProgress:"トレーニング中",homeMetricSetsUnit:"セット",homeMetricItemsUnit:"件",homeMetricMinutesUnit:"分",homeDateMonthDayWeekday:"{month}月{day}日 ({weekday})",homeMoodSemantics:"調子：{mood}",homeTrainedSemantics:"記録あり",homeSelectedSemantics:"選択中",homeRecordUpdated:"トレーニング記録を更新しました",homeSaveFailed:"保存できませんでした: {error}",homeDeleteSessionTitle:"このワークアウト記録を削除しますか?",homeDeleteSessionMessage:"{time} のワークアウト レコードとその {count} セットを削除しますか?この変更はサーバー同期キューに追加されます。",homeSessionDeleted:"トレーニング記録が削除されました",homeDeleteFailed:"削除できませんでした: {error}",homeWorkoutRecordTitle:"ワークアウト記録 · {month}/{day}",homeSaving:"保存中...",homeNoSetRecords:"この日のセット記録はありません。",homeRecordCount:"{count} 件のセット記録",homeStartedAt:"{time} から開始",homeSets:"セット",homeReps:"回数",homeWeightKg:"重量kg",homeDashboardSettings:"ダッシュボードの設定",homeCalendar:"カレンダー",commonDone:"完了",sharePosterCreate:"ポスターを作成",sharePosterSaving:"保存中",sharePosterSaveFailed:"保存に失敗しました: {error}",sharePosterRenderFailed:"トレーニングポスターを生成できませんでした。",sharePosterPhotoFailed:"写真を選択できませんでした: {error}",sharePosterWorkoutName:"トレーニング名",sharePosterDate:"日付",sharePosterDuration:"合計時間",sharePosterExerciseCount:"種目数",sharePosterSetCount:"セット数",sharePosterTotalVolume:"総ボリューム",sharePosterNote:"トレーニングメモ",sharePosterBrand:"Yours 表示",sharePosterBrandPill:"Yours",sharePosterExercisesUnit:"種目",sharePosterChangePhoto:"変更",sharePosterSaveShort:"保存",sharePosterDateLabel:"{year}年{month}月{day}日 ({weekday})",sharePosterMoveTopLeft:"左上に移動",sharePosterMoveTopRight:"右上に移動",sharePosterMoveBottomLeft:"左下に移動",sharePosterMoveBottomRight:"右下に移動",sharePosterFreeRecord:"フリー",sharePosterBackSemantics:"共有ポスターを閉じる",sharePosterSaveSemantics:"写真に保存",sharePosterSavedSemantics:"写真に保存済み",sharePosterSaveNeedPhoto:"先に写真を選択してください",sharePosterPosterIndex:"{label}ポスター（{index}/{total}）",sharePosterKindDate:"カレンダー",sharePosterKindMood:"気分",sharePosterKindPhoto:"写真",sharePosterHideElement:"要素を非表示",sharePosterRestoreElement:"{label}を戻す",exerciseLibrary:"エクササイズ",profileTitle:"プロフィール",dataManagement:"データ管理",profileBackupPlaintextWarning:"バックアップファイルにはトレーニングデータが含まれます。大切に保管し、公開共有しないでください。",profileICloudSignedOut:"このデバイスは iCloud にサインインしていないか、iCloud Drive が無効になっています。",profileICloudContainerUnavailable:"使用可能な iCloud データ ディレクトリがありません。 iCloud DriveとApp IDの設定を確認してください。",profileICloudUnsupported:"iCloud Drive はこのプラットフォームではサポートされていません。",profileICloudUnknown:"iCloudドライブのステータスが不明です。",profileCheckUpdates:"アップデートをチェックする",serverSync:"サーバー同期",notCategorized:"未分類",all:"全て",exerciseAdd:"エクササイズを追加",exerciseEmpty:"ローカルのエクササイズ ライブラリが空です。 「追加」をタップしてエクササイズを作成します。",exerciseName:"名前",exerciseDescription:"説明",profileVaultExportSummary:"エクスポートされた Vault: {plans} プラン、{workouts} ワークアウト記録、{exercises} エクササイズ。",profileVaultExportAndroidSummary:"エクスポートされた Vault: {plans} プラン、{workouts} ワークアウト記録、{exercises} エクササイズ。公開 Documents はバックグラウンドで同期されます。",profileVaultExportFailed:"Vault のエクスポートに失敗しました: {error}",profileVaultImportSummary:"inboxからプラン{plans}件、エクササイズ{exercises}件をインポートしました{skipped}。",profileSkippedFiles:"、{count} ファイルをスキップしました",profileVaultImportFailed:"Vault のインポートに失敗しました: {error}",profileVaultImportArchiveFailed:"インポート済みの {count} ファイルをアーカイブできなかったため、再度表示される場合があります",profileVaultImportNoFiles:"{sources} にインポート可能な inbox ファイルはありません。",profileVaultImportSourcesUnavailable:"利用できません: {sources}。",profileBackupCreated:"作成されたバックアップ パッケージ: {name}",profileBackupShareTimedOut:"バックアップを作成しました。選択した場所にファイルがあることを確認してください。",profileBackupFailed:"バックアップに失敗しました: {error}",profileBackupExportedICloud:"iCloud Drive にエクスポートされたバックアップ: {name}",profileICloudExportFailed:"iCloud Drive のエクスポートに失敗しました: {error}",profileServerAddressSaved:"サーバーのバックアップアドレスが保存されました。",profileServerAddressCleared:"サーバーのバックアップアドレスがクリアされました。",profileConfigureServerFirst:"最初にサーバーのバックアップ アドレスを構成します。",profileServerSyncFailed:"サーバー同期に失敗しました: {error}",profileServerSyncComplete:"サーバーの同期が完了しました。",profileServerAlreadyLatest:"すでに最新です。サーバーのスナップショットが更新されました。",profileServerSyncSummary:"{uploaded} の変更をアップロードし、{downloaded} サーバー イベントをプルし、{applied} イベントを適用しました。",profileNormalSyncFailedMessage:`通常の同期に失敗しました: {error}

サーバーのバックアップからこのデバイスを復元してみてください。まずローカルの安全スナップショットを作成します。`,profileRestoreComplete:"復元が完了しました",profileDatabasePreparing:"データベースは復元されたばかりで、接続の準備中です。しばらくしてからもう一度お試しください。",profileServerReturnedHtml:"サーバーからWebページが返されました。アドレスがYoursバックアップサーバーを指しているか確認してください。",profileTargetServer:"ターゲットサーバー",planRecordModeStandard:"標準",planRecordModeFree:"フリー記録",workoutRecordMode:"記録モード",workoutReplaceExercise:"この種目を置き換える",workoutChooseExercise:"選択",workoutExerciseReplaced:"「{from}」を「{to}」に置き換えました",workoutCompleteFreeRecord:"この項目を完了",workoutUndoFreeRecord:"項目の記録を取り消す",workoutActivityElapsed:"項目の所要時間",workoutSavedLocal:"ワークアウトをローカルに保存しました。",workoutCompletedMixedSummary:"{exercises}種目 · {sets}セット · フリー項目{freeRecords}件を完了",homeActivityRecordCount:"アクティビティ記録{count}件",settingsTitle:"設定",appearanceTitle:"外観",themeLight:"ライト",themeDark:"ダーク",errorBackupMissing:"バックアップパッケージが存在しません。",errorBackupEmpty:"サーバーは空のバックアップ パッケージを返しました。",errorInvalidBackup:"選択したファイルは有効なバックアップ パッケージではありません。",errorBackupManifestMissing:"バックアップ パッケージには、manifest.json がないため、その形式を検証できません。",errorBackupDatabaseMissing:"バックアップ パッケージに必要なデータベース ファイルがありません。",errorInvalidServerAddress:"サーバーアドレスが無効です。 https://example.com などの形式を使用します。",errorServerTimeout:"ネットワーク要求がタイムアウトしました。サーバーアドレス、HTTPS、および現在のネットワークを確認してください。",errorServerTls:"HTTPS ハンドシェイクが失敗しました。ドメイン、証明書、現在のネットワークを確認してください。",errorServerUnreachable:"サーバーに接続できませんでした。アドレス、ポート、HTTPS、リバースプロキシを確認してください。",errorServerInterrupted:"ネットワーク要求が中断されました。サーバーアドレスと現在のネットワークを確認してください。",errorInvalidServerResponse:"サーバーの応答が無効です。アドレスが Yours セルフホステッド同期サービスを指していることを確認します。",errorInvalidServerEvents:"サーバー イベントの応答が無効です。",errorInvalidServerStatus:"サーバーステータス応答が無効です。",errorNoServerBackup:"復元可能なバックアップ パッケージが見つかりませんでした。",errorServerOutdated:"セルフホスト型同期サービスは時代遅れです。現在のプロトコル v{current}。 v{required} が必要です。",errorUnappliedServerChanges:"{count} サーバーの変更を適用できませんでした。このデバイスをサーバーのバックアップから復元します。",errorWorkoutEmptySessionActionRequired:"先に種目を追加してください",backupShareTitle:"Yoursバックアップをエクスポート",backupShareSubject:"Yoursバックアップ",backupShareText:"これはYoursのバックアップパッケージです。iCloud Drive、ファイル、または別の場所に保存し、必要なときにファイルから復元できます。",yoursVaultName:"Yours Vault",privacyPolicy:"プライバシーポリシー",privacyConsentTitle:"Yours プライバシーポリシー",privacyConsentMessage:"Yoursはローカルファーストのデータ方針を採用しています。トレーニングデータはデフォルトで端末に保存されます。",privacyPolicyUpdatedAt:"更新日：2026年7月11日",privacyPolicyDataTitle:"処理する情報",privacyPolicyDataBody:`Yoursはデフォルトでアカウント登録を必要とせず、氏名、電話番号、メールアドレス、位置情報、連絡先を積極的に収集しません。

アプリに入力したトレーニング計画、種目、記録、重量、回数、時間、メモは、トレーニング記録と統計機能を提供するためにのみ使用されます。`,privacyPolicyStorageTitle:"トレーニングデータの保存場所",privacyPolicyStorageBody:`トレーニング計画、種目、記録、アプリ設定は、デフォルトでアプリのローカルストレージに保存されます。

ローカルバックアップもアプリのローカルディレクトリに保存されます。復元を選択した場合、システムのファイル選択画面から既存のYoursバックアップを読み取れます。`,privacyPolicySyncTitle:"ネットワークと同期",privacyPolicySyncBody:`Yoursはトレーニングデータを受信または保存するサーバーを提供・運営せず、トレーニングデータをYoursに送信することもありません。

セルフホスト同期サーバーを自分で設定して使用した場合に限り、そのサーバーとの間でトレーニングデータ、同期イベント、バックアップスナップショットを送受信します。サーバーアドレス、アクセストークン、サーバー内のデータは、あなたまたはサーバー管理者が管理します。`,privacyPolicyPhotosTitle:"写真権限と共有ポスター",privacyPolicyPhotosBody:"トレーニング共有ポスターの保存を選択した場合に限り、写真への書き込み権限を要求します。写真ライブラリを読み取ったり、バックグラウンドでポスターをアップロードしたりすることはありません。",privacyPolicyBackupTitle:"バックアップと復元",privacyPolicyBackupBody:"バックアップにはトレーニング計画、種目、記録、メモが含まれる場合があります。復元前にローカルの安全スナップショットを作成し、誤操作によるデータ損失のリスクを軽減します。バックアップとセルフホストサーバーの認証情報は安全に保管してください。",privacyPolicyDeletionTitle:"データの削除",privacyPolicyDeletionBody:`Yoursのデータは次の方法で削除できます。

• アプリ内でトレーニング計画、記録、カスタム種目を削除する。
• Yoursをアンインストールして、アプリが端末内に保存したデータを削除する。
• アプリのローカルディレクトリまたはその他の場所で自分が保管するバックアップファイルを削除する。

第三者の場所にあるバックアップは、その場所から削除する必要があります。`,privacyPolicyChildrenTitle:"子どものプライバシー",privacyPolicyChildrenBody:"未成年者は保護者の指導のもとでトレーニング機能を使用してください。",privacyPolicyThirdPartyTitle:"第三者サービス",privacyPolicyThirdPartyBody:"App Store、AppGallery、GitHub Releases、Cloudflareなどの配布・ホスティングサービスは、各自のプライバシーポリシーに基づき、アクセス、ダウンロード、必要なサービスログを処理します。Yoursはこれらのサービスが独自に行う処理を管理できません。",privacyPolicyContactTitle:"お問い合わせ",privacyPolicyContactBody:"本ポリシーまたは個人情報の処理に関する質問は、mail@yours-app.ukまでメールでお問い合わせください。",privacyPolicyUpdatesTitle:"ポリシーの更新",privacyPolicyUpdatesBody:"機能またはデータ処理方法が変更された場合、本ポリシーと更新日を更新します。再度同意が必要な場合、アプリはプライバシーポリシー確認画面を再表示します。",privacyConsentAgree:"同意して続ける",privacyConsentDecline:"同意せず終了",privacyInitializationFailed:"アプリを初期化できませんでした。もう一度お試しください。",commonRetry:"再試行",workoutRestSkipShort:"スキップ",workoutLessRest15:"休憩を15秒短縮",workoutMoreRest15:"休憩を15秒延長",workoutRestDoneToast:"休憩終了・次のセットへ",workoutRestBubble:"休憩 {time}",workoutRestBubbleOver:"再開",workoutCompleteSetAction:"第{set}セット完了",workoutUpdateSetAction:"第{set}セットを更新",workoutSetUpdated:"第{set}セットを更新しました",workoutSetOfTotal:"/ {total} セット",workoutScrubberTip:"{exercise} · 第{set}セット",workoutScrubberSemantic:"セット進捗スライダー",workoutEditRest:"休憩時間を変更",workoutEditNote:"メモを編集",workoutAddNote:"メモを追加",workoutUnitReps:"回",profileCompanionPrefix:"Yoursと記録した日数",profileDaysUnit:"日",profileSinceDate:"{date} から",profileVolumeTitle:"トレーニング量",profileRangeDay:"日",profileRangeWeek:"週",profileRangeMonth:"月",profileRangeYear:"年",navMainTabsLabel:"メインナビゲーション",profileVolumeRangeLabel:"期間",profileSkillsTitle:"Yours スキル",profileBackedUpAt:"{time} バックアップ済",settingsAppearanceSystem:"システム",aboutVersionLine:"v{version} · オープンソース · ローカル優先",aboutOpenSourceLocal:"オープンソース · ローカル優先",aboutWebsiteTitle:"公式サイト",aboutGithubTitle:"GitHub",aboutUpdateChecking:"確認中",aboutUpdateLatest:"最新です",aboutUpdateNewVersion:"新バージョン {version}",aboutUpdateFailed:"確認に失敗",aboutLinkOpenFailed:"開けません",exerciseSearchOrCreateHint:"検索または作成",exerciseCreateInline:"「{name}」を作成",exerciseUncategorized:"未分類",exerciseHoldToDelete:"長押しで削除",exerciseDeleteDialogTitle:"種目を削除",exerciseDeleteDialogMessage:"「{name}」を削除しますか？",exerciseBodyPartHint:"部位",exerciseEquipmentHint:"器具",exerciseOptionalLabel:"任意",exerciseDescriptionPlaceholder:"フォームの要点など簡単なメモ",exerciseNamePlaceholder:"種目名",exerciseAddCustomChip:"その他",dataLastBackupLabel:"前回のバックアップ",dataNoBackupYet:"バックアップはまだありません",dataBackupAndShare:"バックアップして共有",dataCreateBackupOnly:"バックアップを作成",dataSaveToICloud:"iCloud に保存",dataICloudAt:"iCloud · {time}",dataICloudSignedOut:"iCloud 未サインイン",dataICloudUnavailable:"iCloud 利用不可",dataBackupPlaintextNote:"バックアップは暗号化されていません。公開しないでください。",dataBackupAndroidPlaintextNote:"バックアップは暗号化されていません。公開しないでください。Documents/有思/backups に保存されます。",dataRestoreFromBackup:"バックアップから復元",dataVaultExportedAt:"{time} エクスポート済",dataVaultNotExported:"未エクスポート",dataVaultExportBtn:"エクスポート",dataVaultImportBtn:"inbox を取り込む",dataServerUnconfigured:"未設定",dataServerPendingCount:"件の未同期",dataServerAllSynced:"すべて同期済み",dataServerSyncNow:"今すぐ同期",dataServerSettingsTooltip:"サーバー設定",dataServerLatestSnapshot:"最新スナップショット {time}",dataServerNoSnapshot:"サーバーにまだスナップショットがありません",restoreSourceTitle:"復元元",restoreSourceFile:"ファイル",restoreSourceFileSub:"Yours バックアップを選択",restoreSourceICloud:"iCloud Drive",restoreSourceICloudRecent:"最新 {time}",restoreSourceICloudPick:"iCloud 内のバックアップを選択",restoreConfirmTitle:"このバックアップを復元しますか？",restoreDefaultLabel:"Yours バックアップ",restoreServerSnapshotLabel:"サーバースナップショット",restoreConfirmWarn:"この端末のデータが置き換わります。置き換え前に自動で現在のコピーを保存します。",restoreHoldAction:"長押しで復元",restoreInProgress:"復元中…",restoreDoneTitle:"復元しました",restoreDoneSafety:"元のデータは「{name}」として保存しました",restoreDoneOk:"完了",serverFieldUrl:"アドレス",serverFieldApiKey:"API キー",serverFieldOptional:"任意",serverFieldApiKeyHint:"空欄なら送信しません",serverTestBtn:"接続テスト",serverTestAvailable:"利用可能 · {count} 件",serverTestFailed:"接続できません",serverCopyDiagnostics:"診断をコピー",serverCopied:"コピー済",serverClearBtn:"クリア",serverShowKeyTooltip:"キーを表示",serverHideKeyTooltip:"キーを隠す",skillsTitle:"Yours スキル",skillsLead:"Yours は記録し、あなたの AI が考える。",skillsSec1Sub:"できること",skillsSec2Sub:"使い方",skillsCap1Title:"計画を作成",skillsCap1Desc:"目標・時間・器具からそのまま取り込める計画を作成。",skillsCap2Title:"計画を調整",skillsCap2Desc:"既存の計画を変更しても、過去の記録はそのまま。",skillsCap3Title:"種目ライブラリ拡張",skillsCap3Desc:"計画で使われる未登録の種目もまとめて追加。",skillsCap4Title:"記録を分析",skillsCap4Desc:"書き出した記録を読み、筋トレと有酸素・ストレッチを分けて分析。",skillsCap5Title:"次の周期を設計",skillsCap5Desc:"実際にこなした記録をもとに今後数週間を設計。",skillsFineNote:"inbox/ にファイルを置くだけで事前に自己チェックします。取り込むかどうかは Yours 内であなたが決められます。",skillsStep1Title:"インストール",skillsStep1DescPrefix:"YoursVault 内の ",skillsStep1DescSuffix:" を AI ツールのスキルフォルダに配置します（初回のみ）。",skillsStep1Action:"リンクをコピー",skillsStep1Status:"リンクをコピー済",skillsStep2Title:"書き出し",skillsStep2Desc:"トレーニングデータを Vault に書き出す。",skillsStep2Action:"書き出す",skillsStep2Status:"{when} 書き出し済",skillsStep3Title:"AI に頼む",skillsStep3Desc:"この一文を送り、後半は自由に書き換えられます。",skillsStep3Action:"コピー",skillsStep3Status:"コピー済",skillsStep4Title:"取り込み",skillsStep4Desc:"AI が inbox/ にファイルを置いたら、ここで取り込みます。",skillsStep4Action:"取り込む",skillsPromptPrefix:"",skillsPromptMiddle:" で私の Yours Vault を処理して。",skillsPromptEnd:"。",skillsPresetCycle:"周期設計",skillsPresetLib:"種目追加",skillsPresetBench:"ベンチ分析",skillsPresetCycleText:"直近8週間の記録をもとに、週4日の次の4週間サイクルを組んで",skillsPresetLibText:"ジムで使える種目をライブラリに追加して：スミスマシン、ケーブル、ダンベル30kgまで",skillsPresetBenchText:"過去3ヶ月のバーベルベンチプレスが停滞していないか見て、来月の調整案を出して",skillsJustNow:"たった今",aboutBrandTitle:"Yours"}};function Ji(e,n){if(e==="zh"||e==="en"||e==="ja")return e;let t=(n??"zh").toLowerCase();return t.startsWith("ja")?"ja":t.startsWith("en")?"en":"zh"}function c(e,n,t){let r=ji[e]?.[n]??ji.zh[n]??ji.en[n]??n;return t?r.replace(/\{(\w+)\}/g,(o,i)=>{let a=t[i];return a===void 0?o:String(a)}):r}function te(e,n,t,r){return e==="en"?t:e==="ja"?r:n}function xl(e,n){return c(n,"mood"+e[0].toUpperCase()+e.slice(1))}import{Button as Cn,DragGesture as Dg,FlowLayout as Bg,HStack as At,Image as Rn,Rectangle as Es,RoundedRectangle as So,Spacer as Ft,Text as We,TextField as _o,VStack as Me,ZStack as To,useEffect as Ig,useRef as Ng,useState as Kt}from"scripting";import{GeometryReader as Ku,ScrollView as Zu,VStack as _u}from"scripting";function Pt({palette:e,children:n}){return<Ku>
      {({safeAreaInsets:t})=><Zu tint={e.accent}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={e.bg}ignoresSafeArea={{regions:"container",edges:"vertical"}}>
          <_u spacing={0}padding={{top:t.top,bottom:t.bottom}}>
            {n}
          </_u>
        </Zu>}
    </Ku>}var Za=["胸","背","腿","肩","手臂","核心","全身"],Cl=["杠铃","哑铃","绳索","器械","自重","壶铃"];var $u={73:"bench_press",184:"deadlift",348:"lateral_raise",615:"barbell_squat",458:"plank"},Gi={zh:{bench_press:{name:"杠铃卧推",bodyPart:"胸",equipment:"卧推凳、杠铃",primaryMuscles:"胸大肌 · 三头肌 · 三角肌前束",description:"仰卧在卧推凳上，稳定肩胛，控制杠铃下降至胸前，再用胸部和三头肌协同推起。"},deadlift:{name:"传统硬拉",bodyPart:"背",equipment:"杠铃",primaryMuscles:"后侧链 · 背部 · 核心",description:"靠近杠铃站立，保持背部中立，髋膝协同伸展将杠铃拉起，再有控制地下放。"},lateral_raise:{name:"哑铃侧平举",bodyPart:"肩",equipment:"哑铃",primaryMuscles:"三角肌中束",description:"手肘微屈，将哑铃向身体两侧抬起至接近肩高，稍停后有控制地下放。"},barbell_squat:{name:"杠铃深蹲",bodyPart:"腿",equipment:"杠铃",primaryMuscles:"股四头肌 · 臀部 · 核心",description:"保持核心收紧，膝盖沿脚尖方向下蹲，再有控制地站起。"},plank:{name:"平板支撑",bodyPart:"核心",equipment:"自重",primaryMuscles:"腹肌 · 腹斜肌 · 核心稳定",description:"用前臂支撑，身体保持直线，收紧核心并避免塌腰。"}},en:{bench_press:{name:"Bench Press",bodyPart:"Chest",equipment:"Bench · Barbell",primaryMuscles:"Pectorals · Triceps · Front deltoids",description:"Lie on the bench with your shoulder blades set. Lower the bar under control, then press it up using your chest and triceps."},deadlift:{name:"Deadlift",bodyPart:"Back",equipment:"Barbell",primaryMuscles:"Posterior chain · Back · Core",description:"Stand close to the bar, keep your back neutral, and extend your hips and knees together before lowering the bar with control."},lateral_raise:{name:"Lateral Raise",bodyPart:"Shoulders",equipment:"Dumbbells",primaryMuscles:"Lateral deltoids",description:"Raise the dumbbells out to the sides with a slight bend in the elbows, pause near shoulder height, then lower with control."},barbell_squat:{name:"Barbell Squat",bodyPart:"Legs",equipment:"Barbell",primaryMuscles:"Quadriceps · Glutes · Core",description:"Keep your core braced as you squat with your knees tracking over your toes, then stand back up under control."},plank:{name:"Plank",bodyPart:"Core",equipment:"Bodyweight",primaryMuscles:"Abdominals · Obliques · Core stability",description:"Support yourself on your forearms, keep your body in a straight line, and brace your core without letting your hips sag."}},ja:{bench_press:{name:"ベンチプレス",bodyPart:"胸",equipment:"ベンチ · バーベル",primaryMuscles:"大胸筋 · 上腕三頭筋 · 三角筋前部",description:"肩甲骨を安定させてベンチに仰向けになり、バーベルを胸元までコントロールして下ろした後、胸と上腕三頭筋を使って押し上げます。"},deadlift:{name:"デッドリフト",bodyPart:"背中",equipment:"バーベル",primaryMuscles:"ポステリアチェーン · 背中 · 体幹",description:"バーベルの近くに立ち、背中をまっすぐに保ちながら股関節と膝を同時に伸ばし、コントロールして下ろします。"},lateral_raise:{name:"ダンベルサイドレイズ",bodyPart:"肩",equipment:"ダンベル",primaryMuscles:"三角筋中部",description:"肘を軽く曲げ、ダンベルを肩の高さ付近まで横に上げてから、コントロールして下ろします。"},barbell_squat:{name:"バーベルスクワット",bodyPart:"脚",equipment:"バーベル",primaryMuscles:"大腿四頭筋 · 臀筋 · 体幹",description:"体幹を安定させ、膝をつま先の方向に合わせてしゃがみ、コントロールして立ち上がります。"},plank:{name:"プランク",bodyPart:"体幹",equipment:"自重",primaryMuscles:"腹筋 · 腹斜筋 · 体幹安定",description:"前腕で体を支えて一直線を保ち、腰が落ちないように体幹を引き締めます。"}}},eg={zh:{},en:{手臂:"Arms",全身:"Full Body",绳索:"Cable",器械:"Machine",壶铃:"Kettlebell"},ja:{手臂:"腕",全身:"全身",绳索:"ケーブル",器械:"マシン",壶铃:"ケトルベル"}};function El(e){return e.trim().replace(/\s+/g," ").toLowerCase()}function _a(e,n){let t=new Map,r=new Map;if(e.some(o=>!o.exerciseSyncId&&o.exerciseId==null))for(let o of n)for(let i of[o.chineseName,o.englishName]){let a=El(i);a&&r.set(a,r.has(a)&&r.get(a)!==o.id?null:o.id)}return e.forEach((o,i)=>{let a=o.exerciseSyncId?n.find(d=>d.syncId===o.exerciseSyncId)?.id:o.exerciseId??r.get(El(o.exerciseName));a!=null&&t.set(a,i)}),t}function kr(e,n="zh"){if(e.isCustom||e.remoteId==null)return null;let t=$u[e.remoteId];return t?Gi[n]?.[t]??Gi.zh[t]??null:null}function vr(e,n="zh"){let t=Gi.zh,r=Gi[n]??t;for(let o of Object.keys(t)){let i=t[o],a=r[o];if(a){if(i.bodyPart===e)return a.bodyPart;if(i.equipment===e)return a.equipment}}return eg[n]?.[e]??e}function Vi(e,n="zh"){let t=kr(e,n);return t?t.name:e.chineseName.trim()||e.englishName.trim()}function Pl(e,n="zh"){let t=e.equipment.trim();return t?kr(e,n)?.equipment??vr(t,n):""}function $a(e,n="zh"){let t=kr(e,n),r=e.bodyPart.trim(),o=e.equipment.trim(),i=[];return r&&i.push(t?.bodyPart??vr(r,n)),o&&i.push(t?.equipment??vr(o,n)),i.filter(a=>a.trim().length>0).join(" · ")}function es(e,n="zh"){let t=kr(e,n);if(t&&t.description.trim().length>0)return t.description.trim();let r=e.description.trim();return r.length>0?r:e.primaryMuscles.trim()}function Dl(e,n="zh"){let r=kr(e,n)?.name.trim()??"";if(r.length>0)return Array.from(r)[0].toUpperCase();let o=e.chineseName.trim()||e.bodyPart.trim();return o?Array.from(o)[0]:"动"}function ts(e,n,t="zh"){let r=n.trim().toLowerCase();if(!r)return!0;let o=kr(e,t),i=vr(e.bodyPart.trim(),t),a=vr(e.equipment.trim(),t),d=[e.chineseName,e.englishName,e.bodyPart,e.equipment,e.primaryMuscles,e.description??"",o?.name??"",o?.description??"",i,a].join(" ").toLowerCase();return r.split(/\s+/).every(g=>d.includes(g))}function Bl(e,n="",t="zh"){let r=n.trim().toLowerCase(),o=new Map;for(let g of e){if(r.length>0&&!ts(g,r,t))continue;let s=g.bodyPart.trim(),u=o.get(s);u?u.push(g):o.set(s,[g])}let i=[];for(let g of Za){let s=o.get(g);s&&s.length>0&&(i.push({partKey:g,exercises:s}),o.delete(g))}let a=[...o.keys()].filter(g=>g.length>0).sort((g,s)=>g<s?-1:g>s?1:0);for(let g of a){let s=o.get(g);s&&s.length>0&&(i.push({partKey:g,exercises:s}),o.delete(g))}let d=o.get("");return d&&d.length>0&&i.push({partKey:"",exercises:d}),i}function Il(e,n,t="zh"){let r=n.trim().toLowerCase();if(!r)return!0;for(let o of e){if(o.chineseName.trim().toLowerCase()===r||o.englishName.trim().toLowerCase()===r)return!0;let i=kr(o,t)?.name.trim().toLowerCase();if(i&&i===r)return!0}return!1}function Nl(e,n){let t=n.trim();if(!t||!e)return[{text:e,matched:!1}];let r=e.toLowerCase(),o=t.toLowerCase(),i=[],a=0;for(;a<e.length;){let d=r.indexOf(o,a);if(d<0){i.push({text:e.slice(a),matched:!1});break}d>a&&i.push({text:e.slice(a,d),matched:!1}),i.push({text:e.slice(d,d+t.length),matched:!0}),a=d+t.length}return i.length>0?i:[{text:e,matched:!1}]}import{Button as Ql,Canvas as Ag,DragGesture as Ul,HStack as Yl,Image as Sg,RoundedRectangle as Vo,Spacer as As,Picker as Tg,SVG as Eg,Text as Ko,VStack as Go,ZStack as Ss,useEffect as Cg,useRef as Jo,useState as Zi}from"scripting";var Ki={home:`<svg width="23" height="23" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M24 50L48 27L72 50" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M32 50V70H64V50" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M42 70V58H54V70" stroke="currentColor" stroke-opacity="0.72" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="48" cy="45" r="4.4" fill="currentColor"/>
</svg>`,plan:`<svg width="23" height="23" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M29 30H67" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M29 48H67" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M29 66H55" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M23 30H29" stroke="currentColor" stroke-opacity="0.72" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M23 48H29" stroke="currentColor" stroke-opacity="0.72" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M23 66H29" stroke="currentColor" stroke-opacity="0.72" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="67" cy="66" r="4.4" fill="currentColor"/>
</svg>`,exercises:`<svg width="23" height="23" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M31 29H65V45H31Z" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M31 51H65V67H31Z" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M39 37H57" stroke="currentColor" stroke-opacity="0.72" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M39 59H57" stroke="currentColor" stroke-opacity="0.72" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="48" cy="48" r="4.4" fill="currentColor"/>
</svg>`,profile:`<svg width="23" height="23" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="48" cy="36" r="12" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M26 72C31 59 39 53 48 53C57 53 65 59 70 72" stroke="currentColor" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M48 24V18" stroke="currentColor" stroke-opacity="0.72" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M36 41L31 45" stroke="currentColor" stroke-opacity="0.72" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M60 41L65 45" stroke="currentColor" stroke-opacity="0.72" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="48" cy="36" r="4" fill="currentColor"/>
</svg>`},Rl={home:Ki.home.replace(/currentColor/g,"#FFFFFF"),plan:Ki.plan.replace(/currentColor/g,"#FFFFFF"),exercises:Ki.exercises.replace(/currentColor/g,"#FFFFFF"),profile:Ki.profile.replace(/currentColor/g,"#FFFFFF")};var tg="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",jo;function Ml(){if(jo!==void 0)return jo;try{let e=Data.fromBase64String(tg);jo=e?UIImage.fromData(e):null}catch{jo=null}return jo}var Ll={brightness:"light",bg:"#FFFFFF",surface:"#F6F6F7",panel:"#F6F6F7",elevated:"#FFFFFF",fg:"#1F1A17",muted:"#6B6B71",subtle:"#A2A2A8",border:"#E6E6E9",accent:"#D86F32",accentPressed:"#BF5D26",accentSoft:"#D86F3224",danger:"#C94A3A",dangerSoft:"#C94A3A14",success:"#3F8F5B",warn:"#B88221",controlOverlay:"#EFEFF1",controlOverlayFg:"#3A3A40",controlOverlayMuted:"#7A7A80",controlOverlayBorder:"#E1E1E5",segmentedTrack:"#1F1A170F"},Hl={brightness:"dark",bg:"#17171F",surface:"#242431",panel:"#1D1D28",elevated:"#2B2B39",fg:"#F2F0ED",muted:"#AAA5B6",subtle:"#8B8998",border:"#383747",accent:"#E8793A",accentPressed:"#FF8A4D",accentSoft:"#E8793A26",danger:"#ED3B4D",dangerSoft:"#ED3B4D14",success:"#5FAA73",warn:"#E2AA45",controlOverlay:"#242431",controlOverlayFg:"#F2F0ED",controlOverlayMuted:"#AAA5B6",controlOverlayBorder:"#383747",segmentedTrack:"#F2F0ED0F"};function Ce(e){return{colors:[e.brightness==="dark"?"#282835":"#FAFAFB",e.surface],startPoint:"top",endPoint:"bottom"}}var Ol={sm:10,md:14,lg:18,xl:24,pill:999,card:24,input:14,compactInput:10,button:18,status:999,sheet:28,poster:18};var _={pageInset:16,cardPadding:18,componentGap:16,compactGap:8,formGap:14,tabletShortestSide:700,workoutMaxWidth:460,workoutTitleFontSize:17,scrubberHeight:26,posterWidth:340,posterHeight:544,posterExportWidth:1080,posterExportHeight:1728},Jn={pageTitle:28,cardTitle:18,body:14,bodyMuted:13,label:12,metric:20,time:16,button:15,workoutNumber:38,timerNumber:34,sideNavLabel:12};function Wl(e){return e*.2237}function Fl(e,n=!0){return e==="light"?Ll:e==="dark"||n?Hl:Ll}function Pg(e){return Array.isArray(e)?e.filter(n=>n!=null&&typeof n!="boolean"):e!=null&&typeof e!="boolean"?e:void 0}function $i({tabKey:e}){return<Eg code={Rl[e]}renderingMode="template"antialiased={!0}/>}var _i=68,Xl=8,qi=_i+Xl;function Wt({palette:e,radius:n,tint:t}){let r=e.brightness==="dark";return<Vo cornerRadius={n}style="continuous"fill="thinMaterial"overlay={<Vo cornerRadius={n}style="continuous"fill={t?{color:t,opacity:.94}:r?"rgba(32,32,45,0.80)":"rgba(255,255,255,0.62)"}stroke={{shapeStyle:r?"rgba(255,255,255,0.15)":"rgba(31,26,23,0.09)",strokeStyle:{lineWidth:1}}}/>}shadow={{color:r?"rgba(0,0,0,0.28)":"rgba(0,0,0,0.09)",radius:n<=24?8:16,y:n<=24?4:8}}allowsHitTesting={!1}/>}function Jl({tabs:e,selected:n,onSelect:t,palette:r,reduceMotion:o,availableWidth:i}){let d=_.pageInset,g=Math.max(0,i-2*d),s=Math.max(0,g-8-2*(e.length-1))/e.length;return<Yl spacing={2}frame={{width:g,height:62}}background={<Wt palette={r}radius={31}/>}>
      {e.map(({key:u,title:l})=>{let f=u===n,p=f?r.accent:r.muted;return<Ql key={u}buttonStyle="plain"action={()=>t(u)}>
            <Go spacing={3}frame={{width:s,height:54}}foregroundStyle={p}background={f?{color:r.accent,opacity:.15}:"clear"}clipShape={{type:"capsule",style:"continuous"}}contentShape={{type:"rect",cornerRadius:0}}animation={o?void 0:{animation:Animation.easeOut(.16),value:f}}>
              <$i tabKey={u}/>
              <Ko font={11}fontWeight="semibold"lineLimit={1}foregroundStyle={p}>{l}</Ko>
            </Go>
          </Ql>})}
    </Yl>}function Gl({tabs:e,selected:n,onSelect:t,palette:r,reduceMotion:o}){let[i,a]=Zi(null),d=s=>Math.max(0,Math.min((e.length-1)*qi,s-_i/2)),g=i??e.findIndex(s=>s.key===n)*qi;return<Go spacing={24}padding={{top:18}}frame={{width:104}}>
      <Qr size={40}palette={r}/>
      <Ss alignment="top"padding={4}background={<Wt palette={r}radius={22}/>}>
        <Vo cornerRadius={18}fill={{color:r.accent,opacity:.15}}frame={{width:80,height:_i}}offset={{x:0,y:g}}animation={o||i!==null?void 0:{animation:Animation.easeOut(.16),value:g}}allowsHitTesting={!1}/>
        <Go spacing={Xl}simultaneousGesture={Ul({minDistance:6,coordinateSpace:"local"}).onChanged(({location:s})=>a(d(s.y))).onEnded(({location:s})=>{a(null),t(e[Math.round(d(s.y)/qi)].key)})}>
          {e.map(({key:s,title:u},l)=><Ql key={s}buttonStyle="plain"action={()=>t(s)}>
              <Go spacing={5}frame={{width:80,height:_i}}contentShape={{type:"rect",cornerRadius:18}}foregroundStyle={l===Math.round(g/qi)?r.accent:r.muted}>
                <$i tabKey={s}/>
                <Ko font={12}fontWeight="semibold"lineLimit={1}>{u}</Ko>
              </Go>
            </Ql>)}
        </Go>
      </Ss>
      <As/>
    </Go>}function Qr({size:e=40,palette:n}){let t=Ml(),r=Wl(e);return t?<Sg image={t}resizable={!0}scaleToFill={!0}frame={{width:e,height:e}}clipShape={{type:"rect",cornerRadius:r,style:"continuous"}}/>:<Ss frame={{width:e,height:e}}background={n.accent}clipShape={{type:"rect",cornerRadius:r,style:"continuous"}}>
      <Ko font={Math.round(e*.45)}fontWeight="heavy"foregroundStyle="#FFFFFF">
        Y
      </Ko>
    </Ss>}function Zo({children:e,padding:n=_.cardPadding,radius:t=Ol.card,glass:r=!1,palette:o}){let i=Pg(e);return<Go alignment="leading"spacing={_.compactGap}padding={n}frame={{maxWidth:"infinity",alignment:"leading"}}background={r?<Wt palette={o}radius={t}/>:<Vo cornerRadius={t}style="continuous"fill={Ce(o)}stroke={{shapeStyle:o.border,strokeStyle:{lineWidth:.8}}}/>}>
      {i}
    </Go>}function Ur({options:e,selected:n,onSelect:t}){return<Tg title=""value={n}onChanged={r=>{let o=e.find(i=>i.value===r);o&&o.value!==n&&t(o.value)}}pickerStyle="segmented"frame={{maxWidth:"infinity"}}>
      {e.map(({value:r,label:o})=><Ko key={r}tag={r}>{o}</Ko>)}
    </Tg>}function Ao({title:e,holdHint:n,durationMs:t=850,danger:r=!0,expand:o=!0,locale:i="zh",onConfirm:a,palette:d}){let[g,s]=Zi(0),[u,l]=Zi(!1),[f,p]=Zi(0),h=Jo(!1),m=Jo(!1),y=Jo(null),b=Jo(null),x=Jo([]),A=n??te(i,"请长按不放以确认","Hold to confirm","長押しして確定"),v=r?d.danger:d.fg,P=r?d.brightness==="light"?"rgba(201, 74, 58, 0.16)":"rgba(237, 59, 77, 0.16)":d.brightness==="light"?"rgba(216, 111, 50, 0.16)":"rgba(232, 121, 58, 0.16)";function D(){for(let E of x.current)clearTimeout(E);x.current=[]}function T(){y.current&&(clearInterval(y.current),y.current=null),b.current&&(clearTimeout(b.current),b.current=null),D()}Cg(()=>()=>T(),[]);function S(){l(!0),D();let E=[-7,7,-5,4,-2,0];x.current=E.map((I,B)=>setTimeout(()=>p(I),B*50)),b.current&&clearTimeout(b.current),b.current=setTimeout(()=>{l(!1)},1600)}function w(){if(h.current)return;h.current=!0,m.current=!1,l(!1);let E=Date.now();HapticFeedback.lightImpact(),y.current&&clearInterval(y.current),y.current=setInterval(()=>{if(!h.current)return;let I=Math.min(1,(Date.now()-E)/t);s(I),I>=1&&!m.current&&(m.current=!0,h.current=!1,y.current&&(clearInterval(y.current),y.current=null),HapticFeedback.mediumImpact(),a(),s(0))},24)}function k(E){h.current&&(h.current=!1,y.current&&(clearInterval(y.current),y.current=null),s(0),E&&!m.current&&S())}return<Yl spacing={0}padding={{horizontal:20}}frame={o?{maxWidth:"infinity",height:50}:{minWidth:96,height:50}}background={<Ss alignment="leading"background={d.surface}>
          <Ag opaque={!1}allowsHitTesting={!1}draw={(E,I)=>{g<=0||(E.fillStyle=P,E.fillRect(0,0,I.width*Math.min(1,g),I.height))}}/>
        </Ss>}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Vo cornerRadius={16}style="continuous"fill="clear"stroke={{shapeStyle:d.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}contentShape={{type:"rect",cornerRadius:16}}offset={{x:f,y:0}}animation={{animation:Animation.easeOut(.12),value:f}}gesture={Ul({minDistance:0}).onChanged(E=>{if(Math.hypot(E.translation.width,E.translation.height)>16){k(!0);return}!h.current&&!m.current&&w()}).onEnded(()=>{m.current||k(!0),m.current=!1})}>
      {o?<As/>:null}
      <Ko font={Jn.button}fontWeight="heavy"foregroundStyle={v}lineLimit={1}>
        {u?A:e}
      </Ko>
      {o?<As/>:null}
    </Yl>}function wo(e){return e.brightness==="light"?"rgba(216, 111, 50, 0.14)":"rgba(232, 121, 58, 0.16)"}function Rg(e){return e.brightness==="light"?"rgba(63, 143, 91, 0.10)":"rgba(95, 170, 115, 0.14)"}function Mg(e){return e.brightness==="light"?"rgba(230, 230, 233, 0.70)":"rgba(56, 55, 71, 0.70)"}function Yr({radius:e,color:n,lineWidth:t=1}){return<So cornerRadius={e}style="continuous"fill="clear"stroke={{shapeStyle:n,strokeStyle:{lineWidth:t}}}allowsHitTesting={!1}/>}function Lg({text:e,query:n,palette:t}){let r=n.trim();if(!r)return<We font={15}fontWeight="medium"foregroundStyle={t.fg}lineLimit={1}>
        {e}
      </We>;let o=Nl(e,r),i=wo(t);return<We font={15}fontWeight="medium"foregroundStyle={t.fg}lineLimit={1}styledText={{content:o.map(a=>a.matched?{content:a.text,bold:!0,foregroundColor:t.accent,backgroundColor:i}:a.text)}}/>}function Zl({exercises:e,locale:n,palette:t,lastSavedEvent:r=null,deletingExerciseId:o=null,onOpenSheet:i}){let[a,d]=Kt(""),[g,s]=Kt(null),[u,l]=Kt(null),f=Ng(null);Ig(()=>{if(r)return d(""),s(r.bodyPart.trim()),l(r.id),f.current&&clearTimeout(f.current),f.current=setTimeout(()=>{l(null)},1400),()=>{f.current&&(clearTimeout(f.current),f.current=null)}},[r?.token]);let p=a.trim(),h=p.length>0,m=Bl(e,p,n),y=Il(e,p,n),b=h&&!y,x=Mg(t),A=wo(t);return<Pt palette={t}>
      <Me alignment="leading"spacing={0}padding={{leading:_.pageInset,trailing:_.pageInset,top:12,bottom:28}}>
        {}
        <At padding={{bottom:14}}frame={{maxWidth:"infinity"}}>
          <We font={28}fontWeight="bold"foregroundStyle={t.fg}>
            {c(n,"exerciseLibrary")}
          </We>
          <Ft/>
          <Cn action={()=>i({exercise:null})}buttonStyle="plain"accessibilityLabel={c(n,"exerciseAdd")}>
            <Rn systemName="plus"font={22}fontWeight="medium"foregroundStyle={t.fg}frame={{width:36,height:36}}/>
          </Cn>
        </At>

        {}
        <At spacing={12}padding={{horizontal:16,vertical:11}}frame={{maxWidth:"infinity"}}background={Ce(t)}clipShape={{type:"rect",cornerRadius:22,style:"continuous"}}overlay={<Yr radius={22}color={t.border}/>}>
          <Rn systemName="magnifyingglass"font={17}foregroundStyle={t.muted}/>
          <_o title={c(n,"exerciseSearchOrCreateHint")}prompt={c(n,"exerciseSearchOrCreateHint")}value={a}onChanged={d}font={16}foregroundStyle={t.fg}tint={t.accent}/>
          {a.length>0?<Cn action={()=>d("")}buttonStyle="plain"accessibilityLabel={c(n,"commonCancel")}>
              <To frame={{width:24,height:24}}background={t.muted}clipShape="circle">
                <Rn systemName="xmark"font={11}fontWeight="bold"foregroundStyle="#FFFFFF"/>
              </To>
            </Cn>:null}
        </At>

        <Me frame={{height:14}}/>

        {m.length===0&&!b?<Me alignment="center"spacing={0}padding={18}frame={{maxWidth:"infinity"}}background={t.panel}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Yr radius={24}color={t.border}/>}>
            <To frame={{width:42,height:42}}background={t.brightness==="light"?"rgba(107, 107, 113, 0.12)":"rgba(170, 165, 182, 0.14)"}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}>
              <Rn systemName="list.bullet"font={18}foregroundStyle={t.muted}/>
            </To>
            <Me frame={{height:10}}/>
            <We font={13}foregroundStyle={t.muted}multilineTextAlignment="center">
              {c(n,"exerciseEmpty")}
            </We>
            <Me frame={{height:12}}/>
            <Cn action={()=>i({exercise:null})}buttonStyle="plain">
              <We font={15}fontWeight="heavy"foregroundStyle={t.accent}>
                {c(n,"commonAdd")}
              </We>
            </Cn>
          </Me>:<Me alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}background={Ce(t)}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Yr radius={24}color={t.border}/>}>
            {m.map((v,P)=>{let D=h||g===v.partKey,T=v.partKey.length===0?c(n,"exerciseUncategorized"):vr(v.partKey,n);return<Me key={v.partKey||"__uncategorized__"}alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
                  {}
                  <Cn action={()=>{h||(HapticFeedback.selection(),s(S=>S===v.partKey?null:v.partKey))}}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
                    <At spacing={0}padding={{horizontal:18}}frame={{maxWidth:"infinity",height:54}}background="rgba(0, 0, 0, 0.001)">
                      <We font={16}fontWeight="heavy"foregroundStyle={t.fg}lineLimit={1}>
                        {T}
                      </We>
                      <Ft/>
                      <We font={15}fontWeight="bold"fontWidth="condensed"monospacedDigit={!0}foregroundStyle={D?t.fg:t.subtle}>
                        {String(v.exercises.length)}
                      </We>
                      <Rn systemName="chevron.right"font={13}fontWeight="semibold"foregroundStyle={t.subtle}padding={{leading:10}}rotationEffect={D?90:0}animation={{animation:Animation.smooth({duration:.28}),value:D}}/>
                    </At>
                  </Cn>

                  {}
                  {D?<Me alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
                      {v.exercises.map((S,w)=>{let k=w===v.exercises.length-1,E=u!=null&&S.id===u,I=o!=null&&S.id===o,B=Vi(S,n),Y=Pl(S,n);return<Cn key={S.id}action={()=>i({exercise:S})}buttonStyle="plain"frame={{maxWidth:"infinity"}}opacity={I?0:1}animation={{animation:Animation.easeOut(.22),value:I}}>
                            <At alignment="firstTextBaseline"spacing={10}padding={{leading:18,trailing:18,top:9,bottom:k?16:9}}frame={{maxWidth:"infinity",alignment:"leading"}}background={E?A:"rgba(0, 0, 0, 0.001)"}animation={{animation:Animation.easeOut(.5),value:E}}>
                              <Lg text={B}query={p}palette={t}/>
                              <Ft/>
                              {Y.length>0?<We font={12}foregroundStyle={t.subtle}lineLimit={1}>
                                  {Y}
                                </We>:null}
                            </At>
                          </Cn>})}
                    </Me>:null}

                  {P<m.length-1||b?<Es fill={x}frame={{maxWidth:"infinity",height:1}}/>:null}
                </Me>})}

            {}
            {b?<Cn action={()=>i({exercise:null,initialName:p})}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
                <At spacing={8}padding={{horizontal:18}}frame={{maxWidth:"infinity",height:54}}background="rgba(0, 0, 0, 0.001)">
                  <Rn systemName="plus"font={16}fontWeight="bold"foregroundStyle={t.accent}/>
                  <We font={15}fontWeight="heavy"foregroundStyle={t.accent}lineLimit={1}>
                    {c(n,"exerciseCreateInline",{name:p})}
                  </We>
                  <Ft/>
                </At>
              </Cn>:null}
          </Me>}
      </Me>
    </Pt>}function Vl({label:e,onPressed:n,primary:t=!1,danger:r=!1,enabled:o=!0,palette:i}){let a=t?"#FFFFFF":r?i.danger:i.fg,d=t?i.accent:i.surface;return<Cn action={()=>{o&&n()}}buttonStyle="plain"disabled={!o}frame={{maxWidth:"infinity"}}opacity={o?1:.4}>
      <At padding={{horizontal:16}}frame={{maxWidth:"infinity",height:50}}background={d}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={t?void 0:<Yr radius={16}color={i.border}/>}>
        <Ft/>
        <We font={15}fontWeight="heavy"foregroundStyle={a}lineLimit={1}>
          {e}
        </We>
        <Ft/>
      </At>
    </Cn>}function Kl({presets:e,value:n,locale:t,customHint:r,palette:o,onChanged:i}){let[a,d]=Kt(!1),[g,s]=Kt(""),u=n?.trim()??"",f=u.length>0&&!e.includes(u)?[...e,u]:[...e],p=wo(o);function h(){if(!a)return;let m=g.trim();if(d(!1),s(""),!m)return;let y=m.toLowerCase();for(let b of e){let x=vr(b,t);if(b.toLowerCase()===y||x.toLowerCase()===y){i(b);return}}if(u&&u.toLowerCase()===y){i(u);return}i(m)}return<Me alignment="leading"spacing={8}frame={{maxWidth:"infinity"}}>
      <Bg spacing={8}>
        {f.map(m=>{let y=m===u,b=vr(m,t);return<Cn key={m}action={()=>{HapticFeedback.selection(),i(y?null:m)}}buttonStyle="plain">
              <At padding={{horizontal:14}}frame={{height:34}}background={y?p:o.surface}clipShape={{type:"capsule",style:"continuous"}}overlay={<So cornerRadius={17}style="continuous"fill="clear"stroke={{shapeStyle:y?o.accent:o.border,strokeStyle:{lineWidth:y?1.5:1}}}allowsHitTesting={!1}/>}>
                <We font={14}fontWeight="bold"foregroundStyle={y?o.accent:o.fg}lineLimit={1}>
                  {b}
                </We>
              </At>
            </Cn>})}
      </Bg>

      {a?<At spacing={8}frame={{maxWidth:"infinity"}}>
          <At padding={{horizontal:14}}frame={{maxWidth:"infinity",height:34}}background={o.elevated}clipShape={{type:"capsule",style:"continuous"}}overlay={<So cornerRadius={17}style="continuous"fill="clear"stroke={{shapeStyle:o.accent,strokeStyle:{lineWidth:1.5}}}allowsHitTesting={!1}/>}>
            <_o title={r}prompt={r}value={g}onChanged={s}autofocus={!0}onSubmit={h}onBlur={h}font={14}foregroundStyle={o.fg}tint={o.accent}/>
          </At>
          <Cn action={h}buttonStyle="plain">
            <To frame={{width:34,height:34}}background={o.accent}clipShape="circle">
              <Rn systemName="checkmark"font={13}fontWeight="bold"foregroundStyle="#FFFFFF"/>
            </To>
          </Cn>
        </At>:<Cn action={()=>{s(""),d(!0)}}buttonStyle="plain"frame={{maxWidth:"infinity"}}accessibilityLabel={c(t,"exerciseAddCustomChip")}>
          <At frame={{maxWidth:"infinity",height:34}}background={Ce(o)}clipShape={{type:"capsule",style:"continuous"}}overlay={<So cornerRadius={17}style="continuous"fill="clear"stroke={{shapeStyle:o.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
            <Ft/>
            <We font={14}fontWeight="bold"foregroundStyle={o.muted}>
              +
            </We>
            <Ft/>
          </At>
        </Cn>}
    </Me>}function Ts({label:e,optional:n,palette:t}){return<At spacing={5}alignment="center">
      <We font={12}fontWeight="heavy"foregroundStyle={t.muted}>
        {e}
      </We>
      {n?<We font={12}fontWeight="bold"foregroundStyle={t.subtle}>
          {n}
        </We>:null}
      <Ft/>
    </At>}function _l({exercise:e,initialName:n,repo:t,dataImagesDir:r,locale:o,palette:i,isLandscapeTablet:a=!1,onDismiss:d,onSaved:g,onDelete:s}){let[u,l]=Kt(e==null),[f,p]=Kt(!1),h=e?kr(e,o):null,[m,y]=Kt(()=>n??h?.name??e?.chineseName??""),[b,x]=Kt(()=>{let U=e?.bodyPart.trim()??"";return U.length>0?U:null}),[A,v]=Kt(()=>{let U=e?.equipment.trim()??"";return U.length>0?U:null}),[P,D]=Kt(()=>h?.description??e?.description??""),[T,S]=Kt(!1),[w,k]=Kt(!1);async function E(){let U=m.trim();if(!(!U||f)){p(!0);try{let K=await t.saveExercise({id:e?.id,syncId:e?.syncId,remoteId:e?.remoteId??null,chineseName:U,englishName:e?.englishName??"",bodyPart:(b??"").trim(),equipment:(A??"").trim(),primaryMuscles:e?.primaryMuscles??"",description:P.trim(),imagePaths:e?.imagePaths??[],isCustom:!0});await g(K)}finally{p(!1)}}}async function I(){!e||f||await s(e)}let B=(()=>{let U=e?.imagePaths?.[0];if(!U)return null;let K=r?t.resolveImagePath(U,r):U;try{if(K&&FileManager.existsSync(K))return K}catch{return null}return null})(),Y=m.trim().length>0&&!f,j=e?Vi(e,o):"",R=!!(e&&!h&&e.englishName.trim().length>0),L=e?$a(e,o):"",$=e?es(e,o):"";return<To alignment="bottom"frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
      {}
      <Es fill="rgba(0, 0, 0, 0.34)"frame={{maxWidth:"infinity",maxHeight:"infinity"}}onTapGesture={()=>{f||d()}}/>

      {}
      <Me alignment="center"spacing={0}padding={{leading:8,trailing:8,bottom:8}}frame={{maxWidth:a?520:"infinity"}}>
        <Me alignment="leading"spacing={0}padding={{leading:20,trailing:20,top:10,bottom:22}}frame={{maxWidth:"infinity"}}background={i.elevated}clipShape={{type:"rect",cornerRadius:28,style:"continuous"}}overlay={<Yr radius={28}color={i.border}/>}shadow={{color:"rgba(0, 0, 0, 0.22)",radius:24,y:12}}>
          {}
          <At frame={{maxWidth:"infinity"}}padding={{bottom:14}}background="rgba(0, 0, 0, 0.001)"gesture={Dg({minDistance:8}).onEnded(U=>{!f&&U.translation.height>44&&d()})}>
            <Ft/>
            <So cornerRadius={3}fill={i.border}frame={{width:38,height:5}}/>
            <Ft/>
          </At>

          {u||e==null?<Me alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
              <_o title={c(o,"exerciseNamePlaceholder")}prompt={c(o,"exerciseNamePlaceholder")}value={m}onChanged={y}autofocus={e==null&&!(n??"").trim()}onFocus={()=>S(!0)}onBlur={()=>S(!1)}font={24}fontWeight="heavy"foregroundStyle={i.fg}tint={i.accent}padding={{top:4,bottom:8}}/>
              <Es fill={T?i.accent:i.border}frame={{maxWidth:"infinity",height:1.5}}/>

              <Me frame={{height:18}}/>
              <Ts label={c(o,"exerciseBodyPartHint")}palette={i}/>
              <Me frame={{height:8}}/>
              <Kl presets={Za}value={b}locale={o}customHint={c(o,"exerciseBodyPartHint")}palette={i}onChanged={x}/>

              <Me frame={{height:18}}/>
              <Ts label={c(o,"exerciseEquipmentHint")}palette={i}/>
              <Me frame={{height:8}}/>
              <Kl presets={Cl}value={A}locale={o}customHint={c(o,"exerciseEquipmentHint")}palette={i}onChanged={v}/>

              <Me frame={{height:18}}/>
              <Ts label={c(o,"exerciseDescription")}optional={c(o,"exerciseOptionalLabel")}palette={i}/>
              <Me frame={{height:8}}/>
              <Me alignment="leading"padding={{horizontal:14,vertical:12}}frame={{maxWidth:"infinity",minHeight:88,alignment:"topLeading"}}background={Ce(i)}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Yr radius={16}color={w?i.accent:i.border}lineWidth={w?1.5:1}/>}>
                <_o title={c(o,"exerciseDescriptionPlaceholder")}prompt={c(o,"exerciseDescriptionPlaceholder")}value={P}onChanged={D}axis="vertical"lineLimit={{min:3,max:5}}onFocus={()=>k(!0)}onBlur={()=>k(!1)}font={15}foregroundStyle={i.fg}tint={i.accent}/>
              </Me>

              <Me frame={{height:22}}/>
              <Vl label={c(o,"commonSave")}primary={!0}enabled={Y}palette={i}onPressed={()=>{E()}}/>
            </Me>:<Me alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
              <We font={24}fontWeight="heavy"foregroundStyle={i.fg}>
                {j}
              </We>
              {R?<We font={13}foregroundStyle={i.muted}padding={{top:4}}>
                  {e.englishName}
                </We>:null}

              {L.length>0||B?<At spacing={12}padding={{top:12}}>
                  {B?<Rn filePath={B}resizable={!0}scaleToFill={!0}frame={{width:54,height:54}}background={wo(i)}clipShape={{type:"rect",cornerRadius:18,style:"continuous"}}/>:null}
                  {L.length>0?<At padding={{horizontal:12}}frame={{height:30}}background={wo(i)}clipShape={{type:"capsule",style:"continuous"}}>
                      <We font={13}fontWeight="heavy"foregroundStyle={i.accent}lineLimit={1}>
                        {L}
                      </We>
                    </At>:null}
                  <Ft/>
                </At>:null}

              {$.length>0?<We font={15}foregroundStyle={i.fg}lineSpacing={4}padding={{top:14}}>
                  {$}
                </We>:null}

              <Me frame={{height:22}}/>
              <At spacing={10}frame={{maxWidth:"infinity"}}>
                <Vl label={c(o,"commonEdit")}palette={i}onPressed={()=>l(!0)}/>
                <Ao title={c(o,"commonDelete")}holdHint={c(o,"exerciseHoldToDelete")}durationMs={900}danger={!0}expand={!1}locale={o}palette={i}onConfirm={()=>{I()}}/>
              </At>
            </Me>}
        </Me>
      </Me>
    </To>}function Eo({title:e,exercises:n,locale:t,palette:r,selectedBlocks:o,selectedCount:i=0,onPick:a,onToggle:d,onCancel:g}){let[s,u]=Kt(""),l=o!=null,f=n.filter(m=>ts(m,s,t)),p=wo(r),h=Rg(r);return<Me alignment="leading"spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={r.bg}>
      {}
      <At spacing={8}padding={{horizontal:12}}frame={{maxWidth:"infinity",height:54}}background={r.accent}>
        <Cn action={g}buttonStyle="plain">
          <Rn systemName="chevron.left"font={18}fontWeight="semibold"foregroundStyle="#FFFFFF"frame={{width:36,height:36}}/>
        </Cn>
        <We font={17}fontWeight="semibold"foregroundStyle="#FFFFFF"lineLimit={1}>
          {e??c(t,"planAddFromLibrary")}
        </We>
        <Ft/>
        {l?<We font={14}fontWeight="heavy"foregroundStyle="#FFFFFF"padding={{trailing:4}}>
            {c(t,"planSelectedCount",{count:i})}
          </We>:null}
      </At>

      {}
      <Me padding={{leading:_.pageInset,trailing:_.pageInset,top:16,bottom:8}}frame={{maxWidth:"infinity"}}>
        <At spacing={12}padding={{horizontal:16,vertical:11}}frame={{maxWidth:"infinity"}}background={Ce(r)}clipShape={{type:"capsule",style:"continuous"}}overlay={<So cornerRadius={24}style="continuous"fill="clear"stroke={{shapeStyle:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
          <Rn systemName="magnifyingglass"font={17}foregroundStyle={r.muted}/>
          <_o title={c(t,"planSearchLibrary")}prompt={c(t,"planSearchLibrary")}value={s}onChanged={u}font={16}foregroundStyle={r.fg}tint={r.accent}/>
          {s.length>0?<Cn action={()=>u("")}buttonStyle="plain">
              <To frame={{width:24,height:24}}background={r.muted}clipShape="circle">
                <Rn systemName="xmark"font={11}fontWeight="bold"foregroundStyle="#FFFFFF"/>
              </To>
            </Cn>:null}
        </At>
      </Me>

      {f.length===0?<Me alignment="center"padding={32}frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
          <Ft/>
          <We font={14}foregroundStyle={r.muted}multilineTextAlignment="center">
            {c(t,"planNoMatchingExercise")}
          </We>
          <Ft/>
        </Me>:<Pt palette={r}>
          <Me alignment="leading"spacing={10}padding={{leading:_.pageInset,trailing:_.pageInset,top:8,bottom:28}}>
            {f.map(m=>{let y=Vi(m,t),b=$a(m,t),x=es(m,t),A=[b,x].filter(Boolean).join(" · "),v=o?.has(m.id),P=Dl(m,t);return<Cn key={m.id}action={()=>{HapticFeedback.selection(),l&&d?d(m):a&&a(m)}}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
                  <At spacing={12}padding={14}frame={{maxWidth:"infinity",alignment:"leading"}}background={Ce(r)}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Yr radius={16}color={r.border}/>}>
                    <To frame={{width:40,height:40}}background={p}clipShape="circle">
                      <We font={15}fontWeight="heavy"foregroundStyle={r.accent}>
                        {P}
                      </We>
                    </To>

                    <Me alignment="leading"spacing={2}>
                      <We font={15}fontWeight="semibold"foregroundStyle={r.fg}lineLimit={1}>
                        {y}
                      </We>
                      <We font={12}foregroundStyle={r.muted}lineLimit={1}>
                        {A||c(t,"notCategorized")}
                      </We>
                    </Me>

                    <Ft/>

                    <At spacing={3}padding={{horizontal:10,vertical:7}}background={v?h:p}clipShape={{type:"capsule",style:"continuous"}}>
                      {v?<Rn systemName="checkmark"font={12}fontWeight="bold"foregroundStyle={r.success}/>:null}
                      <We font={12}fontWeight="heavy"foregroundStyle={v?r.success:r.accent}lineLimit={1}>
                        {l?v?c(t,"planAdded"):c(t,"commonAdd"):c(t,"workoutChooseExercise")}
                      </We>
                    </At>
                  </At>
                </Cn>})}
          </Me>
        </Pt>}
    </Me>}import{Button as Pn,Circle as Yf,DragGesture as Xf,GeometryReader as Ls,HStack as Dt,Image as No,LazyVGrid as Jf,RoundedRectangle as Mn,ScrollView as Gf,Spacer as Er,Text as Se,TextField as Tr,Toggle as Vf,VStack as Zt,ZStack as Rr,useState as St,useEffect as Ci}from"scripting";import{Button as Zg,Circle as _g,HStack as Ad,Image as $g,RoundedRectangle as Af,Spacer as Sd,Text as Sf,TimelineCanvas as Tf,ZStack as Ef,useCallback as Bs,useEffect as bd,useRef as Is,useState as Cf}from"scripting";function $l(e,n,t){return((3*e-3*n+1)*t+(-6*e+3*n))*t*t+3*e*t}function Hg(e,n,t){return(3*(3*e-3*n+1)*t+2*(-6*e+3*n))*t+3*e}function Og(e){let n=Math.max(0,Math.min(1,e));if(n<=0)return 0;if(n>=1)return 1;let t=n;for(let r=0;r<6;r++){let o=$l(.4,.5,t)-n;if(Math.abs(o)<1e-5)break;let i=Hg(.4,.5,t);if(Math.abs(i)<1e-6)break;t=Math.max(0,Math.min(1,t-o/i))}return $l(.3,1,t)}function Cs(e){let t=1-Math.max(0,Math.min(1,e));return 1-t*t*t}function Ps(e){let n=Math.max(0,Math.min(1,e));return n<.5?4*n*n*n:1-Math.pow(-2*n+2,3)/2}function Co(e,n,t){return e+(n-e)*t}function Wg(e,n){return e<.1?Co(.6,n*1.15,Cs(e/.1)):e<.22?Co(n*1.15,n,Cs((e-.1)/.12)):Co(n,n*.75,Cs((e-.22)/.78))}function Fg(e,n){return e<.3?Co(0,n,Ps(e/.3)):e<.65?Co(n,-n*.65,Ps((e-.3)/.35)):Co(-n*.65,n*.35,Ps((e-.65)/.35))}function zg(e,n){return e<.03?Math.max(0,Math.min(1,e/.03)):e<n?1:Math.max(0,Math.min(1,(1-e)/Math.max(.01,1-n)))}function ed(e,n,t,r,o,i,a=Math.random){let d=(g,s)=>g+a()*(s-g);for(let g=0;g<5;g++){let s=d(-1,1),u=s<0?-1:1;e.push({id:i(),mood:n,originX:t,originY:r,x0:s*6,drift:s*78,tiltDeg:d(1,4)*u,travel:450*d(.86,1),scale:d(.78,1.05),fadeAt:d(.55,.88),durationMs:d(1400,1800),delayMs:g*250,startMs:o})}e.length>60&&e.splice(0,e.length-60)}function td(e,n){let t=n-e.startMs-e.delayMs;if(t<0||t>=e.durationMs)return null;let r=t/e.durationMs,o=Og(r);return{x:e.originX+e.x0+e.drift*o,y:e.originY-e.travel*o,scale:Wg(o,e.scale),rotRad:Fg(o,e.tiltDeg)*Math.PI/180,opacity:zg(o,e.fadeAt)}}function nd(e,n){let t=0;for(let r=0;r<e.length;r++){let o=e[r];n-o.startMs<o.delayMs+o.durationMs&&(e[t++]=o)}return e.length=t,e.length}import{Canvas as Jg,TimelineCanvas as Gg,useMemo as fd}from"scripting";var rd=[.62,.34,.55,.31,.65];function od(e,n,t,r){let o=(e-Math.min(60,e*.2))/rd.length,i=Math.min(o*.76,n*.7)*(r/150),a=i*.55,d=Math.min(o/2-a,n/2-a);return{size:i,x:(t+.5)*o,y:n/2+(rd[t]-.5)*(n-2*(a+Math.min(10,d))),travel:d}}var id={good:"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",great:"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",meh:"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",sore:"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",tired:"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"};var ld={skyGreat:"#FAE0C4",skyGood:"#EEE0CA",skyMeh:"#CED3DB",skyTired:"#BEC7D3",skySore:"#C1CFE0",skyFloorMeh:.3,skyFloorSore:.5,fog:"#848E9C",fogAlpha:.95,fogEdgeAlpha:.5,rain:"#4E5C74",rainAlpha:.34,pool:"rgba(120, 152, 196, 0.30)",dropFill:"rgba(120, 152, 196, 0.75)",poolHighlight:"rgba(255, 255, 255, 0.90)",snow:"#FFFFFF",snowShadow:"rgba(60, 72, 92, 0.55)",mote:"#D86F32",glow:"#D86F32",glowAlpha:.15,leafColors:["#C9783A","#B05B2C","#7F8E4E","#D49A4E"]},Qg={skyGreat:"#2E1F1A",skyGood:"#26201C",skyMeh:"#262836",skyTired:"#161C28",skySore:"#1F283A",skyFloorMeh:0,skyFloorSore:0,fog:"#C4CAE2",fogAlpha:.6,fogEdgeAlpha:.32,rain:"#C8D6EB",rainAlpha:.42,pool:"rgba(170, 200, 240, 0.34)",dropFill:"rgba(170, 200, 240, 0.75)",poolHighlight:"rgba(190, 214, 246, 0.18)",snow:"#FFFFFF",snowShadow:"rgba(0, 0, 0, 0.35)",mote:"#FFB870",glow:"#E8793A",glowAlpha:.22,leafColors:["#E08A45","#C9693A","#A3AE6C","#E6B35E"]};function dd(e){return e?ld:Qg}function cd(e,n){switch(n){case"great":return e.skyGreat;case"good":return e.skyGood;case"meh":return e.skyMeh;case"tired":return e.skyTired;case"sore":return e.skySore}}function ud(e,n){return n==="great"?e===ld?.22:.28:n==="meh"?e.skyFloorMeh:n==="sore"?e.skyFloorSore:0}var qe=44,Ge=0,Xr=1,Gn=2,ea=3,ta=4,jr=0,na=1,ra=2,oa=3;function Ug(){return{state:Ge,kind:jr,x:0,y:0,vx:0,vy:0,r:2,age:0,life:8,twinkle:2,phase:0,sink:!1,restX:0,restTimer:0,rot:0,vr:0,flip:0,vflip:0,colorIndex:0,len:12,opacity:.8,theta:0,side:1,cornerX:0,cornerY:0,cornerRadius:28,baseX:0,amp:12,freq:.6,edgeX:0}}function Vn(e){return e.seed=e.seed*16807%2147483647,(e.seed-1)/2147483646}function V(e,n,t){return n+Vn(e)*(t-n)}function ia(e){for(let n=0;n<e.length;n++)if(e[n].state===Ge)return e[n];return null}function ei(e){let n=e.left+e.radius,t=e.right-e.radius;return{x0:n,x1:t,valid:t-n>24}}function ad(e,n){let{x0:t,x1:r}=ei(e),o=Math.max(0,Math.min(.999,(n-t)/Math.max(1,r-t)));return Math.floor(o*qe)}function aa(e,n){let{x0:t,x1:r}=ei(e);return t+(n+.5)/qe*(r-t)}function gd(e,n=1){let t=e==="tired"?132:e==="sore"?104:e==="great"?32:e==="good"?16:0,r=e==="tired"||e==="sore"?Math.max(1,Math.round(80*n)):e==="great"?Math.max(1,Math.round(26*n)):e==="good"?Math.max(1,Math.round(9*n)):0;return{mood:e,seed:e.charCodeAt(0)*997+e.charCodeAt(1)*131+17,age:0,lastTime:null,pool:Array.from({length:t},Ug),bins:new Float32Array(qe),gustTimer:6,gust:0,dripTimer:3,clumpTimer:3,targetMain:r,initialized:!1}}function $o(e,n,t,r){let o=ia(e.pool);if(o){if(e.mood==="great"){let i=V(e,6,12),a=Vn(e)<.4;o.state=Xr,o.kind=jr,o.r=V(e,.9,2.4),o.x=V(e,0,t),o.y=V(e,60,Math.max(80,r-40)),o.vx=V(e,-8,8),o.vy=a?V(e,10,20):V(e,-12,4),o.sink=a,o.life=i,o.age=n?V(e,0,i*.8):0,o.twinkle=V(e,1.5,3.5),o.phase=V(e,0,Math.PI*2)}else if(e.mood==="good")o.state=Xr,o.kind=jr,o.age=0,o.r=V(e,7,11.5),o.x=n?V(e,-20,t):V(e,-60,t*.55),o.y=n?V(e,-20,r*.9):V(e,-40,-14),o.vy=V(e,34,58),o.vx=V(e,12,30),o.rot=V(e,0,Math.PI*2),o.vr=V(e,-2.2,2.2),o.flip=V(e,0,Math.PI*2),o.vflip=V(e,2,4.2),o.colorIndex=Math.floor(Vn(e)*4)%4;else if(e.mood==="tired")o.state=Xr,o.kind=jr,o.age=0,o.vy=V(e,640,840),o.vx=-o.vy*.12,o.x=V(e,-20,t+110),o.y=n?V(e,-40,r):V(e,-80,-20),o.len=V(e,10,18),o.opacity=V(e,.45,1);else if(e.mood==="sore"){let i=V(e,1.2,3.3),a=V(e,-14,t+14);o.state=Xr,o.kind=jr,o.age=0,o.r=i,o.vy=16+i*13,o.baseX=a,o.x=a,o.y=n?V(e,-10,r):V(e,-30,-6),o.amp=V(e,8,22),o.freq=V(e,.4,.9),o.phase=V(e,0,Math.PI*2),o.opacity=V(e,.65,1)}}}function sd(e,n,t){let r=ia(e.pool);r&&(r.state=Xr,r.kind=na,r.age=0,r.x=n,r.y=t-1,r.vx=V(e,-70,70),r.vy=-V(e,70,150))}function Yg(e,n,t){let r=ia(e.pool);r&&(r.state=ea,r.kind=ra,r.age=0,r.theta=0,r.side=t,r.r=V(e,1.8,2.6),r.cornerX=t<0?n.left+n.radius:n.right-n.radius,r.cornerY=n.top+n.radius,r.cornerRadius=n.radius,r.vy=0)}function Xg(e,n,t,r,o){let i=0;for(let g=t;g<r;g++)i+=e.bins[g]*.75,e.bins[g]*=.25;let a=r-t;if(a<=0)return;let d=Math.min(12,Math.round(i/3));for(let g=0;g<d;g++){let s=ia(e.pool);if(!s)return;let u=t+Math.floor(Vn(e)*a);s.state=ea,s.kind=oa,s.age=0,s.x=aa(n,u),s.y=n.top,s.r=V(e,2.2,4.4),s.vx=o*V(e,50,95),s.vy=0,s.edgeX=o<0?n.left+4:n.right-4}}function sa(e,n,t,r,o){let i=Math.max(.001,Math.min(.05,n));if(e.age+=i,!e.initialized&&e.targetMain>0){e.initialized=!0;for(let d=0;d<e.targetMain;d++)$o(e,!0,t,r)}let a=o?ei(o):null;if(e.mood==="great"){let d=0;for(let u=0;u<e.pool.length;u++)e.pool[u].state===Gn&&d++;let g=Math.pow(.995,i*60),s=0;for(let u=0;u<e.pool.length;u++){let l=e.pool[u];if(l.state===Ge)continue;if(l.age+=i,l.state===Gn){if(!o||!a?.valid){l.state=Ge;continue}l.x=Math.max(a.x0,Math.min(a.x1,o.left+l.restX)),l.y=o.top-l.r-.5,l.restTimer-=i,l.restTimer<0&&(l.state=Xr,l.vy=-V(e,10,22),l.sink=!1);continue}let f=l.y;if(l.vx+=V(e,-18,18)*i,l.vx*=g,l.x+=l.vx*i,l.y+=l.vy*i,o&&a?.valid&&l.sink&&f<o.top-l.r-.5&&l.y>=o.top-l.r-.5&&l.x>a.x0&&l.x<a.x1&&d<5){l.state=Gn,l.restX=l.x-o.left,l.y=o.top-l.r-.5,l.restTimer=V(e,2.5,5),d++;continue}if(l.age>l.life||l.y>r+10||l.y<40){l.state=Ge;continue}s++}for(;s<e.targetMain;s++)$o(e,!1,t,r);return}if(e.mood==="good"){if(e.gustTimer-=i,e.gustTimer<0){e.gust=1.5,e.gustTimer=V(e,7,12);for(let u=0;u<e.pool.length;u++){let l=e.pool[u];l.state===Gn&&Vn(e)<.85&&(l.state=Xr,l.vx=V(e,150,230),l.vy=-V(e,40,90),l.vr=V(e,-5,5))}}e.gust=Math.max(0,e.gust-i);let d=26+Math.sin(Math.min(1,e.gust/1.5)*Math.PI)*230,g=0;for(let u=0;u<e.pool.length;u++)e.pool[u].state===Gn&&g++;let s=0;for(let u=0;u<e.pool.length;u++){let l=e.pool[u];if(l.state===Ge)continue;if(l.age+=i,l.state===Gn){if(!o||!a?.valid){l.state=Ge;continue}l.x=Math.max(a.x0,Math.min(a.x1,o.left+l.restX)),l.y=o.top-l.r*.28;continue}let f=l.y;if(l.vx+=(d+12*Math.sin(l.age*1.3+l.rot)-l.vx)*Math.min(1,i*1.6),l.x+=l.vx*i,l.y+=(l.vy+14*Math.sin(l.age*2.1+l.colorIndex))*i,l.rot+=l.vr*i,l.flip+=l.vflip*i,o&&a?.valid&&f<o.top-l.r*.3&&l.y>=o.top-l.r*.3&&l.x>a.x0&&l.x<a.x1&&l.vy>0&&e.gust<=0&&Vn(e)<.6&&g<6){l.state=Gn,l.restX=l.x-o.left,l.y=o.top-l.r*.28,l.rot=(Vn(e)<.5?0:Math.PI)+V(e,-.18,.18),l.flip=1.25,g++;continue}if(l.y>r+30||l.x>t+40||l.y<-80){l.state=Ge;continue}s++}for(;s<e.targetMain;s++)$o(e,!1,t,r);return}if(e.mood==="tired"){let d=0;for(let g=0;g<e.pool.length;g++){let s=e.pool[g];if(s.state===Ge)continue;if(s.age+=i,s.kind===na){s.vy+=900*i,s.x+=s.vx*i,s.y+=s.vy*i,s.age>.35&&(s.state=Ge);continue}if(s.kind===ra){if(s.state===ea){s.theta+=i*3.4;let l=Math.min(Math.PI/2,s.theta),f=s.cornerRadius+1.5;s.x=s.cornerX+s.side*f*Math.sin(l),s.y=s.cornerY-f*Math.cos(l),s.theta>=Math.PI/2&&(s.state=ta,s.vy=40)}else s.vy+=1300*i,s.y+=s.vy*i,s.y>r+20&&(s.state=Ge);continue}let u=s.y;if(s.x+=s.vx*i,s.y+=s.vy*i,o&&u<o.top&&s.y>=o.top&&s.x>o.left+2&&s.x<o.right-2){if(s.state=Ge,a?.valid&&s.x>a.x0&&s.x<a.x1){let l=ad(o,s.x);e.bins[l]+=.12,l>0&&(e.bins[l-1]+=.05),l<qe-1&&(e.bins[l+1]+=.05)}Vn(e)<.55&&(sd(e,s.x,o.top),sd(e,s.x,o.top));continue}if(s.y>r+20){s.state=Ge;continue}d++}for(;d<e.targetMain;d++)$o(e,!1,t,r);if(o&&a?.valid){let g=Math.min(.45,i*7);for(let u=0;u<2;u++)for(let l=0;l<qe;l++){let f=e.bins[l>0?l-1:0],p=e.bins[l<qe-1?l+1:qe-1];e.bins[l]+=g*(f+p-2*e.bins[l])*.5}let s=0;for(let u=0;u<qe;u++)e.bins[u]>3.4&&(e.bins[u]=3.4),s+=e.bins[u];if(s/=qe,e.dripTimer-=i,s>.8&&e.dripTimer<0){let u=Vn(e)<.5?-1:1;Yg(e,o,u);for(let l=0;l<6;l++){let f=u<0?l:qe-1-l;e.bins[f]=Math.max(0,e.bins[f]-.45)}e.dripTimer=Math.max(.35,1.7-s*.4)*V(e,.7,1.3)}}return}if(e.mood==="sore"){let d=0;for(let g=0;g<e.pool.length;g++){let s=e.pool[g];if(s.state===Ge)continue;if(s.age+=i,s.kind===oa){s.state===ea?(s.x+=s.vx*i,s.y=(o?o.top:s.y)-s.r*.6,(!o||(s.vx<0?s.x<s.edgeX:s.x>s.edgeX))&&(s.state=ta,s.vy=-20)):(s.vy+=620*i,s.x+=s.vx*.6*i,s.y+=s.vy*i,s.y>r+20&&(s.state=Ge));continue}let u=s.y;if(s.y+=s.vy*i,s.baseX+=-6*i,s.x=s.baseX+s.amp*Math.sin(s.freq*e.age+s.phase),o&&a?.valid&&s.x>a.x0-4&&s.x<a.x1+4){let l=ad(o,s.x),f=o.top-e.bins[l];if(u<f&&s.y>=f){s.state=Ge;let p=s.r*.8;e.bins[l]+=p,l>0&&(e.bins[l-1]+=p*.5),l<qe-1&&(e.bins[l+1]+=p*.5);continue}}if(s.y>r+10){s.state=Ge;continue}d++}for(;d<e.targetMain;d++)$o(e,!1,t,r);if(o&&a?.valid){let g=Math.min(.3,i*2.4);for(let u=0;u<qe;u++){let l=e.bins[u>0?u-1:0],f=e.bins[u<qe-1?u+1:qe-1];e.bins[u]+=g*(l+f-2*e.bins[u])*.5}let s=0;for(let u=0;u<qe;u++){let f=9*Math.min(1,(Math.min(u,qe-1-u)+1)/5);e.bins[u]>f&&(e.bins[u]=f),e.bins[u]>s&&(s=e.bins[u])}if(e.clumpTimer-=i,(s>6.5||e.clumpTimer<0)&&s>2.5){let u=Vn(e)<.5,l=u?0:Math.round(qe*.68),f=u?Math.round(qe*.32):qe;Xg(e,o,l,f,u?-1:1),e.clumpTimer=V(e,9,15)}}}}var md=[{yFrac:.16,velocity:16,alpha:.62,scaleY:1.05,phase:0},{yFrac:.44,velocity:28,alpha:.85,scaleY:1,phase:.37},{yFrac:.72,velocity:42,alpha:1,scaleY:1.25,phase:.71}],hd=[{x0:14,y0:34,size:118,ax:10,ay:8,period:9},{x0:238,y0:6,size:92,ax:8,ay:10,period:11},{x0:132,y0:150,size:150,ax:14,ay:9,period:13},{x0:-16,y0:174,size:100,ax:9,ay:10,period:10},{x0:258,y0:162,size:112,ax:10,ay:8,period:12}],Vg=[...hd.slice(0,3),{x0:-26,y0:214,size:108,ax:9,ay:12,period:10},{x0:262,y0:196,size:128,ax:12,ay:8,period:12}];function Kg(e,n,t,r,o,i,a){let d=a?Vg:hd,g=a?340/390:1;for(let s=0;s<d.length;s++){let u=d[s],l=s*1.7,f=2*Math.PI/u.period,p=a?null:od(n,r,s,u.size),h=p?.size??u.size*g,m=Math.min(u.ax,p?.travel??u.ax)*Math.sin(o*f+l),y=Math.min(u.ay,p?.travel??u.ay)*Math.cos(.8*o*f+l),b=p?p.x+m:(u.x0+m)*g+h/2,x=p?t-r+p.y+y:(u.y0+y)*g*1.24+14+h/2,A=6*Math.PI/180*Math.sin(.6*o*f+l);e.save(),e.translate(b,x),e.rotate(A),e.drawImage({image:i},-h/2,-h/2,h,h),e.restore()}}function qt(e,n){let t=e.replace("#",""),r=parseInt(t.slice(0,2),16),o=parseInt(t.slice(2,4),16),i=parseInt(t.slice(4,6),16);return`rgba(${r}, ${o}, ${i}, ${Math.max(0,Math.min(1,n)).toFixed(3)})`}function pd(e,n,t,r,o,i,a,d,g,s){let{width:u,height:l}=n;if(u<=0||l<=0)return;let f=dd(r),p=cd(f,t.mood),h=ud(f,t.mood);e.fillStyle=r?"#FFFFFF":"#17171F",e.fillRect(0,0,u,l);let m=e.createLinearGradient(0,0,0,l);if(m.addColorStop(0,qt(p,1)),m.addColorStop(.5,qt(p,.62)),m.addColorStop(1,qt(p,h)),e.fillStyle=m,e.fillRect(0,0,u,l),a&&i&&(e.globalAlpha=1,Kg(e,u,g,Math.min(s,g),t.age,i,d)),t.mood==="great"){let T=1+.04*Math.sin(t.age*.7),S=u*.84,w=70,k=340*T,E=e.createRadialGradient(S,w,0,S,w,k);E.addColorStop(0,qt(f.glow,f.glowAlpha*1.15)),E.addColorStop(1,qt(f.glow,0)),e.fillStyle=E,e.fillRect(0,0,u,l);let I=u*.34,B=l*.46,Y=Math.max(360,u*.6),j=e.createRadialGradient(I,B,0,I,B,Y);j.addColorStop(0,qt(f.glow,f.glowAlpha*.65)),j.addColorStop(.65,qt(f.mote,f.glowAlpha*.25)),j.addColorStop(1,qt(f.glow,0)),e.fillStyle=j,e.fillRect(0,0,u,l),e.fillStyle=f.mote;for(let R=0;R<t.pool.length;R++){let L=t.pool[R];if(L.state===Ge)continue;let $=Math.min(1,Math.min(L.age/1.2,(L.life-L.age)/1.2)),U=.55+.45*Math.sin(L.age*L.twinkle+L.phase),K=Math.max(0,$)*(L.state===Gn?1:U);if(!(K<=.01)&&(e.globalAlpha=K*.24,e.beginPath(),e.arc(L.x,L.y,L.r*3.1,0,Math.PI*2),e.fill(),e.globalAlpha=K*.92,e.beginPath(),e.arc(L.x,L.y,L.r,0,Math.PI*2),e.fill(),L.state===Gn)){let re=(.5+.5*Math.sin(L.age*5))*L.r*4;e.globalAlpha=.7,e.strokeStyle=f.mote,e.lineWidth=1,e.beginPath(),e.moveTo(L.x-re,L.y),e.lineTo(L.x+re,L.y),e.moveTo(L.x,L.y-re),e.lineTo(L.x,L.y+re),e.stroke()}}e.globalAlpha=1;return}if(t.mood==="good"){for(let T=0;T<t.pool.length;T++){let S=t.pool[T];if(S.state===Ge)continue;let w=S.r;e.save(),e.translate(S.x,S.y),e.rotate(S.rot),e.scale(1,Math.max(.16,Math.abs(Math.cos(S.flip)))),e.fillStyle=f.leafColors[S.colorIndex%f.leafColors.length],e.globalAlpha=.92,e.beginPath(),e.moveTo(-w,0),e.quadraticCurveTo(0,-w*.64,w,0),e.quadraticCurveTo(0,w*.64,-w,0),e.closePath(),e.fill(),e.strokeStyle="rgba(0, 0, 0, 0.18)",e.lineWidth=.8,e.beginPath(),e.moveTo(-w*.92,0),e.lineTo(w*.8,0),e.stroke(),e.restore()}e.globalAlpha=1;return}if(t.mood==="meh"){let T=Math.min(1,t.age/1.8);for(let S=0;S<md.length;S++){let w=md[S],k=190*w.scaleY,E=l*w.yFrac+10*Math.sin(t.age*.35+w.phase*6),I=Math.min(.72,w.alpha*f.fogAlpha*T*.52),B=u+360;for(let Y=0;Y<5;Y++){let R=((t.age*w.velocity+w.phase*B+Y/5*B)%B+B)%B-180,L=165+Y%2*75,$=e.createRadialGradient(R,E,0,R,E,L);$.addColorStop(0,qt(f.fog,I)),$.addColorStop(.48,qt(f.fog,I*.55)),$.addColorStop(1,qt(f.fog,0)),e.save(),e.translate(R,E),e.scale(1,k*.42/L),e.translate(-R,-E),e.fillStyle=$,e.beginPath(),e.arc(R,E,L,0,Math.PI*2),e.fill(),e.restore()}}if(o&&o.right-o.left>20){let S=(o.left+o.right)*.5,w=(o.right-o.left)*.5,k=20,E=f.fogEdgeAlpha*T*.65;e.save(),e.beginPath(),e.rect(o.left-20,o.top-60,o.right-o.left+40,62),e.clip(),e.translate(S,o.top),e.scale(1,k/w);let I=e.createRadialGradient(0,0,0,0,0,w);I.addColorStop(0,qt(f.fog,E)),I.addColorStop(.6,qt(f.fog,E*.45)),I.addColorStop(1,qt(f.fog,0)),e.fillStyle=I,e.beginPath(),e.arc(0,0,w,0,Math.PI*2),e.fill(),e.restore()}return}if(t.mood==="tired"){e.strokeStyle=f.rain,e.lineWidth=1.1,e.lineCap="round";for(let T=0;T<t.pool.length;T++){let S=t.pool[T];if(S.state!==Ge){if(S.kind===jr)e.globalAlpha=f.rainAlpha*S.opacity,e.beginPath(),e.moveTo(S.x,S.y),e.lineTo(S.x-S.vx*.022,S.y-S.vy*.022),e.stroke();else if(S.kind===na)e.globalAlpha=f.rainAlpha*1.4*Math.max(0,1-S.age/.35),e.fillStyle=f.rain,e.beginPath(),e.arc(S.x,S.y,1.3,0,Math.PI*2),e.fill();else if(S.kind===ra){let w=S.state===ta?1.5:1.15;e.globalAlpha=1,e.fillStyle=f.dropFill,e.beginPath(),e.ellipse(S.x,S.y,S.r,S.r*w,0,0,Math.PI*2),e.fill()}}}}else if(t.mood==="sore")for(let T=0;T<t.pool.length;T++){let S=t.pool[T];if(S.state===Ge)continue;let w=S.kind===oa?.95:S.opacity;e.globalAlpha=w,e.fillStyle=f.snowShadow,e.beginPath(),e.arc(S.x,S.y+.8,S.r*1.12,0,Math.PI*2),e.fill(),e.fillStyle=f.snow,e.beginPath(),e.arc(S.x,S.y,S.r,0,Math.PI*2),e.fill()}if(e.globalAlpha=1,!o)return;let{x0:y,x1:b,valid:x}=ei(o),A=t.mood==="tired";if(!x||!t.bins.some(T=>T>(A?.15:.2)))return;let v=T=>{let S=t.bins[T];if(!A)return o.top-S;if(S<=.08)return o.top;let w=.35*Math.sin(T*.7+t.age*3)*Math.min(1,S/1.5);return o.top-Math.max(.15,S+w)},P=T=>{let S=aa(o,0),w=v(0);T?e.lineTo(S,w):e.moveTo(S,w);for(let k=1;k<qe;k++){let E=aa(o,k),I=v(k);e.quadraticCurveTo(S,w,(S+E)*.5,(w+I)*.5),S=E,w=I}e.lineTo(S,w)},D=o.top+(A?0:1);e.globalAlpha=A?1:.97,e.fillStyle=A?f.pool:f.snow,e.beginPath(),e.moveTo(y-3,D),P(!0),e.lineTo(b+3,D),e.closePath(),e.fill(),A&&(e.strokeStyle=f.poolHighlight,e.lineWidth=1,e.globalAlpha=.75,e.beginPath(),P(!1),e.stroke()),e.globalAlpha=1}var ti={};function la(e){if(e in ti)return ti[e]??null;try{let n=Data.fromBase64String(id[e]);ti[e]=n?UIImage.fromData(n):null}catch{ti[e]=null}return ti[e]??null}function Ai({mood:e,light:n=!1,paused:t=!1,poster:r=!1,showMoodEmojis:o=!0,ledgeTop:i=186,heroHeight:a=i,ledgeInset:d=16,ledgeRadius:g=28}){let s=fd(()=>gd(e,r?.72:1),[e,r]),u=fd(()=>o?la(e):null,[e,o]);function l(h){return h<120?null:{left:d,right:h-d,top:i,radius:g}}let f=r&&(e==="sore"||e==="tired"),p=f?90:1;return t?<Jg allowsHitTesting={!1}frame={{maxWidth:"infinity",maxHeight:"infinity"}}draw={(h,m)=>{let y=l(m.width);if(!s.initialized){for(let b=0;b<p;b++)sa(s,.033,m.width,m.height,y);r&&!f&&(s.age=2.6)}pd(h,m,s,n,y,u,o,r,i,a)}}/>:<Gg allowsHitTesting={!1}paused={t}frame={{maxWidth:"infinity",maxHeight:"infinity"}}draw={(h,m,y)=>{let b=s.lastTime===null?.016:Math.max(.001,Math.min(.05,y-s.lastTime));s.lastTime=y;let x=l(m.width);if(!s.initialized&&f)for(let A=0;A<p;A++)sa(s,.033,m.width,m.height,x);sa(s,b,m.width,m.height,x),pd(h,m,s,n,x,u,o,r,i,a)}}/>}function da(e=!1){let n=Is([]),t=Is(0),[r,o]=Cf(!1),i=Bs((g,s,u)=>{e||(ed(n.current,g,s,u,Date.now(),()=>++t.current),o(!0))},[e]),a=Bs(()=>{o(!1)},[]),d=Bs(()=>{n.current.length=0,o(!1)},[]);return bd(()=>()=>{n.current.length=0},[]),{particlesRef:n,active:r,trigger:i,markIdle:a,clear:d}}function Aa({controller:e}){let n=Is(!1);return bd(()=>{e.active||(n.current=!1)},[e.active]),e.active?<Tf opaque={!1}allowsHitTesting={!1}paused={!e.active}frame={{maxWidth:"infinity",maxHeight:"infinity"}}draw={t=>{let r=e.particlesRef.current,o=Date.now(),i=34/2;for(let d=0;d<r.length;d++){let g=r[d],s=td(g,o);if(!s)continue;let u=la(g.mood);u&&(t.save(),t.globalAlpha=s.opacity,t.translate(s.x,s.y),t.rotate(s.rotRad),t.scale(s.scale,s.scale),t.drawImage({image:u},-i,-i,34,34),t.restore())}nd(r,o)===0&&!n.current&&(n.current=!0,setTimeout(()=>{e.particlesRef.current.length===0?e.markIdle():n.current=!1},0))}}/>:null}function Si({value:e,onChanged:n,onBurst:t,barWidth:r=340,horizontalOffset:o=0,palette:i,locale:a,reduceMotion:d=!1}){let s=Math.max(0,r-20-44);return<Ad padding={{horizontal:10,vertical:6}}frame={{maxWidth:"infinity",height:56}}background={Ce(i)}clipShape={{type:"rect",cornerRadius:999,style:"continuous"}}overlay={<Af cornerRadius={999}style="continuous"fill="clear"stroke={{shapeStyle:i.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
      {zr.map((u,l)=>{let f=e===u,p=e!=null&&!f,h=la(u),m=o+10+22+l/4*s;return<Ad key={u}frame={{maxWidth:"infinity"}}>
            {l>0?<Sd/>:null}
            <Zg action={()=>{HapticFeedback.selection();let y=f?null:u;n(y),y&&!d&&t&&t(y,m)}}buttonStyle="plain">
              <Ef frame={{width:44,height:44}}scaleEffect={f?1.15:1}opacity={p?.48:1}animation={d?void 0:{animation:Animation.smooth({duration:.18}),value:f}}>
                {f?<_g fill={i.panel}stroke={{shapeStyle:i.border,strokeStyle:{lineWidth:1.5}}}frame={{width:44,height:44}}allowsHitTesting={!1}/>:null}
                {h?<$g image={h}resizable={!0}scaleToFit={!0}frame={{width:32,height:32}}/>:<Sf font={13}foregroundStyle={f?i.fg:i.muted}>
                    {xl(u,a)}
                  </Sf>}
              </Ef>
            </Zg>
            {l<zr.length-1?<Sd/>:null}
          </Ad>})}
    </Ad>}import{Button as Ti,Canvas as Lf,DragGesture as Pd,GeometryReader as Hf,HStack as Ir,Image as Io,ImageRenderer as Of,RoundedRectangle as Ei,ScrollView as Wf,Spacer as Dd,Text as Nr,VStack as Ms,ZStack as Zn,useEffect as Ff,useRef as zf,useState as Kn}from"scripting";function kd(e){let n=Math.max(340/e.width,544/e.height);return{width:Math.max(340,e.width*n),height:Math.max(544,e.height*n)}}var Pf=[-2,-1,0,1,2],Df=[-112,-56,0,56,112],Bf=[16,12,0,12,16],If=[-10,-6,0,6,10],Nf=[0,1,1,1,0];function Td(e){let n=Math.max(-2,Math.min(2,e)),t=n>=1?3:n>=0?2:n>=-1?1:0,r=n-Pf[t],o=i=>i[t]+(i[t+1]-i[t])*r;return{dx:o(Df),dy:o(Bf),rotDeg:o(If),opacity:o(Nf)}}function wd(e,n){let t=(e-50)/340,r=(n-24)/544;return Math.max(.45,Math.min(1,Math.min(t,r)))}function xd(e,n,t,r){if(r<=1)return 0;let i=t===0&&n>0||t===r-1&&n<0?.18:.55,a=e-n*i/56,d=Math.max(0,t-1)-.45,g=Math.min(r-1,t+1)+.45;return Math.max(d,Math.min(g,a))}function Ed(e,n,t,r){if(r<=1)return 0;let o=n*.55,i=e;return o<-28||t<-300?i=Math.min(r-1,e+1):(o>28||t>300)&&(i=Math.max(0,e-1)),i}function Ns(e,n,t,r,o){let i=vd(e.x,e.bottom,r,o);return vd(i.x+n,i.bottom-t,r,o)}function vd(e,n,t,r,o=10){let i=Math.max(o,340-t-o),a=Math.max(o,544-r-o);return{x:Math.max(o,Math.min(i,e)),bottom:Math.max(o,Math.min(a,n))}}var vi={x:14,bottom:14},Rs=312;function Qf(e){let n=28;return e.some(t=>t.key==="date")&&(n+=19),e.some(t=>t.key==="name")&&(n+=28),e.some(t=>t.unit)&&(n+=32),e.some(t=>t.key==="note")&&(n+=28),Math.max(54,Math.min(260,n))}function Uf(e,n,t){let{year:r,month:o,day:i}=e,a=c(t,"homeWeekdays").split(/[,、]/)[(new Date(r,o-1,i).getDay()+6)%7],d=new Set(n.flatMap(s=>s.logs.filter(u=>u.recordMode!=="free").map(u=>u.exerciseName.trim()).filter(Boolean)));return[{key:"brand",label:"sharePosterBrand",value:c(t,"sharePosterBrandPill")},{key:"date",label:"sharePosterDate",value:c(t,"sharePosterDateLabel",{year:r,month:o,day:i,weekday:a})},{key:"name",label:"sharePosterWorkoutName",value:e.dayNames.join(" + ")||c(t,"homeDefaultRecordName")},{key:"volume",label:"sharePosterTotalVolume",value:e.setCount?Qi(Math.round(e.totalVolume)):"",unit:c(t,"workoutUnitKg")},{key:"sets",label:"sharePosterSetCount",value:e.setCount?String(e.setCount):"",unit:c(t,"homeMetricSetsUnit")},{key:"exercises",label:"sharePosterExerciseCount",value:d.size?String(d.size):"",unit:c(t,"sharePosterExercisesUnit")},{key:"free",label:"sharePosterFreeRecord",value:e.freeRecordCount?String(e.freeRecordCount):"",unit:c(t,"homeMetricItemsUnit")},{key:"duration",label:"sharePosterDuration",value:String(Math.floor(e.durationSeconds/60)),unit:c(t,"homeMetricMinutesUnit")},{key:"note",label:"sharePosterNote",value:e.userNotes.join(" · ").trim()}].filter(s=>s.value)}function Cd({kind:e,record:n,visible:t,photoImage:r,anchor:o,onAnchorChange:i,onCardDraggingChange:a,palette:d,paused:g,exporting:s=!1,onRemove:u,onPickPhoto:l}){let[f,p]=Kn({x:0,y:0}),h={width:340,height:544},m=r&&e==="photo"?kd(r):null,y=t.find(k=>k.key==="brand"),b=t.filter(k=>k.unit),x=t.some(k=>k.key!=="brand"),A=d.brightness==="light",v={type:"rect",cornerRadius:18,style:"continuous"},P=k=>u?()=>u(k):void 0,D=Qf(t),T=Ns(o,f.x,f.y,Rs,D),S=544-T.bottom-D,w=x?Math.max(96,S):584;return<Zn alignment="topLeading"frame={{width:340,height:544,alignment:"topLeading"}}background={d.bg}clipShape={v}overlay={s?void 0:<Ei cornerRadius={18}style="continuous"fill="clear"stroke={{shapeStyle:A?"rgba(31, 26, 23, 0.08)":"rgba(242, 240, 237, 0.14)",strokeStyle:{lineWidth:.75}}}allowsHitTesting={!1}/>}>
      {}
      {e==="photo"?r&&m?<Zn frame={h}clipped={!0}>
            <Io image={r}resizable={!0}frame={m}/>
          </Zn>:<Zn frame={h}background={d.bg}onTapGesture={l}>
            <Io systemName="photo"font={44}foregroundStyle={d.fg}opacity={.22}offset={{x:0,y:-64}}/>
          </Zn>:e==="mood"&&n.mood?<Ai mood={n.mood}light={A}poster={!0}showMoodEmojis={!0}paused={g||s}ledgeTop={w}ledgeInset={T.x}ledgeRadius={18}/>:<Zn alignment="topLeading"frame={{width:340,height:544,alignment:"topLeading"}}clipped={!0}>
          <Lf frame={{width:340,height:544}}allowsHitTesting={!1}draw={(k,E)=>{k.fillStyle=d.bg,k.fillRect(0,0,E.width,E.height);let I=E.width*.34,B=E.height*.4,Y=k.createRadialGradient(I,B,0,I,B,220);Y.addColorStop(0,A?"rgba(216, 111, 50, 0.26)":"rgba(232, 121, 58, 0.26)"),Y.addColorStop(1,"rgba(216, 111, 50, 0)"),k.fillStyle=Y,k.fillRect(0,0,E.width,E.height)}}/>
          <Nr font={272}fontWeight="heavy"fontWidth="condensed"kerning={-16}fixedSize={!0}lineLimit={1}foregroundStyle={d.accent}opacity={A?.42:.4}offset={{x:2,y:44}}>
            {String(n.day)}
          </Nr>
        </Zn>}

      {}
      {y?<Zn frame={{width:36,height:36}}clipShape={{type:"rect",cornerRadius:10,style:"continuous"}}overlay={<Ei cornerRadius={10}style="continuous"fill="clear"stroke={{shapeStyle:"rgba(255, 255, 255, 0.24)",strokeStyle:{lineWidth:.75}}}allowsHitTesting={!1}/>}shadow={{color:"rgba(0,0,0,0.18)",radius:6,y:2}}offset={{x:14,y:14}}onTapGesture={P("brand")}>
          <Qr size={36}palette={d}/>
        </Zn>:null}

      {}
      {e==="photo"&&r&&!s&&l?<Ir frame={{width:340}}padding={{top:14,trailing:14}}>
          <Dd/>
          <Ti action={l}buttonStyle="plain">
            <Zn frame={{width:32,height:32}}background={<Wt palette={d}radius={16}/>}>
              <Io systemName="arrow.clockwise"font={15}fontWeight="semibold"foregroundStyle={d.fg}/>
            </Zn>
          </Ti>
        </Ir>:null}

      {}
      {x?<Ms alignment="leading"spacing={6}padding={{horizontal:16,vertical:14}}frame={{width:Rs,alignment:"leading"}}background={s?A?"rgba(255, 255, 255, 0.88)":"rgba(29, 29, 40, 0.88)":void 0}glassEffect={s?void 0:{glass:UIGlass.regular().tint(A?"rgba(255, 255, 255, 0.64)":"rgba(29, 29, 40, 0.56)").interactive(!0),shape:{type:"rect",cornerRadius:18,style:"continuous"}}}clipShape={v}overlay={<Ei cornerRadius={18}style="continuous"fill="clear"stroke={{shapeStyle:A?"rgba(31, 26, 23, 0.07)":"rgba(255, 255, 255, 0.18)",strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}shadow={{color:A?"rgba(0, 0, 0, 0.10)":"rgba(0, 0, 0, 0.38)",radius:18,y:10}}offset={{x:T.x,y:S}}highPriorityGesture={i?Pd({minDistance:6}).onChanged(k=>{a?.(!0),p({x:k.translation.width,y:k.translation.height})}).onEnded(k=>{let E=Ns(o,k.translation.width,k.translation.height,Rs,D);i(E),p({x:0,y:0}),a?.(!1)}):void 0}>
          {t.filter(k=>k.key==="date"||k.key==="name").map(k=><Nr key={k.key}font={k.key==="date"?12:20}lineLimit={2}foregroundStyle={k.key==="date"?d.muted:d.fg}fontWeight="heavy"onTapGesture={P(k.key)}>
                {k.value}
              </Nr>)}
          {b.length?<Ir alignment="bottom"spacing={10}>
              {b.map(k=><Ir key={k.key}alignment="bottom"spacing={2}onTapGesture={P(k.key)}>
                  <Nr font={b.length>4?17:21}lineLimit={1}fontWeight="heavy"monospacedDigit={!0}foregroundStyle={d.fg}>
                    {k.value}
                  </Nr>
                  <Nr font={10.5}fontWeight="bold"lineLimit={1}foregroundStyle={d.muted}padding={{bottom:2}}>
                    {k.unit??""}
                  </Nr>
                </Ir>)}
            </Ir>:null}
          {t.filter(k=>k.key==="note").map(k=><Nr key={k.key}font={13}lineLimit={3}foregroundStyle={d.fg}onTapGesture={P(k.key)}>
                {k.value}
              </Nr>)}
        </Ms>:null}
    </Zn>}function Bd({record:e,sessions:n,locale:t,palette:r,onClose:o,paused:i}){let a=e.mood?["date","mood","photo"]:["date","photo"],[d,g]=Kn(e.mood?1:0),[s,u]=Kn(0),[l,f]=Kn(!1),[p,h]=Kn({mood:[],date:[],photo:[]}),[m,y]=Kn({mood:vi,date:vi,photo:vi}),[b,x]=Kn(null),[A,v]=Kn(""),[P,D]=Kn(!1),[T,S]=Kn(!1),w=zf(!1);Ff(()=>{w.current=!1},[d]);let k=a[d]??a[0],E=Uf(e,n,t),I=p[k]??[],B=E.filter(H=>!I.includes(H.key)),Y=r.brightness==="light";function j(H){let G=Math.max(0,Math.min(a.length-1,H));G!==d&&(HapticFeedback.selection(),g(G),f(!1),D(!1),v(""))}function R(H){HapticFeedback.selection(),D(!1),v(""),h(G=>{let O=G[k]??[],J=O.includes(H)?O.filter(W=>W!==H):[...O,H];return{...G,[k]:J}})}async function L(){try{let H=await Photos.pick({limit:1});if(H&&H.length>0){let G=await H[0].uiImage();G&&G.width>0&&G.height>0&&(x(G),D(!1),v(""))}}catch{v(te(t,"未选择照片","No photo selected","写真が選択されていません"))}}async function $(){if(T||k==="photo"&&!b)return;S(!0),D(!1),v("");let H=!1;try{let G=await Of.toUIImage(<Cd kind={k}record={e}visible={B}photoImage={b}anchor={m[k]??vi}palette={r}paused={!0}exporting={!0}/>,{scale:1080/340}),O=Data.fromPNG(G);if(!O){v(te(t,"无法生成海报图片","Couldn't create the poster image","ポスター画像を生成できませんでした"));return}if(H=!0,!await Photos.savePhoto(O))throw new Error(te(t,"相册未能保存这张图片","Photos couldn't save this image","写真に画像を保存できませんでした"));D(!0)}catch(G){let O=H?Photos.authorizationStatus("addOnly"):null;if(O==="denied"||O==="restricted")v(te(t,"请在系统设置中允许 Scripting 添加照片","Allow Scripting to add photos in system settings","システム設定でScriptingによる写真の追加を許可してください"));else{let J=G instanceof Error?G.message:String(G),W=H?te(t,"保存到相册失败","Couldn't save to Photos","写真への保存に失敗しました"):te(t,"生成海报失败","Couldn't render the poster","ポスターの生成に失敗しました");v(`${W}：${J}`)}return}finally{S(!1)}HapticFeedback.lightImpact()}let U=s!==0?xd(d,s,d,a.length):d,K=a.map((H,G)=>({k:H,idx:G,absDist:Math.abs(G-U)})).sort((H,G)=>G.absDist-H.absDist),re=T||k==="photo"&&!b;return<Ms spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={r.bg}>
      {}
      <Ir padding={{horizontal:20,top:14,bottom:8}}frame={{maxWidth:"infinity"}}>
        <Ti action={o}buttonStyle="plain">
          <Io systemName="chevron.left"font={18}fontWeight="semibold"foregroundStyle={r.fg}/>
        </Ti>

        <Dd/>

        <Ti action={$}disabled={re}buttonStyle="plain">
          <Ir spacing={6}padding={{leading:13,trailing:17}}frame={{height:40}}background={<Wt palette={r}radius={20}/>}opacity={re?.42:1}>
            <Io systemName={P?"checkmark":"arrow.down.to.line"}font={15}fontWeight="bold"foregroundStyle={P?r.success:r.fg}/>
            <Nr font={15}fontWeight="heavy"foregroundStyle={r.fg}>
              {T?c(t,"sharePosterSaving"):P?c(t,"sharePosterSavedSemantics"):c(t,"sharePosterSaveShort")}
            </Nr>
          </Ir>
        </Ti>
      </Ir>

      {}
      <Hf frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
        {H=>{let G=wd(H.size.width,H.size.height);return<Zn frame={{width:H.size.width,height:H.size.height}}background="rgba(0,0,0,0.001)"gesture={Pd({minDistance:8}).onChanged(O=>{w.current||(l&&f(!1),u(O.translation.width))}).onEnded(O=>{if(w.current)return;let J=Ed(d,O.translation.width,O.velocity?.width??0,a.length);u(0),j(J)})}>
              {K.map(({k:O,idx:J})=>{let W=J===d,Pe=Td(J-U),Fe=l&&!W?Pe.dx*.3:Pe.dx,It=l&&!W?Pe.dy*.5:Pe.dy,Xt=l&&!W?Pe.rotDeg*.4:Pe.rotDeg,wn=W&&l?G*1.06:G,br=p[O]??[],M=E.filter(oe=>!br.includes(oe.key));return<Zn key={O}offset={{x:Fe*G,y:It*G}}opacity={Pe.opacity}animation={s===0&&!i?{animation:Animation.spring({response:.34,dampingFraction:.72}),value:`${d}-${l}`}:void 0}onTapGesture={W?()=>{O==="photo"&&!b?L():f(!l)}:l?()=>f(!1):()=>j(J)}>
                    <Zn rotationEffect={Xt}shadow={{color:Y?"rgba(0,0,0,0.16)":"rgba(0,0,0,0.52)",radius:W?28:16,y:W?14:8}}>
                      <Zn scaleEffect={wn}>
                        <Cd kind={O}record={e}visible={M}photoImage={b}anchor={m[O]??vi}onAnchorChange={W?oe=>{D(!1),v(""),y(He=>({...He,[O]:oe}))}:void 0}onCardDraggingChange={W?oe=>{w.current=oe}:void 0}palette={r}paused={i||!W}onRemove={W?R:void 0}onPickPhoto={W&&O==="photo"?L:void 0}/>
                      </Zn>
                    </Zn>
                  </Zn>})}
            </Zn>}}
      </Hf>

      {}
      <Ms spacing={10}padding={{horizontal:20,top:6,bottom:22}}frame={{maxWidth:"infinity",minHeight:76}}>
        {a.length>1?<Ir spacing={6}>
            {a.map((H,G)=>{let O=G===d;return<Ti key={H}action={()=>j(G)}buttonStyle="plain">
                  <Ei cornerRadius={999}fill={r.fg}opacity={O?.65:.22}frame={{width:O?16:5,height:5}}/>
                </Ti>})}
          </Ir>:null}

        {A?<Nr font={12}foregroundStyle={r.danger}>
            {A}
          </Nr>:null}

        {I.length>0?<Wf axes="horizontal"frame={{height:36}}>
          <Ir spacing={6}>
            {E.filter(H=>I.includes(H.key)).map(H=><Ti key={H.key}buttonStyle="plain"action={()=>R(H.key)}>
                  <Ir spacing={3}padding={{leading:12,trailing:10}}frame={{height:30}}clipShape={{type:"capsule",style:"continuous"}}overlay={<Ei cornerRadius={999}fill="clear"stroke={{shapeStyle:Y?"rgba(31,26,23,0.14)":"rgba(242,240,237,0.14)",strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
                    <Nr font={13}fontWeight="bold"foregroundStyle={r.muted}>
                      {c(t,H.label)}
                    </Nr>
                    <Io systemName="plus"font={11}fontWeight="bold"foregroundStyle={r.muted}/>
                  </Ir>
                </Ti>)}
          </Ir>
          </Wf>:null}
      </Ms>
    </Ms>}var Kf=Array.from({length:7},()=>({size:{type:"flexible",min:0,max:"infinity"},spacing:0,alignment:"center"}));function ba(e){return String(e).padStart(2,"0")}function qf(e,n){return new Date(e,n,0).getDate()}function Nd({dataRevision:e,selectedDateKey:n,onSelectDate:t,openPosterRequested:r,onOpenPosterRequestHandled:o,activeSessionSummary:i,showCalendar:a,onToggleShowCalendar:d,repo:g,exercises:s,locale:u,palette:l,weatherPaused:f,onOpenActiveWorkout:p,onDataChanged:h}){let[m,y]=n.split("-").map(Number),[b,x]=St(m||new Date().getFullYear()),[A,v]=St(y||new Date().getMonth()+1),[P,D]=St(!1),[T,S]=St(!1),[w,k]=St(!1);Ci(()=>{r&&(k(!0),o())},[r]);let[E,I]=St(()=>new Map),[B,Y]=St(()=>new Map),[j,R]=St(null),[L,$]=St(""),[U,K]=St(0),re=b===m&&A===y;Ci(()=>{let ne=!0;return $(""),g.getMonthRecords(m,y).then(ee=>{ne&&I(ee)}).catch(ee=>{ne&&$(String(ee))}),()=>{ne=!1}},[g,m,y,e,U]),Ci(()=>{if(re||!a)return;let ne=!0;return g.getMonthRecords(b,A).then(ee=>{ne&&Y(ee)}).catch(ee=>{ne&&$(String(ee))}),()=>{ne=!1}},[g,b,A,re,a,e,U]);let H=c(u,"homeWeekdays").split(/[,、]/),G=Number(n.slice(-2)),O=H[(new Date(m,y-1,G).getDay()+6)%7],J=E.get(n)??null,W=En(Math.floor(Date.now()/1e3)),Pe=qf(b,A),It=(new Date(b,A-1,1).getDay()+6)%7,Xt=[];for(let ne=0;ne<It;ne++)Xt.push(null);for(let ne=1;ne<=Pe;ne++)Xt.push(ne);for(;Xt.length<42;)Xt.push(null);function wn(ne){let ee=A+ne,De=b;ee<1?(ee=12,De-=1):ee>12&&(ee=1,De+=1),x(De),v(ee)}let br=!J?.mood&&!a;if(Ci(()=>{if(!br)return;let ne=!0;return g.latestMood(new Date).then(ee=>{ne&&R(ee)}).catch(ee=>{ne&&$(String(ee))}),()=>{ne=!1}},[g,br,W,e,U]),L)return<Pn title={`${L} ↻`}action={()=>K(ne=>ne+1)}/>;if(T||w)return<Zf paused={f}key={n}dateKey={n}repo={g}exercises={s}locale={u}palette={l}record={J}poster={w}onPoster={k}onClose={()=>{S(!1),k(!1)}}onChanged={h}/>;let M=J?.mood??(br?j:null),oe=n>W,He=!!(i&&n===W),ie=!!J,ke=ie||He,Ve=!oe||ke,Oo=c(u,"homeDateMonthDayWeekday",{month:y,day:G,weekday:O}),Fr=He?` · ${c(u,"homeInProgress")}`:J?.incomplete?` · ${c(u,"homeIncomplete")}`:"",be=ke?J?.dayNames.join(" · ")||i?.dayName||c(u,"homeDefaultRecordName"):c(u,"homeRest"),eo=J?.userNotes?.filter(ne=>ne.trim().length>0).join(" · ")??"",Be=!!(J&&J.setCount===0&&J.freeRecordCount>0),[jt,to]=W.split("-").map(Number),Jt=n!==W||A!==to||b!==jt,Hn=12;return<Ls frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
      {ne=>{let ee=ne.size.width,De=ne.size.height,Nt=Math.min(132,De*.2),Dr=Math.max(0,Math.min(40,(ee-2*(_.pageInset+16))/7));return<Rr>
          <Rr frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={l.bg}ignoresSafeArea={{regions:"container",edges:"all"}}allowsHitTesting={!1}>
            {M&&!a?<Ai key={M}light={l.brightness==="light"}mood={M}paused={f}showMoodEmojis={a}ledgeTop={De+ne.safeAreaInsets.top}ledgeInset={_.pageInset}/>:null}
          </Rr>
          <Gf tint={l.accent}frame={{maxWidth:"infinity",maxHeight:"infinity"}}ignoresSafeArea={{regions:"container",edges:"top"}}>
            <Rr alignment="topLeading"frame={{width:ee,minHeight:De,alignment:"topLeading"}}>
              {a&&!M?<Se font={Math.min(284,ee*.66,Nt*2.15)}fontWeight="black"fontWidth="condensed"fixedSize={!0}foregroundStyle={ke?l.accent:l.fg}opacity={ke?.32:.07}monospacedDigit={!0}frame={{height:Nt*2}}offset={{x:-6,y:26+ne.safeAreaInsets.top}}allowsHitTesting={!1}>
                  {String(G)}
                </Se>:null}
              <Zt alignment="leading"spacing={_.componentGap}padding={{horizontal:_.pageInset,top:Hn+ne.safeAreaInsets.top,bottom:28}}frame={{width:ee,alignment:"topLeading"}}>
                <Zt frame={{height:a?Nt:44}}/>

                {}
                {a?<Zt alignment="leading"spacing={0}padding={{horizontal:20,vertical:18}}frame={{maxWidth:"infinity",alignment:"leading"}}background={<Rr>
                        {M?<Ls allowsHitTesting={!1}>
                            {({size:Ke})=>{let xn=(ee-Ke.width)/2,N=De*.4;return<Rr frame={{width:ee,height:N+De}}offset={{x:-xn,y:-N}}>
                                  <Ai key={M}mood={M}light={l.brightness==="light"}paused={f}ledgeTop={N}heroHeight={Nt}ledgeInset={xn}/>
                                </Rr>}}
                          </Ls>:null}
                        <Wt palette={l}radius={28}/>
                      </Rr>}onTapGesture={ie?()=>S(!0):He?p:void 0}onLongPressGesture={ie?()=>k(!0):void 0}>
            <Se font={12}fontWeight="heavy"foregroundStyle={l.muted}>
              {`${Oo}${Fr}`}
            </Se>

            {Ve?<Zt alignment="leading"spacing={14}padding={{top:6}}frame={{maxWidth:"infinity",alignment:"leading"}}>
                <Se font={24}fontWeight="heavy"lineLimit={2}foregroundStyle={ke?l.fg:l.muted}>
                  {be}
                </Se>

                {J?<Dt alignment="bottom"spacing={20}>
                    {Be?null:<Dt alignment="bottom"spacing={4}>
                        <Se font={30}fontWeight="heavy"monospacedDigit={!0}foregroundStyle={l.fg}>
                          {Qi(J.totalVolume)}
                        </Se>
                        <Se font={13}fontWeight="heavy"foregroundStyle={l.muted}padding={{bottom:3}}>
                          {c(u,"workoutUnitKg")}
                        </Se>
                      </Dt>}
                    {Be?null:<Dt alignment="bottom"spacing={4}>
                        <Se font={30}fontWeight="heavy"monospacedDigit={!0}foregroundStyle={l.fg}>
                          {String(J.setCount)}
                        </Se>
                        <Se font={13}fontWeight="heavy"foregroundStyle={l.muted}padding={{bottom:3}}>
                          {c(u,"homeMetricSetsUnit")}
                        </Se>
                      </Dt>}
                    {J.freeRecordCount>0?<Dt alignment="bottom"spacing={4}>
                        <Se font={30}fontWeight="heavy"monospacedDigit={!0}foregroundStyle={l.fg}>
                          {String(J.freeRecordCount)}
                        </Se>
                        <Se font={13}fontWeight="heavy"foregroundStyle={l.muted}padding={{bottom:3}}>
                          {c(u,"homeMetricItemsUnit")}
                        </Se>
                      </Dt>:null}
                    <Dt alignment="bottom"spacing={4}>
                      <Se font={30}fontWeight="heavy"monospacedDigit={!0}foregroundStyle={l.fg}>
                        {String(Math.floor(J.durationSeconds/60))}
                      </Se>
                      <Se font={13}fontWeight="heavy"foregroundStyle={l.muted}padding={{bottom:3}}>
                        {c(u,"homeMetricMinutesUnit")}
                      </Se>
                    </Dt>
                  </Dt>:null}

                {eo.length>0?<Dt padding={{horizontal:14}}frame={{maxWidth:"infinity",height:40,alignment:"leading"}}background={l.segmentedTrack}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}>
                    <Se font={13}fontWeight="semibold"lineLimit={1}foregroundStyle={l.fg}>
                      {eo}
                    </Se>
                  </Dt>:null}
              </Zt>:null}
                  </Zt>:null}

                {P?<Zo glass={!!M}palette={l}>
              <Vf title={c(u,"homeCalendar")}value={a}onChanged={d}/>
            </Zo>:null}

          {a?<Zt spacing={0}contentShape={{type:"rect",cornerRadius:26}}simultaneousGesture={Xf({minDistance:14,coordinateSpace:"global"}).onEnded(({translation:Ke,velocity:xn})=>{let N=Ke.width;Math.abs(N)<Math.max(14,Math.abs(Ke.height)*1.5)||!(Math.sign(N)*xn.width>400)&&Math.abs(N)<Dr*1.2||(HapticFeedback.selection(),wn(N<0?1:-1))})}>
            <Zo glass={!1}radius={26}padding={16}palette={l}>
              <Dt spacing={10}>
                <Se font={18}fontWeight="heavy"fontWidth="condensed"foregroundStyle={l.fg}>
                  {c(u,"homeMonthTitle",{year:b,month:A})}
                </Se>
                <Er/>
                {Jt?<Pn action={()=>{HapticFeedback.selection();let Ke=new Date;x(Ke.getFullYear()),v(Ke.getMonth()+1),t(W)}}buttonStyle="plain">
                    <Se font={12}fontWeight="heavy"foregroundStyle={l.fg}padding={{horizontal:12,vertical:6}}background={l.panel}clipShape={{type:"capsule",style:"continuous"}}overlay={<Mn cornerRadius={999}fill="clear"stroke={{shapeStyle:l.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
                      {c(u,"homeToday")}
                    </Se>
                  </Pn>:null}
                <Dt spacing={14}>
                  <Pn action={()=>{HapticFeedback.selection(),wn(-1)}}buttonStyle="plain">
                    <No systemName="chevron.left"font={14}foregroundStyle={l.muted}/>
                  </Pn>
                  <Pn action={()=>{HapticFeedback.selection(),wn(1)}}buttonStyle="plain">
                    <No systemName="chevron.right"font={14}foregroundStyle={l.muted}/>
                  </Pn>
                </Dt>
              </Dt>

              <Jf columns={Kf}spacing={0}padding={{top:6}}frame={{maxWidth:"infinity"}}>
                {H.map(Ke=><Se key={`wd-${Ke}`}font={12}fontWeight="bold"foregroundStyle={l.subtle}frame={{height:22}}>
                    {Ke.trim()}
                  </Se>)}
                {Xt.map((Ke,xn)=>{if(Ke==null)return<Se key={`e-${xn}`}frame={{width:Dr,height:46}}>{" "}</Se>;let N=`${b}-${ba(A)}-${ba(Ke)}`,ve=N===n,Xe=N===W,Nn=N>W,Rt=(re?E:B).get(N),Br=!!(Rt&&(Rt.sessionCount>0||Rt.setCount>0||Rt.freeRecordCount>0));return<Pn key={N}action={()=>{ve||(HapticFeedback.selection(),t(N))}}buttonStyle="plain"frame={{height:46}}>
                      <Rr frame={{width:Dr,height:Dr}}background={ve?l.fg:"clear"}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}overlay={!ve&&Xe?<Mn cornerRadius={12}style="continuous"fill="clear"stroke={{shapeStyle:l.brightness==="light"?"rgba(31, 26, 23, 0.40)":"rgba(242, 240, 237, 0.40)",strokeStyle:{lineWidth:1.5}}}allowsHitTesting={!1}/>:void 0}>
                        <Se font={15}fontWeight={ve||Xe?"heavy":"semibold"}foregroundStyle={ve?l.bg:Nn?l.subtle:l.fg}monospacedDigit={!0}>
                          {String(Ke)}
                        </Se>
                        {!ve&&Br?<Zt frame={{maxHeight:"infinity"}}padding={{bottom:4}}>
                            <Er/>
                            <Yf fill={l.accent}frame={{width:5,height:5}}/>
                          </Zt>:null}
                      </Rr>
                    </Pn>})}
              </Jf>
            </Zo>
            </Zt>:null}

          {i?<Pn action={p}buttonStyle="plain">
              <Zo glass={!!M}palette={l}>
                <Dt>
                  <No systemName="bolt.fill"foregroundStyle={l.accent}/>
                  <Se font={Jn.cardTitle}fontWeight="bold"foregroundStyle={l.fg}>
                    {`${c(u,"homeInProgress")} · ${i.dayName}`}
                  </Se>
                  <Er/>
                  <Se font={Jn.bodyMuted}fontWeight="semibold"foregroundStyle={l.accent}>
                    {te(u,"继续 ›","Resume ›","続ける ›")}
                  </Se>
                </Dt>
                <Se font={Jn.bodyMuted}foregroundStyle={l.muted}monospacedDigit={!0}>
                  {te(u,`已完成 ${i.doneSets} / ${i.totalSets} 组`,`${i.doneSets} / ${i.totalSets} sets done`,`${i.doneSets} / ${i.totalSets} セット完了`)}
                </Se>
              </Zo>
            </Pn>:null}
            </Zt>
            <Dt padding={{top:Hn+ne.safeAreaInsets.top,horizontal:_.pageInset}}>
              <Er/>
              <Pn action={()=>{HapticFeedback.selection(),D(!P)}}buttonStyle="plain">
                <Rr frame={{width:44,height:44}}>
                  <No systemName="gearshape"font={19}foregroundStyle={l.muted}/>
                </Rr>
              </Pn>
            </Dt>
          </Rr>
        </Gf>
        </Rr>}}
    </Ls>}function Zf({paused:e,dateKey:n,repo:t,exercises:r,locale:o,palette:i,record:a,poster:d,onPoster:g,onClose:s,onChanged:u}){let[l,f]=St(null),[p,h]=St("");async function m(){try{let x=await t.listSessionsForDate(n);f(x),x.length||s()}catch(x){h(String(x))}}if(Ci(()=>{m()},[n]),!l||p)return<Zt spacing={12}padding={24}frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
        <Pn title={te(o,"返回","Back","戻る")}action={()=>{g(!1),s()}}/>
        <Se foregroundStyle={i.muted}>
          {p||te(o,"正在读取训练记录…","Loading workout records…","トレーニング記録を読み込み中…")}
        </Se>
      </Zt>;let y=l.find(x=>x.session.mood)?.session.mood??null,b=a?{...a,mood:a.mood??y}:null;return d&&b?<Bd paused={e}record={b}sessions={l}locale={o}palette={i}onClose={()=>g(!1)}/>:<_f paused={e}dateKey={n}sessions={l}repo={t}exercises={r}locale={o}palette={i}onClose={s}onOpenPoster={a?()=>g(!0):void 0}onChanged={async()=>{await Promise.all([m(),u()])}}/>}function Sa(e){let n=new Date(e*1e3);return{h:ba(n.getHours()),m:ba(n.getMinutes())}}function Id(e,n,t){let r=new Date(e*1e3),o=Math.max(0,Math.min(23,parseInt(n,10)||0)),i=Math.max(0,Math.min(59,parseInt(t,10)||0));return r.setHours(o,i,0,0),Math.floor(r.getTime()/1e3)}function _f({paused:e=!1,dateKey:n,sessions:t,repo:r,exercises:o,locale:i,palette:a,onClose:d,onOpenPoster:g,onChanged:s}){let[u,l]=St(null),[f,p]=St([]),[h,m]=St(""),[y]=St(()=>({busy:!1,next:-1})),[b,x]=St(!1),[A,v]=St({}),[P,D]=St({}),T=da(e);function S(R){if(A[R.id])return A[R.id];let L=Sa(R.startedAt),$=Sa(R.endedAt??R.startedAt);return{startH:L.h,startM:L.m,endH:$.h,endM:$.m,note:R.note,mood:R.mood}}function w(R,L){let $=S(R);v(U=>({...U,[R.id]:{...$,...L}}))}function k(R){return P[R.id]?P[R.id]:{weight:R.hasActualValues&&R.actualWeight==null?"":String(R.weight),reps:R.hasActualValues&&R.actualReps==null?"":String(R.reps),duration:R.hasActualValues&&R.actualDurationSeconds==null?"":String(R.durationSeconds),rest:R.restSeconds!=null?String(R.restSeconds):"",note:R.note}}function E(R,L){let $=k(R);D(U=>({...U,[R.id]:{...$,...L}}))}async function I(){if(!y.busy){y.busy=!0,x(!0),m("");try{let R=[];for(let{session:L,logs:$}of t){if(L.endedAt==null)continue;let U={sessionId:L.id,logs:[]},K=A[L.id];if(K){let re=Id(L.startedAt,K.startH,K.startM),H=L.endedAt!=null?Id(re,K.endH,K.endM):null;if(H!=null&&H<re){let W=new Date(H*1e3);W.setDate(W.getDate()+1),H=Math.floor(W.getTime()/1e3)}let G=Sa(L.startedAt),O=Sa(L.endedAt),J=G.h!==K.startH||G.m!==K.startM||O.h!==K.endH||O.m!==K.endM;if(![K.startH,K.endH,K.startM,K.endM].every((W,Pe)=>/^\d{1,2}$/.test(W)&&Number(W)<(Pe<2?24:60)))throw new Error(te(i,"请检查起止时间","Check workout times","時刻を確認してください"));U.meta={startedAt:J?re:L.startedAt,endedAt:J?H:L.endedAt,note:K.note,mood:K.mood}}for(let re of[...$,...f.filter(H=>H.sessionId===L.id)]){if(re.id>0&&!P[re.id])continue;let H=k(re),G=(Pe,Fe=!1)=>{let It=Pe.trim();if(!It)return null;if(!(Fe?/^\d+(\.\d+)?$/:/^\d+$/).test(It)||Number(It)>Number.MAX_SAFE_INTEGER)throw new Error(`${re.exerciseName}: ${te(i,"请检查数值","Invalid number","数値を確認してください")}`);return Number(It)},O=G(H.weight,!0),J=G(H.reps),W=G(H.duration);if(re.id<0&&!J)throw new Error(`${re.exerciseName}: ${te(i,"请填写次数","Enter reps","回数を入力してください")}`);U.logs.push({...re,weight:O??0,reps:J??0,durationSeconds:W??0,actualWeight:O,actualReps:re.recordMode==="free"?null:J,actualDurationSeconds:re.recordMode==="free"?W:null,restSeconds:G(H.rest),note:H.note,noteEdited:re.noteEdited||H.note!==re.note})}(U.meta||U.logs.length)&&R.push(U)}await r.saveHistory(R),p([]),v({}),D({}),HapticFeedback.lightImpact(),await s()}catch(R){m(String(R))}finally{y.busy=!1,x(!1)}}}if(u!=null){let R=t.find(L=>L.session.id===u);return<Eo title={te(i,"补录动作","Backfill Exercise","種目を追加記録")}exercises={o}locale={i}palette={a}onCancel={()=>l(null)}onPick={async L=>{if(R){let $=y.next--;p(U=>[...U,{id:$,syncId:"",remoteId:null,rir:null,hasActualValues:!0,syncStatus:"pending",createdAt:R.session.startedAt,sessionId:R.session.id,routineId:R.session.routineId,dayId:R.session.dayId,exerciseName:L.chineseName||L.englishName,actionIndex:$,setIndex:1,recordMode:"standard",weight:0,reps:0,durationSeconds:0,actualWeight:null,actualReps:null,actualDurationSeconds:null,restSeconds:null,note:"",noteEdited:!1}])}l(null)}}/>}let[,B,Y]=n.split("-"),j=te(i,`${Number(B)}月${Number(Y)}日训练记录`,`${Number(B)}/${Number(Y)} Workout`,`${Number(B)}月${Number(Y)}日の記録`);return<Ls frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
      {R=>{let L=R.size.width,$=Math.max(0,L-(_.pageInset+18)*2);return<Rr alignment="topLeading"frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={a.bg}>
            <Zt spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={a.bg}>
      {}
      <Dt spacing={14}padding={{horizontal:_.pageInset,vertical:12}}frame={{maxWidth:"infinity"}}background={a.bg}>
        <Pn action={d}buttonStyle="plain">
          <No systemName="chevron.left"font={18}fontWeight="semibold"foregroundStyle={a.fg}/>
        </Pn>
        <Er/>
        <Se font={17}fontWeight="bold"foregroundStyle={a.fg}>
          {j}
        </Se>
        <Er/>
        {g?<Pn action={g}buttonStyle="plain">
            <No systemName="square.and.arrow.up"font={17}foregroundStyle={a.fg}/>
          </Pn>:null}
        <Pn action={I}disabled={b}buttonStyle="plain">
          <Se font={15}fontWeight="bold"foregroundStyle={b?a.muted:a.accent}>
            {b?c(i,"homeSaving"):te(i,"保存","Save","保存")}
          </Se>
        </Pn>
      </Dt>

      {h?<Se foregroundStyle={a.danger}>{h}</Se>:null}
      <Pt palette={a}>
        <Zt disabled={b}alignment="leading"spacing={_.componentGap}padding={{horizontal:_.pageInset,top:4,bottom:36}}>
          {t.map(({session:U,logs:K})=>{if(U.endedAt==null)return<Se key={U.id}foregroundStyle={a.muted}>{te(i,"进行中的训练请返回训练页修改","Edit ongoing sessions in Workout","進行中の記録はトレーニング画面で編集してください")}</Se>;let re=[...K,...f.filter(O=>O.sessionId===U.id)],H=S(U),G=[];for(let O of re){let J=`${O.actionIndex}:${O.exerciseName}`,W=G.find(Pe=>Pe.key===J);W?W.logs.push(O):G.push({key:J,name:O.exerciseName,logs:[O]})}return<Zo key={U.id}radius={24}padding={18}palette={a}>
                {}
                <Dt spacing={6}>
                  <Tr title="HH"prompt="00"value={H.startH}onChanged={O=>w(U,{startH:O})}keyboardType="numberPad"font={15}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:38,height:34}}background={a.elevated}clipShape={{type:"rect",cornerRadius:10,style:"continuous"}}overlay={<Mn cornerRadius={10}style="continuous"fill="clear"stroke={{shapeStyle:a.border,strokeStyle:{lineWidth:.75}}}allowsHitTesting={!1}/>}/>
                  <Se font={15}fontWeight="bold"foregroundStyle={a.muted}>
                    :
                  </Se>
                  <Tr title="MM"prompt="00"value={H.startM}onChanged={O=>w(U,{startM:O})}keyboardType="numberPad"font={15}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:38,height:34}}background={a.elevated}clipShape={{type:"rect",cornerRadius:10,style:"continuous"}}overlay={<Mn cornerRadius={10}style="continuous"fill="clear"stroke={{shapeStyle:a.border,strokeStyle:{lineWidth:.75}}}allowsHitTesting={!1}/>}/>
                  {U.endedAt!=null?<Dt spacing={6}>
                      <Se font={15}fontWeight="bold"foregroundStyle={a.fg}padding={{horizontal:2}}>
                        -
                      </Se>
                      <Tr title="HH"prompt="00"value={H.endH}onChanged={O=>w(U,{endH:O})}keyboardType="numberPad"font={15}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:38,height:34}}background={a.elevated}clipShape={{type:"rect",cornerRadius:10,style:"continuous"}}overlay={<Mn cornerRadius={10}style="continuous"fill="clear"stroke={{shapeStyle:a.border,strokeStyle:{lineWidth:.75}}}allowsHitTesting={!1}/>}/>
                      <Se font={15}fontWeight="bold"foregroundStyle={a.muted}>
                        :
                      </Se>
                      <Tr title="MM"prompt="00"value={H.endM}onChanged={O=>w(U,{endM:O})}keyboardType="numberPad"font={15}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:38,height:34}}background={a.elevated}clipShape={{type:"rect",cornerRadius:10,style:"continuous"}}overlay={<Mn cornerRadius={10}style="continuous"fill="clear"stroke={{shapeStyle:a.border,strokeStyle:{lineWidth:.75}}}allowsHitTesting={!1}/>}/>
                    </Dt>:null}
                  <Er/>
                </Dt>

                {}
                <Si value={H.mood}onChanged={O=>w(U,{mood:O})}onBurst={(O,J)=>T.trigger(O,J,140)}barWidth={$}horizontalOffset={_.pageInset+18}palette={a}locale={i}reduceMotion={e}/>

                {}
                <Tr title={te(i,"训练备注","Workout Note","トレーニングメモ")}prompt={te(i,"训练备注","Workout note","トレーニングメモ")}value={H.note}onChanged={O=>w(U,{note:O})}font={14}foregroundStyle={a.fg}padding={{vertical:4}}/>

                {}
                {re.length===0?<Zt alignment="leading"spacing={8}padding={{top:6}}>
                    <Se font={13}foregroundStyle={a.muted}>
                      {te(i,"该场次暂无组记录，可选择动作补录。","No sets logged yet. Pick an exercise to backfill.","まだセット記録がありません。種目を選んで追加できます。")}
                    </Se>

                  </Zt>:<Zt alignment="leading"spacing={16}padding={{top:4}}frame={{maxWidth:"infinity"}}>
                    {G.map((O,J)=><Zt key={O.key}alignment="leading"spacing={10}frame={{maxWidth:"infinity",alignment:"leading"}}>
                        {J>0?<Mn cornerRadius={0}fill={a.border}frame={{maxWidth:"infinity",height:.5}}/>:null}
                        <Dt frame={{maxWidth:"infinity"}}>
                          <Se font={18}fontWeight="heavy"foregroundStyle={a.fg}>
                            {On(O.name,i)}
                          </Se>
                          <Er/>
                          <Se font={12}foregroundStyle={a.muted}monospacedDigit={!0}>
                            {te(i,`${O.logs.length} 组记录`,`${O.logs.length} sets`,`${O.logs.length} セット`)}
                          </Se>
                        </Dt>

                        {O.logs.map(W=>{let Pe=k(W);return<Zt key={W.id}alignment="leading"spacing={8}padding={12}frame={{maxWidth:"infinity",alignment:"leading"}}background={Ce(a)}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}overlay={<Mn cornerRadius={14}style="continuous"fill="clear"stroke={{shapeStyle:a.border,strokeStyle:{lineWidth:.75}}}allowsHitTesting={!1}/>}>
                              <Dt spacing={8}>
                                <Se font={13}fontWeight="heavy"foregroundStyle={a.fg}monospacedDigit={!0}padding={{horizontal:10,vertical:6}}background={a.elevated}clipShape={{type:"rect",cornerRadius:8,style:"continuous"}}overlay={<Mn cornerRadius={8}style="continuous"fill="clear"stroke={{shapeStyle:a.border,strokeStyle:{lineWidth:.5}}}allowsHitTesting={!1}/>}>
                                  {String(W.setIndex)}
                                </Se>

                                <Dt spacing={4}padding={{horizontal:10,vertical:5}}background={a.elevated}clipShape={{type:"rect",cornerRadius:8,style:"continuous"}}overlay={<Mn cornerRadius={8}style="continuous"fill="clear"stroke={{shapeStyle:a.border,strokeStyle:{lineWidth:.5}}}allowsHitTesting={!1}/>}>
                                  <Tr title="kg"prompt="0"value={Pe.weight}onChanged={Fe=>E(W,{weight:Fe})}keyboardType="decimalPad"font={14}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:42}}/>
                                  <Se font={12}foregroundStyle={a.muted}>
                                    {c(i,"workoutUnitKg")}
                                  </Se>
                                </Dt>

                                <Se font={13}foregroundStyle={a.muted}>
                                  ×
                                </Se>

                                <Dt spacing={4}padding={{horizontal:10,vertical:5}}background={a.elevated}clipShape={{type:"rect",cornerRadius:8,style:"continuous"}}overlay={<Mn cornerRadius={8}style="continuous"fill="clear"stroke={{shapeStyle:a.border,strokeStyle:{lineWidth:.5}}}allowsHitTesting={!1}/>}>
                                  <Tr title={W.recordMode==="free"?"s":"reps"}prompt="0"value={W.recordMode==="free"?Pe.duration:Pe.reps}onChanged={Fe=>W.recordMode==="free"?E(W,{duration:Fe}):E(W,{reps:Fe})}keyboardType="numberPad"font={14}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:34}}/>
                                  <Se font={12}foregroundStyle={a.muted}>
                                    {W.recordMode==="free"?c(i,"workoutUnitSeconds"):c(i,"workoutUnitReps")}
                                  </Se>
                                </Dt>

                                <Dt spacing={4}padding={{horizontal:10,vertical:5}}background={a.elevated}clipShape={{type:"rect",cornerRadius:8,style:"continuous"}}overlay={<Mn cornerRadius={8}style="continuous"fill="clear"stroke={{shapeStyle:a.border,strokeStyle:{lineWidth:.5}}}allowsHitTesting={!1}/>}>
                                  <Tr title="rest"prompt="0"value={Pe.rest}onChanged={Fe=>E(W,{rest:Fe})}keyboardType="numberPad"font={14}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:38}}/>
                                  <Se font={12}foregroundStyle={a.muted}>
                                    {c(i,"workoutUnitSeconds")}
                                  </Se>
                                </Dt>

                                <Er/>
                              </Dt>

                              {W.id<0?<Pn title={te(i,"取消补录","Discard new set","追加を取り消す")}action={()=>p(Fe=>Fe.filter(It=>It.id!==W.id))}/>:null}
                              <Tr title={te(i,"备注","Note","メモ")}prompt={te(i,"备注","Note","メモ")}value={Pe.note}onChanged={Fe=>E(W,{note:Fe})}font={13}foregroundStyle={a.fg}/>
                            </Zt>})}
                      </Zt>)}
                  </Zt>}

                <Pn title={te(i,"选择动作补录","Pick Exercise to Backfill","種目を選んで追加")}action={()=>l(U.id)}buttonStyle="bordered"/>
                <Zt padding={{top:10}}frame={{maxWidth:"infinity"}}>
                  <Ao title={te(i,"按住删除此场次","Hold to Delete Session","長押しでこの記録を削除")}locale={i}onConfirm={async()=>{if(!y.busy){y.busy=!0,x(!0),m("");try{await r.deleteSession(U.id),p(O=>O.filter(J=>J.sessionId!==U.id)),await s()}catch(O){m(String(O))}finally{y.busy=!1,x(!1)}}}}palette={a}/>
                </Zt>
              </Zo>})}
        </Zt>
      </Pt>
      </Zt>
      <Aa controller={T}/>
    </Rr>}}
    </Ls>}import{Button as Ze,Circle as $f,DragGesture as em,HStack as Qe,Image as _t,LazyVGrid as Am,Menu as Sm,RoundedRectangle as Md,Spacer as Qt,Text as X,TextField as $n,VStack as Ee,ZStack as Mt,useEffect as bm,useState as Oe}from"scripting";var vm=Array.from({length:2},()=>({size:{type:"flexible",min:100,max:"infinity"},spacing:10,alignment:"center"})),_n=160;function Hs(e,n){return`${e}-${n}`}function Ld(e,n){return`yours_plan_week_fold_${e.syncId||String(e.id)}_${n}`}function Rd(e){let n=[];try{for(let t=1;t<=e.totalWeeks;t++)Storage.get(Ld(e,t))===!0&&n.push(t)}catch{}return n}function km(e,n,t){try{Storage.set(Ld(e,n),t)}catch{}}function Tm(e){return e==null||!Number.isFinite(e)?"":Number.isInteger(e)?String(e):e.toFixed(1)}function Hd(e){return e.brightness==="light"?"rgba(216, 111, 50, 0.14)":"rgba(232, 121, 58, 0.16)"}function Os(e){return e.brightness==="light"?"rgba(0, 0, 0, 0.06)":"rgba(255, 255, 255, 0.08)"}function Od(e){return e.brightness==="light"?"rgba(0, 0, 0, 0.28)":"rgba(0, 0, 0, 0.56)"}function Tt({radius:e,color:n,lineWidth:t=1}){return<Md cornerRadius={e}style="continuous"fill="clear"stroke={{shapeStyle:n,strokeStyle:{lineWidth:t}}}allowsHitTesting={!1}/>}function Em({routine:e,subtitle:n,palette:t,locale:r,onOpen:o,onEdit:i,onToggleArchive:a,onRequestDelete:d}){let[g,s]=Oe(0),[u,l]=Oe(!1),[f,p]=Oe(0);function h(){s(0),l(!1),p(0)}return<Mt alignment="trailing"frame={{maxWidth:"infinity",minHeight:110}}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}>
      {}
      <Qe spacing={0}frame={{width:_n,minHeight:110}}>
        <Ze action={()=>{h(),i()}}buttonStyle="plain"frame={{width:_n/2,maxHeight:"infinity"}}>
          <Ee spacing={4}frame={{width:_n/2,minHeight:110}}background={t.accent}>
            <_t systemName="pencil"font={18}fontWeight="semibold"foregroundStyle="#FFFFFF"/>
            <X font={12}fontWeight="bold"foregroundStyle="#FFFFFF">
              {c(r,"commonEdit")}
            </X>
          </Ee>
        </Ze>
        <Ze action={()=>{h(),d()}}buttonStyle="plain"frame={{width:_n/2,maxHeight:"infinity"}}>
          <Ee spacing={4}frame={{width:_n/2,minHeight:110}}background={t.danger}>
            <_t systemName="trash"font={18}fontWeight="semibold"foregroundStyle="#FFFFFF"/>
            <X font={12}fontWeight="bold"foregroundStyle="#FFFFFF">
              {c(r,"commonDelete")}
            </X>
          </Ee>
        </Ze>
      </Qe>

      {}
      <Qe alignment="center"spacing={12}padding={16}frame={{maxWidth:"infinity",minHeight:110,alignment:"leading"}}background={Ce(t)}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Tt radius={24}color={t.border}/>}offset={{x:g,y:0}}animation={u||g===0?{animation:Animation.smooth({duration:.18}),value:g}:void 0}onTapGesture={()=>{u?h():o()}}gesture={em({minDistance:12}).onChanged(m=>{let y=m.translation.width,b=m.translation.height;if(Math.abs(y)<Math.abs(b)&&!u)return;let x=Math.max(-_n,Math.min(0,f+y));s(x)}).onEnded(m=>{let b=Math.max(-_n,Math.min(0,f+m.translation.width))<-_n*.45;l(b),s(b?-_n:0),p(b?-_n:0)})}>
        <Ee alignment="leading"spacing={4}frame={{maxWidth:"infinity",alignment:"leading"}}>
          <X font={18}fontWeight="heavy"lineLimit={2}foregroundStyle={t.fg}>
            {e.name}
          </X>
          <X font={13}lineLimit={2}foregroundStyle={t.muted}>
            {n}
          </X>
        </Ee>

        <Sm label={<Mt frame={{width:32,height:32}}>
              <_t systemName="ellipsis"font={17}foregroundStyle={t.muted}/>
            </Mt>}>
          <Ze title={c(r,"commonEdit")}action={()=>{h(),i()}}/>
          <Ze title={e.archived?c(r,"planRestoreActive"):c(r,"planArchive")}action={()=>{h(),a()}}/>
          <Ze title={c(r,"commonDelete")}role="destructive"action={()=>{h(),d()}}/>
        </Sm>
      </Qe>
    </Mt>}function Wd({routines:e,repo:n,exercises:t,locale:r,palette:o,onStartDay:i,onChanged:a}){let[d,g]=Oe("active"),[s,u]=Oe(null),[l,f]=Oe(null),[p,h]=Oe(null),[m,y]=Oe(null),b=e.filter(A=>d==="archived"?A.archived:!A.archived);async function x(A){try{if(!A){f({name:c(r,"planNewName"),totalWeeks:4,daysPerWeek:4,archived:!1,completedWeeks:[],days:{}});return}let v=await n.listDaysForRoutine(A.id),P={};for(let D of v)P[Hs(D.week,D.day)]={week:D.week,day:D.day,name:D.name,actions:D.actions.map(T=>({...T}))};f({id:A.id,syncId:A.syncId,name:A.name,totalWeeks:A.totalWeeks,daysPerWeek:A.daysPerWeek,archived:A.archived,completedWeeks:[...A.completedWeeks],days:P})}catch(v){y(c(r,"planLocalSaveFailed",{error:v instanceof Error?v.message:String(v)}))}}if(l)return<Pm initial={l}saveError={m}exercises={t}locale={r}palette={o}onCancel={()=>f(null)}onSave={async A=>{y(null);try{let v=Object.values(A.days).map(P=>({week:P.week,day:P.day,name:P.name,actions:P.actions}));await n.saveRoutine({id:A.id,syncId:A.syncId,name:A.name.trim()||c(r,"planNewName"),totalWeeks:A.totalWeeks,daysPerWeek:A.daysPerWeek,archived:A.archived,completedWeeks:A.completedWeeks,days:v}),f(null),y(null),await a()}catch(v){y(c(r,"planLocalSaveFailed",{error:v instanceof Error?v.message:String(v)}))}}}/>;if(s){let A=e.find(v=>v.id===s.id)??s;return<Cm routine={A}repo={n}exercises={t}locale={r}palette={o}onBack={()=>u(null)}onStartDay={i}onChanged={a}/>}return<Mt frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={o.bg}>
      <Pt palette={o}>
        <Ee alignment="leading"spacing={0}padding={{horizontal:_.pageInset,top:12,bottom:28}}>
          {}
          <Qe padding={{bottom:14}}frame={{maxWidth:"infinity"}}>
            <X font={28}fontWeight="heavy"foregroundStyle={o.fg}>
              {c(r,"planTitle")}
            </X>
            <Qt/>
            <Ze action={()=>{HapticFeedback.selection(),x()}}buttonStyle="plain">
              <X font={15}fontWeight="bold"foregroundStyle={o.accent}>
                {c(r,"planCreate")}
              </X>
            </Ze>
          </Qe>

          {}
          <Ee padding={{bottom:16}}frame={{maxWidth:"infinity"}}>
            <Ur options={[{value:"active",label:c(r,"planActive")},{value:"archived",label:c(r,"planArchived")}]}selected={d}onSelect={A=>g(A)}/>
          </Ee>

          {m?<Ee padding={{bottom:14}}frame={{maxWidth:"infinity"}}>
              <Ee alignment="leading"padding={14}frame={{maxWidth:"infinity",alignment:"leading"}}background={o.dangerSoft}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Tt radius={16}color={o.border}/>}>
                <X font={13}foregroundStyle={o.danger}>
                  {m}
                </X>
              </Ee>
            </Ee>:null}

          {b.length===0?<Ee spacing={10}padding={18}frame={{maxWidth:"infinity"}}background={o.panel}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Tt radius={24}color={o.border}/>}>
              <Mt frame={{width:42,height:42}}background={Os(o)}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}>
                <_t systemName="calendar"font={19}foregroundStyle={o.muted}/>
              </Mt>
              <X font={14}foregroundStyle={o.muted}>
                {d==="archived"?c(r,"planNoArchived"):c(r,"planNoActive")}
              </X>
              {d==="active"?<Ze action={()=>{x()}}buttonStyle="plain"padding={{top:4}}>
                  <X font={15}fontWeight="bold"foregroundStyle={o.accent}>
                    {c(r,"planCreate")}
                  </X>
                </Ze>:null}
            </Ee>:<Ee spacing={12}frame={{maxWidth:"infinity"}}>
              {b.map(A=>{let v=c(r,"planSummary",{weeks:A.totalWeeks,days:A.daysPerWeek}),P=A.scheduledDays>0?c(r,"planScheduledDays",{summary:v,count:A.scheduledDays}):v;return<Em key={A.id}routine={A}subtitle={P}palette={o}locale={r}onOpen={()=>u(A)}onEdit={()=>{x(A)}}onToggleArchive={async()=>{try{await n.setRoutineArchived(A.id,!A.archived),await a()}catch(D){y(c(r,"planLocalSaveFailed",{error:D instanceof Error?D.message:String(D)}))}}}onRequestDelete={()=>h(A)}/>})}
            </Ee>}
        </Ee>
      </Pt>

      {}
      {p?<Mt frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={Od(o)}onTapGesture={()=>h(null)}>
          <Ee alignment="leading"spacing={14}padding={22}frame={{maxWidth:340,alignment:"leading"}}background={o.elevated}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Tt radius={24}color={o.border}/>}shadow={{color:"rgba(0,0,0,0.22)",radius:24,y:12}}onTapGesture={()=>{}}>
            <X font={19}fontWeight="heavy"foregroundStyle={o.fg}>
              {c(r,"planDeleteTitle")}
            </X>
            <X font={14}foregroundStyle={o.muted}>
              {c(r,"planDeleteMessage",{name:p.name})}
            </X>
            <Qe spacing={12}frame={{maxWidth:"infinity"}}padding={{top:4}}>
              <Qt/>
              <Ze action={()=>h(null)}buttonStyle="plain">
                <X font={15}fontWeight="semibold"foregroundStyle={o.muted}padding={{horizontal:12,vertical:8}}>
                  {c(r,"commonCancel")}
                </X>
              </Ze>
              <Ze action={async()=>{let A=p;h(null);try{await n.deleteRoutine(A.id),await a()}catch(v){y(c(r,"planLocalSaveFailed",{error:v instanceof Error?v.message:String(v)}))}}}buttonStyle="plain">
                <X font={15}fontWeight="bold"foregroundStyle={o.danger}padding={{horizontal:12,vertical:8}}>
                  {c(r,"commonDelete")}
                </X>
              </Ze>
            </Qe>
          </Ee>
        </Mt>:null}
    </Mt>}function Cm({routine:e,repo:n,exercises:t,locale:r,palette:o,onBack:i,onStartDay:a,onChanged:d}){let[g,s]=Oe([]),[u,l]=Oe(()=>Rd(e)),[f,p]=Oe(null),[h,m]=Oe(null),[y,b]=Oe(null);async function x(){let T=await n.listDaysForRoutine(e.id);s(T)}bm(()=>{l(Rd(e)),x()},[e.id]);function A(T){HapticFeedback.selection(),l(S=>{let w=!S.includes(T);return km(e,T,w),w?[...S,T]:S.filter(k=>k!==T)})}if(f)return<Fd week={f.week}day={f.day}initialName={f.existing?.name||`D${f.day}`}saveError={y}initialActions={f.existing?.actions??[]}exercises={t}locale={r}palette={o}onCancel={()=>p(null)}onSave={async(T,S)=>{b(null);try{await n.saveTrainingDay(e.id,f.week,f.day,T,S),p(null),b(null),await x(),await d()}catch(w){b(c(r,"planLocalSaveFailed",{error:w instanceof Error?w.message:String(w)}))}}}/>;let v=g.filter(T=>T.actions.length>0).length,P=c(r,"planSummary",{weeks:e.totalWeeks,days:e.daysPerWeek}),D=Array.from({length:e.totalWeeks},(T,S)=>S+1);return<Mt frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={o.bg}>
      <Ee spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={o.bg}>
        {}
        <Qe padding={{horizontal:_.pageInset,vertical:12}}frame={{maxWidth:"infinity"}}background={o.bg}>
          <Ze action={i}buttonStyle="plain">
            <Mt frame={{width:28,height:28,alignment:"leading"}}>
              <_t systemName="chevron.left"font={18}fontWeight="semibold"foregroundStyle={o.fg}/>
            </Mt>
          </Ze>
          <Qt/>
          <X font={17}fontWeight="bold"foregroundStyle={o.fg}>
            {c(r,"planDaySelection")}
          </X>
          <Qt/>
          <Mt frame={{width:28,height:28}}/>
        </Qe>

        <Pt palette={o}>
          <Ee alignment="leading"spacing={0}padding={{horizontal:_.pageInset,top:12,bottom:28}}>
            {}
            <Ee alignment="leading"spacing={6}padding={18}frame={{maxWidth:"infinity",alignment:"leading"}}background={Ce(o)}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Tt radius={24}color={o.border}/>}>
              <X font={24}fontWeight="heavy"foregroundStyle={o.fg}>
                {e.name}
              </X>
              <X font={14}foregroundStyle={o.muted}>
                {c(r,"planScheduledDays",{summary:P,count:v})}
              </X>
            </Ee>

            {y?<Ee alignment="leading"padding={{horizontal:14,vertical:10}}frame={{maxWidth:"infinity",alignment:"leading"}}background={o.dangerSoft}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}>
                <X font={13}foregroundStyle={o.danger}>
                  {y}
                </X>
              </Ee>:null}

            {}
            <Ee spacing={12}padding={{top:14}}frame={{maxWidth:"infinity"}}>
              {D.map(T=>{let S=e.completedWeeks.includes(T),w=u.includes(T);return<Ee key={T}alignment="leading"spacing={0}padding={14}frame={{maxWidth:"infinity",alignment:"leading"}}background={Ce(o)}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Tt radius={24}color={o.border}/>}>
                    {}
                    <Qe spacing={6}padding={{vertical:2}}frame={{maxWidth:"infinity"}}onTapGesture={()=>A(T)}>
                      <X font={17}fontWeight="heavy"foregroundStyle={o.fg}>
                        {c(r,"planWeek",{week:T})}
                      </X>
                      <Qt/>
                      <Ze action={async()=>{HapticFeedback.selection();try{await n.toggleRoutineWeekCompleted(e.id,T),await d()}catch(k){b(c(r,"planLocalSaveFailed",{error:k instanceof Error?k.message:String(k)}))}}}buttonStyle="plain">
                        <Mt frame={{width:36,height:36}}>
                          <_t systemName={S?"checkmark.circle.fill":"circle"}font={21}foregroundStyle={S?o.success:o.muted}/>
                        </Mt>
                      </Ze>
                      <_t systemName={w?"chevron.down":"chevron.up"}font={14}fontWeight="semibold"foregroundStyle={o.muted}/>
                    </Qe>

                    {}
                    {w?null:<Ee spacing={8}padding={{top:10}}frame={{maxWidth:"infinity"}}>
                        {Array.from({length:e.daysPerWeek},(k,E)=>E+1).map(k=>{let E=g.find(j=>j.week===T&&j.day===k),I=!!(E&&E.actions.length>0),B=E?.name||`D${k}`,Y=I?E.actions.slice(0,3).map(j=>On(j.exerciseName,r)).join(" · "):c(r,"planNoActions");return<Qe key={`${T}-${k}`}alignment="center"spacing={12}padding={14}frame={{maxWidth:"infinity",alignment:"leading"}}background={o.panel}clipShape={{type:"rect",cornerRadius:18,style:"continuous"}}overlay={<Tt radius={18}color={o.border}/>}>
                                <Qe alignment="center"spacing={12}frame={{maxWidth:"infinity",alignment:"leading"}}onTapGesture={()=>p({week:T,day:k,existing:E})}>
                                  {}
                                  <Mt frame={{width:44,height:44}}background={I?Hd(o):Os(o)}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}>
                                    <X font={14}fontWeight="heavy"foregroundStyle={I?o.accent:o.muted}>
                                      {`D${k}`}
                                    </X>
                                  </Mt>

                                  <Ee alignment="leading"spacing={3}frame={{maxWidth:"infinity",alignment:"leading"}}>
                                    <X font={16}fontWeight="heavy"lineLimit={1}foregroundStyle={o.fg}>
                                      {B}
                                    </X>
                                    <X font={13}lineLimit={1}foregroundStyle={o.muted}>
                                      {Y}
                                    </X>
                                  </Ee>
                                </Qe>

                                {I?<Ze action={async()=>{if(HapticFeedback.lightImpact(),e.archived){m(E);return}await a(e.id,E.id)}}buttonStyle="plain">
                                    <Mt frame={{width:44,height:44}}>
                                      <$f fill={o.accent}frame={{width:32,height:32}}/>
                                      <_t systemName="play.fill"font={13}foregroundStyle="#FFFFFF"offset={{x:1,y:0}}/>
                                    </Mt>
                                  </Ze>:<Ze action={()=>p({week:T,day:k,existing:E})}buttonStyle="plain">
                                    <Mt frame={{width:44,height:44}}>
                                      <_t systemName="plus.circle"font={24}foregroundStyle={o.muted}/>
                                    </Mt>
                                  </Ze>}
                              </Qe>})}
                      </Ee>}
                  </Ee>})}
            </Ee>
          </Ee>
        </Pt>
      </Ee>

      {}
      {h?<Mt frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={Od(o)}onTapGesture={()=>m(null)}>
          <Ee alignment="leading"spacing={14}padding={22}frame={{maxWidth:340,alignment:"leading"}}background={o.elevated}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Tt radius={24}color={o.border}/>}shadow={{color:"rgba(0,0,0,0.22)",radius:24,y:12}}onTapGesture={()=>{}}>
            <X font={19}fontWeight="heavy"foregroundStyle={o.fg}>
              {c(r,"planRestoreArchivedTitle")}
            </X>
            <X font={14}foregroundStyle={o.muted}>
              {c(r,"planRestoreArchivedMessage")}
            </X>
            <Qe spacing={12}frame={{maxWidth:"infinity"}}padding={{top:4}}>
              <Qt/>
              <Ze action={()=>m(null)}buttonStyle="plain">
                <X font={15}fontWeight="semibold"foregroundStyle={o.muted}padding={{horizontal:12,vertical:8}}>
                  {c(r,"commonCancel")}
                </X>
              </Ze>
              <Ze action={async()=>{let T=h;m(null),await n.setRoutineArchived(e.id,!1),await d(),await a(e.id,T.id)}}buttonStyle="plain">
                <X font={15}fontWeight="bold"foregroundStyle={o.accent}padding={{horizontal:12,vertical:8}}>
                  {c(r,"planRestoreActive")}
                </X>
              </Ze>
            </Qe>
          </Ee>
        </Mt>:null}
    </Mt>}function Pm({saveError:e,initial:n,exercises:t,locale:r,palette:o,onCancel:i,onSave:a}){let[d,g]=Oe(n.name),[s,u]=Oe(String(n.totalWeeks)),[l,f]=Oe(String(n.daysPerWeek)),[p,h]=Oe(n.totalWeeks),[m,y]=Oe(n.daysPerWeek),[b,x]=Oe(n.days),[A,v]=Oe(()=>Array.from({length:n.totalWeeks},(w,k)=>k+1)),[P,D]=Oe(null),[T,S]=Oe(!1);if(P){let w=Hs(P.week,P.day),k=b[w];return<Fd week={P.week}day={P.day}initialName={k?.name||`D${P.day}`}initialActions={k?.actions??[]}exercises={t}locale={r}palette={o}onCancel={()=>D(null)}onSave={async(E,I)=>{x(B=>({...B,[w]:{week:P.week,day:P.day,name:E,actions:I}})),D(null)}}/>}return<Ee spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={o.bg}>
      {}
      <Qe padding={{horizontal:_.pageInset,vertical:12}}frame={{maxWidth:"infinity"}}background={o.bg}>
        <Ze action={i}buttonStyle="plain">
          <Mt frame={{width:32,height:32,alignment:"leading"}}>
            <_t systemName="xmark"font={17}fontWeight="semibold"foregroundStyle={o.fg}/>
          </Mt>
        </Ze>
        <Qt/>
        <X font={17}fontWeight="bold"foregroundStyle={o.fg}>
          {c(r,"planEditTitle")}
        </X>
        <Qt/>
        <Ze disabled={T}action={async()=>{if(!T){S(!0);try{await a({...n,name:d,totalWeeks:p,daysPerWeek:m,days:b})}finally{S(!1)}}}}buttonStyle="plain">
          <X font={15}fontWeight="bold"foregroundStyle={T?o.muted:o.accent}>
            {c(r,"commonSave")}
          </X>
        </Ze>
      </Qe>
      {e?<X font={13}foregroundStyle={o.danger}>{e}</X>:null}

      <Pt palette={o}>
        <Ee alignment="leading"spacing={14}padding={{horizontal:_.pageInset,top:8,bottom:28}}>
          {}
          <Ee alignment="leading"spacing={6}frame={{maxWidth:"infinity",alignment:"leading"}}>
            <X font={12}fontWeight="bold"foregroundStyle={o.muted}>
              {c(r,"planName")}
            </X>
            <$n title={c(r,"planName")}prompt={c(r,"planNewName")}value={d}onChanged={g}font={15}foregroundStyle={o.fg}padding={{horizontal:14,vertical:12}}background={Ce(o)}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Tt radius={16}color={o.border}/>}/>
          </Ee>

          {}
          <Qe spacing={12}frame={{maxWidth:"infinity"}}>
            <Ee alignment="leading"spacing={6}frame={{maxWidth:"infinity",alignment:"leading"}}>
              <X font={12}fontWeight="bold"foregroundStyle={o.muted}>
                {c(r,"planCycle")}
              </X>
              <Qe spacing={6}padding={{horizontal:14,vertical:11}}frame={{maxWidth:"infinity"}}background={Ce(o)}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Tt radius={16}color={o.border}/>}>
                <$n title={c(r,"planCycle")}prompt="4"value={s}onChanged={w=>{u(w);let k=parseInt(w,10);Number.isFinite(k)&&k>=1&&k<=12&&(h(k),v(E=>{let I=new Set(E);for(let B=1;B<=k;B++)B>p&&I.add(B);return[...I]}))}}keyboardType="numberPad"font={15}fontWeight="bold"monospacedDigit={!0}frame={{width:42}}/>
                <X font={13}foregroundStyle={o.muted}lineLimit={1}>
                  {c(r,"planWeeksSuffix")}
                </X>
                <Qt/>
              </Qe>
            </Ee>

            <Ee alignment="leading"spacing={6}frame={{maxWidth:"infinity",alignment:"leading"}}>
              <X font={12}fontWeight="bold"foregroundStyle={o.muted}>
                {c(r,"planDaysPerWeek")}
              </X>
              <Qe spacing={6}padding={{horizontal:14,vertical:11}}frame={{maxWidth:"infinity"}}background={Ce(o)}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Tt radius={16}color={o.border}/>}>
                <$n title={c(r,"planDaysPerWeek")}prompt="4"value={l}onChanged={w=>{f(w);let k=parseInt(w,10);Number.isFinite(k)&&k>=1&&k<=7&&y(k)}}keyboardType="numberPad"font={15}fontWeight="bold"monospacedDigit={!0}frame={{width:42}}/>
                <X font={13}foregroundStyle={o.muted}lineLimit={1}>
                  {c(r,"planDaysSuffix")}
                </X>
                <Qt/>
              </Qe>
            </Ee>
          </Qe>

          {}
          <X font={12}fontWeight="heavy"foregroundStyle={o.muted}padding={{top:6}}>
            {c(r,"planArrangement")}
          </X>

          {}
          {Array.from({length:p},(w,k)=>k+1).map(w=>{let k=A.includes(w);return<Ee key={w}alignment="leading"spacing={0}frame={{maxWidth:"infinity",alignment:"leading"}}background={o.panel}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Tt radius={24}color={o.border}/>}>
                <Qe spacing={8}padding={14}frame={{maxWidth:"infinity"}}onTapGesture={()=>v(E=>E.includes(w)?E.filter(I=>I!==w):[...E,w])}>
                  <X font={16}fontWeight="heavy"foregroundStyle={o.fg}>
                    {c(r,"planWeek",{week:w})}
                  </X>
                  <Qt/>
                  <X font={12}fontWeight="bold"foregroundStyle={o.muted}>
                    {`D1–D${m}`}
                  </X>
                  <_t systemName={k?"chevron.up":"chevron.down"}font={14}fontWeight="semibold"foregroundStyle={o.muted}/>
                </Qe>

                {k?<Ee spacing={0}frame={{maxWidth:"infinity"}}>
                    <Md cornerRadius={0}fill={o.border}frame={{maxWidth:"infinity",height:1}}/>
                    <Am columns={vm}spacing={10}padding={12}frame={{maxWidth:"infinity"}}>
                      {Array.from({length:m},(E,I)=>I+1).map(E=>{let I=b[Hs(w,E)],B=I&&I.actions.length>0?I.actions.slice(0,2).map(Y=>On(Y.exerciseName,r)).join("、"):"—";return<Ee key={`${w}-${E}`}alignment="leading"spacing={3}padding={12}frame={{maxWidth:"infinity",minHeight:82,alignment:"topLeading"}}background={Ce(o)}clipShape={{type:"rect",cornerRadius:18,style:"continuous"}}overlay={<Tt radius={18}color={o.border}/>}onTapGesture={()=>D({week:w,day:E})}>
                            <X font={12}fontWeight="heavy"foregroundStyle={o.accent}>
                              {`D${E}`}
                            </X>
                            <X font={14}fontWeight="bold"lineLimit={2}foregroundStyle={o.fg}>
                              {I?.name||`D${E}`}
                            </X>
                            <X font={12}lineLimit={2}foregroundStyle={o.muted}>
                              {B}
                            </X>
                          </Ee>})}
                    </Am>
                  </Ee>:null}
              </Ee>})}
        </Ee>
      </Pt>
    </Ee>}function Fd({saveError:e,week:n,day:t,initialName:r,initialActions:o,exercises:i,locale:a,palette:d,onCancel:g,onSave:s}){let[u,l]=Oe(r),[f,p]=Oe(o.map(A=>({...A}))),[h,m]=Oe(!1),[y,b]=Oe(!1);if(h)return<Eo title={c(a,"planAddExercise")}exercises={i}locale={a}palette={d}selectedBlocks={_a(f,i)}selectedCount={f.length}onCancel={()=>m(!1)}onToggle={A=>{let v=A.chineseName||A.englishName;p(P=>{let D=_a(P,i).get(A.id);return D!=null?P.filter((T,S)=>S!==D):[...P,{exerciseName:v,exerciseId:A.id,exerciseSyncId:A.syncId,targetSets:3,targetReps:10,targetWeight:null,targetDurationSeconds:null,restSeconds:90,recordMode:"standard",note:""}]})}}/>;function x(A,v){p(P=>P.map((D,T)=>T===A?{...D,...v}:D))}return<Ee spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={d.bg}>
      {}
      <Qe padding={{horizontal:_.pageInset,vertical:12}}frame={{maxWidth:"infinity"}}background={d.bg}>
        <Ze action={g}buttonStyle="plain">
          <Mt frame={{width:32,height:32,alignment:"leading"}}>
            <_t systemName="xmark"font={17}fontWeight="semibold"foregroundStyle={d.fg}/>
          </Mt>
        </Ze>
        <Qt/>
        <X font={17}fontWeight="bold"foregroundStyle={d.fg}>
          {c(a,"planDayTitle",{week:n,day:t})}
        </X>
        <Qt/>
        <Ze disabled={y}action={async()=>{if(!y){b(!0);try{await s(u.trim()||`D${t}`,f)}finally{b(!1)}}}}buttonStyle="plain">
          <X font={15}fontWeight="bold"foregroundStyle={y?d.muted:d.accent}>
            {c(a,"commonSave")}
          </X>
        </Ze>
      </Qe>
      {e?<X font={13}foregroundStyle={d.danger}>{e}</X>:null}

      <Pt palette={d}>
        <Ee alignment="leading"spacing={14}padding={{horizontal:_.pageInset,top:8,bottom:28}}>
          {}
          <Ee alignment="leading"spacing={6}frame={{maxWidth:"infinity",alignment:"leading"}}>
            <X font={12}fontWeight="bold"foregroundStyle={d.muted}>
              {c(a,"planDayName")}
            </X>
            <$n title={c(a,"planDayName")}prompt={`D${t}`}value={u}onChanged={l}font={15}foregroundStyle={d.fg}padding={{horizontal:14,vertical:12}}background={Ce(d)}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Tt radius={16}color={d.border}/>}/>
          </Ee>

          {}
          <Ze action={()=>m(!0)}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
            <Qe spacing={6}frame={{maxWidth:"infinity",height:48}}background={d.controlOverlay}clipShape={{type:"rect",cornerRadius:18,style:"continuous"}}overlay={<Tt radius={18}color={d.controlOverlayBorder}/>}>
              <Qt/>
              <_t systemName="plus"font={16}fontWeight="bold"foregroundStyle={d.accent}/>
              <X font={15}fontWeight="bold"foregroundStyle={d.accent}>
                {c(a,"planAddExercise")}
              </X>
              <Qt/>
            </Qe>
          </Ze>

          {}
          <X font={12}fontWeight="heavy"foregroundStyle={d.muted}>
            {c(a,"planActionList",{count:f.length})}
          </X>

          {f.length===0?<Ee spacing={10}padding={18}frame={{maxWidth:"infinity"}}background={d.panel}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Tt radius={24}color={d.border}/>}>
              <Mt frame={{width:42,height:42}}background={Os(d)}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}>
                <_t systemName="calendar"font={19}foregroundStyle={d.muted}/>
              </Mt>
              <X font={14}foregroundStyle={d.muted}>
                {c(a,"planNoExerciseHint")}
              </X>
            </Ee>:<Ee spacing={9}frame={{maxWidth:"infinity"}}>
              {f.map((A,v)=>{let P=$e(A.recordMode),D=P==="free";return<Ee key={`${v}-${A.exerciseName}`}alignment="leading"spacing={10}padding={14}frame={{maxWidth:"infinity",alignment:"leading"}}background={Ce(d)}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Tt radius={24}color={d.border}/>}>
                    {}
                    <Qe spacing={12}frame={{maxWidth:"infinity"}}>
                      <Mt frame={{width:34,height:34}}background={Hd(d)}clipShape={{type:"rect",cornerRadius:10,style:"continuous"}}>
                        <X font={14}fontWeight="heavy"foregroundStyle={d.accent}monospacedDigit={!0}>
                          {String(v+1)}
                        </X>
                      </Mt>
                      <X font={15}fontWeight="bold"lineLimit={2}foregroundStyle={d.fg}frame={{maxWidth:"infinity",alignment:"leading"}}>
                        {On(A.exerciseName,a)}
                      </X>
                      <Ze action={()=>p(T=>T.filter((S,w)=>w!==v))}buttonStyle="plain">
                        <X font={14}fontWeight="bold"foregroundStyle={d.danger}>
                          {c(a,"planRemove")}
                        </X>
                      </Ze>
                    </Qe>

                    {}
                    <Ee frame={{maxWidth:320}}>
                      <Ur options={[{value:"standard",label:c(a,"planRecordModeStandard")},{value:"free",label:c(a,"planRecordModeFree")}]}selected={P}onSelect={T=>{x(v,{recordMode:T,targetSets:Gt(T,void 0),targetDurationSeconds:T==="free"?A.targetDurationSeconds??0:null})}}/>
                    </Ee>

                    {}
                    <Qe spacing={8}padding={{horizontal:10,vertical:8}}frame={{maxWidth:"infinity",alignment:"leading"}}background={d.panel}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}overlay={<Tt radius={14}color={d.border}/>}>
                      <Qe spacing={2}>
                        <$n title={c(a,"planSetSuffix")}prompt="3"value={String(A.targetSets)}onChanged={T=>{let S=parseInt(T.trim(),10);Number.isFinite(S)&&x(v,{targetSets:Math.max(1,Math.min(10,S))})}}keyboardType="numberPad"font={14}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:28}}/>
                        <X font={12}fontWeight="bold"foregroundStyle={d.muted}>
                          {c(a,"planSetSuffix")}
                        </X>
                      </Qe>

                      {D?null:<Qe spacing={6}>
                          <X font={12}fontWeight="bold"foregroundStyle={d.muted}>
                            ×
                          </X>
                          <Qe spacing={2}>
                            <$n title={c(a,"planRepSuffix")}prompt="10"value={A.targetReps!=null?String(A.targetReps):""}onChanged={T=>{let S=parseInt(T.trim(),10);x(v,{targetReps:Number.isFinite(S)?Math.max(1,Math.min(50,S)):null})}}keyboardType="numberPad"font={14}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:32}}/>
                            <X font={12}fontWeight="bold"foregroundStyle={d.muted}>
                              {c(a,"planRepSuffix")}
                            </X>
                          </Qe>
                        </Qe>}

                      <Qe spacing={2}>
                        <$n title={c(a,"planWeight")}prompt={c(a,"planWeight")}value={Tm(A.targetWeight)}onChanged={T=>{let S=T.trim();if(!S){x(v,{targetWeight:null});return}let w=parseFloat(S);Number.isFinite(w)&&x(v,{targetWeight:Math.max(0,Math.min(9999,w))})}}keyboardType="decimalPad"font={14}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:42}}/>
                        <X font={12}fontWeight="bold"foregroundStyle={d.muted}>
                          {c(a,"workoutUnitKg")}
                        </X>
                      </Qe>

                      {D?<Qe spacing={2}>
                          <$n title={c(a,"planDuration")}prompt="0"value={A.targetDurationSeconds!=null?String(A.targetDurationSeconds):""}onChanged={T=>{let S=T.trim();if(!S){x(v,{targetDurationSeconds:null});return}let w=parseInt(S,10);Number.isFinite(w)&&x(v,{targetDurationSeconds:Math.max(0,Math.min(86400,w))})}}keyboardType="numberPad"font={14}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:44}}/>
                          <X font={12}fontWeight="bold"foregroundStyle={d.muted}>
                            {c(a,"workoutUnitSeconds")}
                          </X>
                        </Qe>:null}

                      <Qe spacing={2}>
                        <$n title={c(a,"planRest")}prompt={c(a,"planRest")}value={A.restSeconds!=null?String(A.restSeconds):""}onChanged={T=>{let S=T.trim();if(!S){x(v,{restSeconds:null});return}let w=parseInt(S,10);Number.isFinite(w)&&x(v,{restSeconds:Math.max(0,Math.min(3600,w))})}}keyboardType="numberPad"font={14}fontWeight="heavy"monospacedDigit={!0}multilineTextAlignment="center"frame={{width:38}}/>
                        <X font={12}fontWeight="bold"foregroundStyle={d.muted}>
                          {c(a,"workoutUnitSeconds")}
                        </X>
                      </Qe>

                      <Qt/>
                    </Qe>

                    {}
                    <$n title={c(a,"workoutNote")}prompt={c(a,"planNoteHint")}value={A.note??""}onChanged={T=>x(v,{note:T})}font={14}foregroundStyle={d.fg}padding={{horizontal:12,vertical:10}}background={d.panel}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}overlay={<Tt radius={14}color={d.border}/>}/>
                  </Ee>})}
            </Ee>}
        </Ee>
      </Pt>
    </Ee>}import{Button as Dn,FlowLayout as Hm,HStack as Je,Image as An,ProgressView as Om,Rectangle as Et,RoundedRectangle as Pa,Spacer as Lt,Text as Z,TextField as Wm,VStack as Ae,ZStack as Bi,useEffect as Xs,useRef as Ii,useState as et}from"scripting";var z={themeMode:"yours.themeMode",locale:"yours.locale",reduceMotion:"yours.reduceMotion",volumeRange:"profile.volumeRange",homeShowCalendar:"home.showCalendar",homeCalendarExpanded:"home.calendarExpanded",lastBackupAt:"backup.lastBackupAt",lastBackupDateKey:"backup.lastBackupDateKey",lastICloudExportedAt:"backup.lastICloudExportedAt",dailyBackupEnabled:"backup.dailyEnabled",vaultBookmarkId:"vault.bookmarkId",vaultDisplayName:"vault.displayName",lastVaultExportedAt:"vault.lastExportedAt",skillsLinkCopied:"skills.linkCopied",deviceId:"sync.deviceId",serverUrl:"sync.serverUrl",serverEnabled:"sync.enabled",serverLastCursor:"sync.lastCursor",serverLastSyncAt:"sync.lastSyncAt",serverLastBackupAt:"sync.lastBackupAt",keychainToken:"yours.serverSync.token"};function Ws(e){let n=e.toLowerCase();return n.includes("token")||n.includes("secret")||n.includes("password")||n.includes("authorization")||n.includes("keychain")||n.includes("bearer")?!1:e.startsWith("yours.")||e.startsWith("profile.")||e.startsWith("home.")||e.startsWith("backup.")}function Jr(e){let n=e.get(z.deviceId);if(n&&n.trim())return n.trim();let t=`scripting-${Vt()}`;return e.set(z.deviceId,t),t}function zd(e){let n={},t=e.keys?.()??[];for(let r of t)if(Ws(r)){let o=e.get(r);o!==void 0&&(n[r]=o)}return{schemaVersion:1,themeMode:e.get(z.themeMode)??"system",locale:e.get(z.locale)??"system",reduceMotionOverride:!!(e.get(z.reduceMotion)??!1),volumeRange:e.get(z.volumeRange)??"week",homeCalendar:{showCalendar:e.get(z.homeShowCalendar)??!0,expanded:e.get(z.homeCalendarExpanded)??!1},lastBackupAt:e.get(z.lastBackupAt)??null,lastBackupDateKey:e.get(z.lastBackupDateKey)??null,vaultBookmarkId:e.get(z.vaultBookmarkId)??null,deviceId:Jr(e),extra:n}}function Qd(e,n,t=2){return{schemaVersion:2,protocolVersion:t,exportedAt:n,deviceId:Jr(e),serverUrl:e.get(z.serverUrl)??"",enabled:!!(e.get(z.serverEnabled)??!1),lastCursor:Number(e.get(z.serverLastCursor)??0),lastSyncAt:e.get(z.serverLastSyncAt)??null}}function Ud(e,n,t){return e.get(z.dailyBackupEnabled)??!0?e.get(z.lastBackupDateKey)!==n?!0:t:!1}import{HStack as Dm,Text as Xd,VStack as Yd,useEffect as Bm,useRef as Im,useState as Nm}from"scripting";function Rm(e){if(!Number.isFinite(e))return"0";let n=Math.round(e),t=Math.abs(n).toString(),r=n<0?"-":"";for(let o=0;o<t.length;o++)o>0&&(t.length-o)%3===0&&(r+=","),r+=t[o];return r}function Mm({digit:e,place:n,digitWidth:t,lineHeight:r,fontSize:o,letterSpacing:i,color:a,reduceMotion:d}){let[g,s]=Nm(()=>d?e:0),u=Im(null);return Bm(()=>{if(u.current&&(clearTimeout(u.current),u.current=null),d){s(e);return}let l=n*30;if(l===0){s(e);return}return u.current=setTimeout(()=>{s(e)},l),()=>{u.current&&(clearTimeout(u.current),u.current=null)}},[e,n,d]),<Yd alignment="center"spacing={0}frame={{width:t,height:r,alignment:"top"}}clipped={!0}>
      <Yd alignment="center"spacing={0}offset={{x:0,y:-g*r}}animation={d?void 0:{animation:Animation.spring({duration:.72,bounce:.22}),value:g}}>
        {[0,1,2,3,4,5,6,7,8,9].map(l=><Xd key={l}font={o}fontWeight="heavy"fontWidth="condensed"monospacedDigit={!0}kerning={i}foregroundStyle={a}lineLimit={1}frame={{width:t,height:r}}>
            {String(l)}
          </Xd>)}
      </Yd>
    </Yd>}function Ta({value:e,fontSize:n,lineHeight:t,letterSpacing:r=0,color:o,reduceMotion:i=!1}){let a=Rm(e),d=Array.from(a),g=t??Math.ceil(n*1.05),s=Math.ceil(n*.56);return<Dm spacing={0}alignment="center"accessibilityLabel={a}>
      {d.map((u,l)=>{let f=d.length-1-l;return u>="0"&&u<="9"?<Mm key={`d${f}`}digit={Number(u)}place={f}digitWidth={s}lineHeight={g}fontSize={n}letterSpacing={r}color={o}reduceMotion={i}/>:<Xd key={`s${f}`}font={n}fontWeight="heavy"fontWidth="condensed"monospacedDigit={!0}kerning={r}foregroundStyle={o}lineLimit={1}frame={{height:g}}>
            {u}
          </Xd>})}
    </Dm>}var wa="1.0.2",Fs="https://yours-app.uk",jd="https://yours-app.uk/privacy-policy.html",zs="https://github.com/Maqiaogongmin/yours-app",Jd="https://github.com/Maqiaogongmin/YoursVault/tree/main/skills",Lm=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];function $t(e){return String(e).padStart(2,"0")}function xa(e){if(e==null||e==="")return null;let n=new Date(e);return Number.isNaN(n.getTime())?null:n}function Gd(e,n,t){if(!e||n<=0)return null;let r=e.trim().split("-");if(r.length!==3)return null;let o=Number(r[0]),i=Number(r[1]),a=Number(r[2]);return!Number.isFinite(o)||!Number.isFinite(i)||!Number.isFinite(a)||i<1||i>12||a<1||a>31?null:t==="zh"||t==="ja"?c(t,"profileSinceDate",{date:`${o}.${$t(i)}.${$t(a)}`}):c(t,"profileSinceDate",{date:`${Lm[i-1]} ${a}, ${o}`})}function Gr(e){let n=xa(e);return n?`${$t(n.getMonth()+1)}-${$t(n.getDate())} ${$t(n.getHours())}:${$t(n.getMinutes())}`:""}function Vd(e){let n=xa(e);return n?`${$t(n.getHours())}:${$t(n.getMinutes())}`:""}function Kd(e){let n=xa(e);return n?`${$t(n.getMonth()+1)}-${$t(n.getDate())}`:""}function qd(e,n,t){let r=xa(e);if(!r)return null;let i=r.getFullYear()===n.getFullYear()&&r.getMonth()===n.getMonth()&&r.getDate()===n.getDate()?`${$t(r.getHours())}:${$t(r.getMinutes())}`:`${$t(r.getMonth()+1)}-${$t(r.getDate())}`;return c(t,"profileBackedUpAt",{time:i})}function Zd(e,n){let t=e.trim().replace(/[。.]+$/,""),r=c(n,"skillsPromptPrefix"),o=c(n,"skillsPromptMiddle"),i=c(n,"skillsPromptEnd");return t?`${r}$yours-agent${o}${t}${i}`:`${r}$yours-agent${o}`}function Qs(e){let n=e.trim().match(/^https?:\/\/([^/?#]+)/i);return n&&n[1]?n[1]:null}function Ca(e){return e.brightness==="light"?"rgba(216, 111, 50, 0.14)":"rgba(232, 121, 58, 0.16)"}function Fm(e){return e.brightness==="light"?"rgba(31, 26, 23, 0.06)":"rgba(242, 240, 237, 0.06)"}function Da(e){return e.brightness==="light"?"rgba(230, 230, 233, 0.70)":"rgba(56, 55, 71, 0.70)"}function Ba({radius:e,color:n,lineWidth:t=1}){return<Pa cornerRadius={e}style="continuous"fill="clear"stroke={{shapeStyle:n,strokeStyle:{lineWidth:t}}}allowsHitTesting={!1}/>}function Mr({padding:e=18,palette:n,children:t}){let r=Array.isArray(t)?t.filter(o=>o!=null&&typeof o!="boolean"):t!=null&&typeof t!="boolean"?t:void 0;return<Ae alignment="leading"spacing={0}padding={e}frame={{maxWidth:"infinity",alignment:"leading"}}background={Ce(n)}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Ba radius={24}color={n.border}/>}>
      {r}
    </Ae>}function Ro({icon:e,title:n,trailingValue:t,trailingNumeric:r=!1,trailing:o,showChevron:i=!0,palette:a,onTap:d}){let g=<Je spacing={0}padding={{horizontal:16,vertical:8}}frame={{maxWidth:"infinity",minHeight:62}}background="rgba(0, 0, 0, 0.001)">
      <Bi frame={{width:36,height:36}}background={Ca(a)}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}>
        <An systemName={e}font={18}foregroundStyle={a.accent}/>
      </Bi>
      <Ae frame={{width:14}}/>
      <Z font={16}fontWeight="bold"foregroundStyle={a.fg}lineLimit={1}>
        {n}
      </Z>
      <Lt/>
      {t&&t.trim().length>0?<Z font={r?15:14}fontWeight={r?"bold":"regular"}fontWidth={r?"condensed":void 0}monospacedDigit={r}foregroundStyle={a.muted}lineLimit={1}padding={{trailing:o||i?8:0}}>
          {t}
        </Z>:null}
      {o||(i?<An systemName="chevron.right"font={14}fontWeight="semibold"foregroundStyle={a.subtle}/>:null)}
    </Je>;return d?<Dn action={d}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
      {g}
    </Dn>:g}function Pi({icon:e,label:n,primary:t=!1,muted:r=!1,running:o=!1,dimmed:i=!1,expand:a=!0,palette:d,onTap:g}){let s=t?"#FFFFFF":r?d.subtle:d.accent,u=t?d.accent:d.elevated;return<Dn action={()=>{!i&&!o&&g()}}buttonStyle="plain"disabled={i||o}frame={a?{maxWidth:"infinity"}:void 0}opacity={i?.42:1}>
      <Je spacing={8}padding={{horizontal:14}}frame={a?{maxWidth:"infinity",height:48}:{height:48}}background={u}clipShape={{type:"rect",cornerRadius:15,style:"continuous"}}overlay={t?void 0:<Ba radius={15}color={d.border}/>}>
        {a?<Lt/>:null}
        {o?<Om tint={s}frame={{width:17,height:17}}/>:<An systemName={e}font={16}fontWeight="semibold"foregroundStyle={s}/>}
        <Z font={14}fontWeight="heavy"foregroundStyle={s}lineLimit={1}>
          {n}
        </Z>
        {a?<Lt/>:null}
      </Je>
    </Dn>}function Us({outcome:e,palette:n,topSpacing:t=12}){let[r,o]=et(!1),[i,a]=et(!1),d=Ii(null);if(Xs(()=>{if(d.current&&(clearTimeout(d.current),d.current=null),!e||!e.message.trim()){o(!1),a(!1);return}return o(!0),a(!1),e.tone!=="danger"&&(d.current=setTimeout(()=>{o(!1)},3400)),()=>{d.current&&(clearTimeout(d.current),d.current=null)}},[e?.id,e?.message,e?.tone]),!r||!e)return null;let g=e.tone==="danger"?n.danger:e.tone==="muted"?n.muted:n.success;return<Dn action={()=>a(s=>!s)}buttonStyle="plain"frame={{maxWidth:"infinity",alignment:"leading"}}>
      <Z font={13}fontWeight="bold"foregroundStyle={g}lineLimit={i?void 0:2}padding={{top:t}}>
        {e.message}
      </Z>
    </Dn>}function Ys({title:e,palette:n,onBack:t}){return<Je padding={{horizontal:10,top:8,bottom:6}}frame={{maxWidth:"infinity"}}background={n.bg}>
      <Dn action={t}buttonStyle="plain">
        <An systemName="chevron.left"font={20}fontWeight="semibold"foregroundStyle={n.fg}frame={{width:40,height:40}}/>
      </Dn>
      <Lt/>
      <Z font={18}fontWeight="heavy"foregroundStyle={n.fg}lineLimit={1}>
        {e}
      </Z>
      <Lt/>
      <Ae frame={{width:40,height:40}}/>
    </Je>}function Qm({dataActions:e,locale:n,palette:t,reduceMotion:r,onOpenSheet:o,onBack:i}){let[a,d]=et(null),[g,s]=et(null),[u,l]=et(null),[f,p]=et(null),[h,m]=et(0),y=Ii(0),b=Ii([]);Xs(()=>()=>{for(let I of b.current)clearTimeout(I)},[]);function x(I,B="success"){return y.current+=1,{id:y.current,message:I,tone:B}}function A(I){if(!r){for(let Y of b.current)clearTimeout(Y);let B=[-6,6,-4,4,0];b.current=B.map((Y,j)=>setTimeout(()=>m(Y),j*55))}s(x(I,"muted"))}async function v(I,B,Y){if(a==null){d(I);try{let j=await B();Y(x(j.message,j.tone))}catch(j){Y(x(j instanceof Error?j.message:String(j),"danger"))}finally{d(null)}}}let P=a!=null,D=e.iCloudStatus.available,T=D?e.lastICloudExportedAt?c(n,"dataICloudAt",{time:Vd(e.lastICloudExportedAt)}):c(n,"dataSaveToICloud"):e.iCloudStatus.state==="signedOut"?c(n,"dataICloudSignedOut"):c(n,"dataICloudUnavailable"),S=e.serverUrl.trim().length>0,w=Da(t),k=e.lastBackupAt?Gr(e.lastBackupAt):"",E=e.lastVaultExportedAt?c(n,"dataVaultExportedAt",{time:Gr(e.lastVaultExportedAt)}):c(n,"dataVaultNotExported");return<Ae spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={t.bg}>
      <Ys title={c(n,"dataManagement")}palette={t}onBack={i}/>
      <Pt palette={t}>
        <Ae alignment="leading"spacing={14}padding={{leading:_.pageInset,trailing:_.pageInset,top:8,bottom:28}}>
          {}
          <Mr padding={16}palette={t}>
            <Je spacing={14}frame={{maxWidth:"infinity"}}>
              <Bi frame={{width:52,height:52}}background={Ca(t)}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}>
                <An systemName="archivebox"font={24}foregroundStyle={t.accent}/>
              </Bi>
              <Ae alignment="leading"spacing={3}>
                <Z font={12}fontWeight="heavy"foregroundStyle={t.muted}>
                  {c(n,"dataLastBackupLabel")}
                </Z>
                {k?<Z font={30}fontWeight="heavy"fontWidth="condensed"monospacedDigit={!0}foregroundStyle={t.fg}lineLimit={1}>
                    {k}
                  </Z>:<Z font={20}fontWeight="heavy"foregroundStyle={t.muted}lineLimit={1}>
                    {c(n,"dataNoBackupYet")}
                  </Z>}
              </Ae>
              <Lt/>
            </Je>

            <Ae frame={{height:16}}/>
            <Ae spacing={10}frame={{maxWidth:"infinity"}}>
              <Pi icon="square.and.arrow.up"label={c(n,"dataBackupAndShare")}running={a==="backup"}dimmed={P&&a!=="backup"}palette={t}onTap={()=>{v("backup",e.onBackupAndShare,s)}}/>
              <Ae frame={{maxWidth:"infinity"}}offset={{x:h,y:0}}animation={{animation:Animation.easeOut(.1),value:h}}>
                <Pi icon="icloud.and.arrow.up"label={T}muted={!D}running={a==="icloud"}dimmed={P&&a!=="icloud"}palette={t}onTap={()=>{D?v("icloud",e.onExportBackupToICloud,s):A(T)}}/>
              </Ae>
            </Ae>

            <Z font={12}foregroundStyle={t.subtle}padding={{top:10}}>
              {c(n,"dataBackupPlaintextNote")}
            </Z>

            <Us outcome={g}palette={t}/>

            <Ae frame={{height:14}}/>
            <Et fill={w}frame={{maxWidth:"infinity",height:1}}/>
            <Dn action={()=>{P||o("restore")}}buttonStyle="plain"disabled={P}frame={{maxWidth:"infinity"}}opacity={P?.42:1}>
              <Je spacing={10}padding={{top:14,bottom:2}}frame={{maxWidth:"infinity"}}background="rgba(0, 0, 0, 0.001)">
                <An systemName="clock.arrow.circlepath"font={17}foregroundStyle={t.danger}/>
                <Z font={15}fontWeight="bold"foregroundStyle={t.fg}>
                  {c(n,"dataRestoreFromBackup")}
                </Z>
                <Lt/>
                <An systemName="chevron.right"font={14}fontWeight="semibold"foregroundStyle={t.subtle}/>
              </Je>
            </Dn>
          </Mr>

          {}
          <Mr padding={16}palette={t}>
            <Je spacing={12}frame={{maxWidth:"infinity"}}>
              <Bi frame={{width:36,height:36}}background={Ca(t)}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}>
                <An systemName="folder"font={17}foregroundStyle={t.accent}/>
              </Bi>
              <Z font={16}fontWeight="heavy"foregroundStyle={t.fg}lineLimit={1}>
                {c(n,"yoursVaultName")}
              </Z>
              <Lt/>
              <Z font={13}foregroundStyle={t.muted}lineLimit={1}>
                {E}
              </Z>
            </Je>
            <Ae frame={{height:14}}/>
            <Je spacing={10}frame={{maxWidth:"infinity"}}>
              <Pi icon="arrow.up.to.line"label={c(n,"dataVaultExportBtn")}running={a==="vaultExport"}dimmed={P&&a!=="vaultExport"}palette={t}onTap={()=>{v("vaultExport",e.onExportVault,l)}}/>
              <Pi icon="tray.and.arrow.down"label={c(n,"dataVaultImportBtn")}running={a==="vaultImport"}dimmed={P&&a!=="vaultImport"}palette={t}onTap={()=>{v("vaultImport",e.onImportVaultInbox,l)}}/>
            </Je>
            <Us outcome={u}palette={t}/>
          </Mr>

          {}
          {S?<Mr padding={16}palette={t}>
              <Je spacing={12}frame={{maxWidth:"infinity"}}>
                <Bi frame={{width:36,height:36}}background={Ca(t)}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}>
                  <An systemName="checkmark.icloud"font={17}foregroundStyle={t.accent}/>
                </Bi>
                <Z font={16}fontWeight="heavy"foregroundStyle={t.fg}>
                  {c(n,"serverSync")}
                </Z>
                <Lt/>
                <Dn action={()=>{P||o("serverSettings")}}buttonStyle="plain"disabled={P}accessibilityLabel={c(n,"dataServerSettingsTooltip")}>
                  <An systemName="slider.horizontal.3"font={17}foregroundStyle={t.muted}frame={{width:32,height:32}}/>
                </Dn>
              </Je>

              <Ae frame={{height:14}}/>
              <Je spacing={12}frame={{maxWidth:"infinity"}}>
                <Ae alignment="leading"spacing={5}>
                  <Ta value={e.pendingSyncCount}fontSize={30}lineHeight={30}color={t.fg}reduceMotion={r}/>
                  <Z font={12}fontWeight="heavy"foregroundStyle={t.muted}>
                    {e.pendingSyncCount>0?c(n,"dataServerPendingCount"):c(n,"dataServerAllSynced")}
                  </Z>
                </Ae>
                <Lt/>
                <Pi icon="arrow.triangle.2.circlepath"label={c(n,"dataServerSyncNow")}primary={!0}expand={!1}running={a==="serverSync"}dimmed={P&&a!=="serverSync"}palette={t}onTap={()=>{v("serverSync",e.onSyncServer,p)}}/>
              </Je>

              <Z font={13}foregroundStyle={e.serverStatusError?t.danger:t.muted}padding={{top:12}}>
                {e.serverStatusError??(e.serverLatestBackupAt?c(n,"dataServerLatestSnapshot",{time:Gr(e.serverLatestBackupAt)}):c(n,"dataServerNoSnapshot"))}
              </Z>
              <Us outcome={f}palette={t}/>
            </Mr>:<Dn action={()=>{P||o("serverSettings")}}buttonStyle="plain"disabled={P}frame={{maxWidth:"infinity"}}>
              <Je spacing={12}padding={16}frame={{maxWidth:"infinity"}}background={Ce(t)}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Ba radius={24}color={t.border}/>}>
                <Bi frame={{width:36,height:36}}background={Fm(t)}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}>
                  <An systemName="icloud.slash"font={17}foregroundStyle={t.subtle}/>
                </Bi>
                <Z font={16}fontWeight="heavy"foregroundStyle={t.fg}>
                  {c(n,"serverSync")}
                </Z>
                <Lt/>
                <Z font={13}foregroundStyle={t.muted}>
                  {c(n,"dataServerUnconfigured")}
                </Z>
                <An systemName="chevron.right"font={14}fontWeight="semibold"foregroundStyle={t.subtle}/>
              </Je>
            </Dn>}
        </Ae>
      </Pt>
    </Ae>}function _d({number:e,heading:n,subheading:t,palette:r,children:o}){return<Ae alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
      <Et fill={r.border}frame={{maxWidth:"infinity",height:1}}/>
      <Ae frame={{height:18}}/>
      <Z font={12}fontWeight="bold"fontDesign="monospaced"kerning={1.44}foregroundStyle={r.accent}>
        {e}
      </Z>
      <Z font={18}fontWeight="heavy"kerning={.54}foregroundStyle={r.fg}padding={{top:7}}>
        {n}
      </Z>
      <Z font={11}fontWeight="medium"fontDesign="monospaced"kerning={1.98}foregroundStyle={r.muted}padding={{top:3,bottom:8}}>
        {t}
      </Z>
      {o}
    </Ae>}function Di({index:e,title:n,desc:t,palette:r}){return<Je alignment="top"spacing={0}padding={{vertical:9}}frame={{maxWidth:"infinity"}}>
      <Z font={11}fontWeight="medium"fontDesign="monospaced"foregroundStyle={r.subtle}frame={{width:42,alignment:"topLeading"}}padding={{top:3}}>
        {e}
      </Z>
      <Ae alignment="leading"spacing={2}frame={{maxWidth:"infinity",alignment:"leading"}}>
        <Z font={15}fontWeight="heavy"foregroundStyle={r.fg}>
          {n}
        </Z>
        <Z font={13.5}foregroundStyle={r.muted}lineSpacing={3}>
          {t}
        </Z>
      </Ae>
    </Je>}function Ea({index:e,title:n,descText:t,descNode:r,statusText:o,statusError:i=!1,actionLabel:a,done:d,isNext:g,busy:s=!1,palette:u,onAction:l,extra:f}){let p=g?u.accent:u.fg,h=g?u.accent:u.border;return<Ae alignment="leading"spacing={0}padding={{vertical:9}}frame={{maxWidth:"infinity"}}>
      <Je alignment="top"spacing={8}frame={{maxWidth:"infinity"}}>
        <Z font={11}fontWeight="medium"fontDesign="monospaced"foregroundStyle={d?u.fg:u.subtle}frame={{width:34,alignment:"topLeading"}}padding={{top:3}}>
          {e}
        </Z>
        <Ae alignment="leading"spacing={2}frame={{maxWidth:"infinity",alignment:"leading"}}>
          <Z font={15}fontWeight="heavy"foregroundStyle={u.fg}>
            {n}
          </Z>
          {r||(t?<Z font={13.5}foregroundStyle={u.muted}lineSpacing={3}>
              {t}
            </Z>:null)}
          {o?<Z font={11}fontWeight="medium"fontDesign="monospaced"kerning={.66}foregroundStyle={i?u.danger:u.subtle}padding={{top:2}}>
              {o}
            </Z>:null}
        </Ae>
        <Dn action={()=>{s||l()}}buttonStyle="plain"disabled={s}opacity={s?.45:1}>
          <Je padding={{horizontal:13}}frame={{height:28}}clipShape={{type:"capsule",style:"continuous"}}overlay={<Pa cornerRadius={14}style="continuous"fill="clear"stroke={{shapeStyle:h,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
            <Z font={12}fontWeight="bold"fontDesign="monospaced"kerning={.48}foregroundStyle={p}lineLimit={1}>
              {a}
            </Z>
          </Je>
        </Dn>
      </Je>
      {f?<Ae alignment="leading"padding={{leading:42}}frame={{maxWidth:"infinity"}}>
          {f}
        </Ae>:null}
    </Ae>}function Um({dataActions:e,locale:n,palette:t,onBack:r}){let[o,i]=et(()=>{try{return!!Storage.get(z.skillsLinkCopied)}catch{return!1}}),[a,d]=et(!1),[g,s]=et(!1),[u,l]=et(!1),[f,p]=et(!1),[h,m]=et(!1),[y,b]=et(!1),[x,A]=et(!1),[v,P]=et(null),[D,T]=et(!1),[S,w]=et(0),[k,E]=et(()=>c(n,"skillsPresetCycleText")),I=Ii(null),B=Ii(null);Xs(()=>()=>{I.current&&clearTimeout(I.current),B.current&&clearTimeout(B.current)},[]);let Y=o,j=a||!!e.lastVaultExportedAt,R=g,L=u,$=[Y,j,R,L].indexOf(!1),U=a?c(n,"skillsStep2Status",{when:c(n,"skillsJustNow")}):e.lastVaultExportedAt?c(n,"skillsStep2Status",{when:Kd(e.lastVaultExportedAt)}):null,K=Da(t),re=[{label:c(n,"skillsPresetCycle"),text:c(n,"skillsPresetCycleText")},{label:c(n,"skillsPresetLib"),text:c(n,"skillsPresetLibText")},{label:c(n,"skillsPresetBench"),text:c(n,"skillsPresetBenchText")}];async function H(){await Pasteboard.setString(Jd);try{Storage.set(z.skillsLinkCopied,!0)}catch{}i(!0),b(!0),I.current&&clearTimeout(I.current),I.current=setTimeout(()=>b(!1),1500)}async function G(){if(!f){p(!0);try{(await e.onExportVault()).tone!=="danger"&&d(!0)}finally{p(!1)}}}async function O(){let W=Zd(k,n);await Pasteboard.setString(W),s(!0),A(!0),B.current&&clearTimeout(B.current),B.current=setTimeout(()=>A(!1),1500)}async function J(){if(!h){m(!0);try{let W=await e.onImportVaultInbox();P(W.message),T(W.tone==="danger"),W.tone==="success"&&l(!0)}catch(W){P(W instanceof Error?W.message:String(W)),T(!0)}finally{m(!1)}}}return<Ae spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={t.bg}>
      {}
      <Je spacing={4}padding={{leading:6,trailing:18}}frame={{maxWidth:"infinity",height:50}}background={t.bg}>
        <Dn action={r}buttonStyle="plain">
          <An systemName="chevron.left"font={18}fontWeight="semibold"foregroundStyle={t.fg}frame={{width:34,height:34}}/>
        </Dn>
        <Z font={11}fontWeight="bold"fontDesign="monospaced"kerning={2.2}foregroundStyle={t.fg}>
          YOURS / APPENDIX
        </Z>
        <Lt/>
        <Z font={11}fontWeight="medium"fontDesign="monospaced"kerning={1.76}foregroundStyle={t.muted}>
          SKILLS
        </Z>
      </Je>
      <Et fill={t.border}frame={{maxWidth:"infinity",height:1}}/>

      <Pt palette={t}>
        <Ae alignment="leading"spacing={0}padding={{leading:_.pageInset,trailing:_.pageInset,top:26,bottom:36}}>
          <Z font={34}fontWeight="heavy"kerning={-.68}foregroundStyle={t.fg}>
            {c(n,"skillsTitle")}
          </Z>
          <Et fill={t.accent}frame={{width:26,height:2}}padding={{top:14,bottom:12}}/>
          <Z font={16}foregroundStyle={t.fg}lineSpacing={4}>
            {c(n,"skillsLead")}
          </Z>
          <Z font={11}fontWeight="medium"fontDesign="monospaced"kerning={1.54}foregroundStyle={t.subtle}padding={{top:10,bottom:22}}>
            SKILL  yours-agent
          </Z>

          <_d number="01"heading="WHAT IT DOES"subheading={c(n,"skillsSec1Sub")}palette={t}>
            <Di index="1.1"title={c(n,"skillsCap1Title")}desc={c(n,"skillsCap1Desc")}palette={t}/>
            <Et fill={K}frame={{maxWidth:"infinity",height:1}}/>
            <Di index="1.2"title={c(n,"skillsCap2Title")}desc={c(n,"skillsCap2Desc")}palette={t}/>
            <Et fill={K}frame={{maxWidth:"infinity",height:1}}/>
            <Di index="1.3"title={c(n,"skillsCap3Title")}desc={c(n,"skillsCap3Desc")}palette={t}/>
            <Et fill={K}frame={{maxWidth:"infinity",height:1}}/>
            <Di index="1.4"title={c(n,"skillsCap4Title")}desc={c(n,"skillsCap4Desc")}palette={t}/>
            <Et fill={K}frame={{maxWidth:"infinity",height:1}}/>
            <Di index="1.5"title={c(n,"skillsCap5Title")}desc={c(n,"skillsCap5Desc")}palette={t}/>
            <Z font={12.5}foregroundStyle={t.muted}lineSpacing={3}padding={{top:8,bottom:22}}>
              {c(n,"skillsFineNote")}
            </Z>
          </_d>

          <_d number="02"heading="HOW TO USE"subheading={c(n,"skillsSec2Sub")}palette={t}>
            <Ea index="2.1"title={c(n,"skillsStep1Title")}descNode={<Z font={13.5}foregroundStyle={t.muted}styledText={{content:[c(n,"skillsStep1DescPrefix"),{content:"skills/yours-agent",fontDesign:"monospaced",fontWeight:"semibold",foregroundColor:t.fg},c(n,"skillsStep1DescSuffix")]}}/>}statusText={Y?c(n,"skillsStep1Status"):null}actionLabel={y?c(n,"serverCopied"):c(n,"skillsStep1Action")}done={Y}isNext={$===0}palette={t}onAction={()=>{H()}}/>
            <Et fill={K}frame={{maxWidth:"infinity",height:1}}/>
            <Ea index="2.2"title={c(n,"skillsStep2Title")}descText={c(n,"skillsStep2Desc")}statusText={U}actionLabel={c(n,"skillsStep2Action")}done={j}isNext={$===1}busy={f}palette={t}onAction={()=>{G()}}/>
            <Et fill={K}frame={{maxWidth:"infinity",height:1}}/>
            <Ea index="2.3"title={c(n,"skillsStep3Title")}descText={c(n,"skillsStep3Desc")}statusText={R?c(n,"skillsStep3Status"):null}actionLabel={x?c(n,"serverCopied"):c(n,"skillsStep3Action")}done={R}isNext={$===2}palette={t}onAction={()=>{O()}}extra={<Ae alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
                  <Je alignment="top"spacing={10}padding={{top:9}}frame={{maxWidth:"infinity"}}>
                    <Et fill={t.fg}frame={{width:2,minHeight:54,maxHeight:"infinity"}}/>
                    <Ae alignment="leading"spacing={4}frame={{maxWidth:"infinity"}}>
                      <Z font={14}foregroundStyle={t.fg}styledText={{content:[c(n,"skillsPromptPrefix"),{content:"$yours-agent",fontDesign:"monospaced",fontWeight:"semibold",foregroundColor:t.fg},c(n,"skillsPromptMiddle")]}}/>
                      <Wm title={c(n,"skillsStep3Title")}value={k}onChanged={W=>{E(W),w(null)}}axis="vertical"lineLimit={{min:1,max:4}}font={14}foregroundStyle={t.fg}tint={t.fg}/>
                      <Et fill={t.subtle}frame={{maxWidth:"infinity",height:1}}/>
                    </Ae>
                  </Je>

                  <Hm spacing={12}padding={{top:8}}>
                    {re.map((W,Pe)=>{let Fe=S===Pe;return<Dn key={W.label}action={()=>{w(Pe),E(W.text)}}buttonStyle="plain">
                          <Ae spacing={3}>
                            <Z font={12}fontWeight="medium"fontDesign="monospaced"kerning={.48}foregroundStyle={Fe?t.fg:t.subtle}>
                              {W.label}
                            </Z>
                            <Et fill={Fe?t.fg:"clear"}frame={{height:1,maxWidth:"infinity"}}/>
                          </Ae>
                        </Dn>})}
                  </Hm>
                </Ae>}/>
            <Et fill={K}frame={{maxWidth:"infinity",height:1}}/>
            <Ea index="2.4"title={c(n,"skillsStep4Title")}descText={c(n,"skillsStep4Desc")}statusText={v}statusError={D}actionLabel={c(n,"skillsStep4Action")}done={L}isNext={$===3}busy={h}palette={t}onAction={()=>{J()}}/>
          </_d>

          <Ae frame={{height:24}}/>
          <Et fill={t.border}frame={{maxWidth:"infinity",height:1}}/>
          <Z font={11}fontWeight="medium"fontDesign="monospaced"kerning={1.76}foregroundStyle={t.subtle}lineSpacing={6}padding={{top:14,bottom:6}}>
            {`AI PLANS AND ANALYZES.
YOURS RECORDS REALITY.`}
          </Z>
        </Ae>
      </Pt>
    </Ae>}function Ym({mode:e,locale:n,palette:t,onChanged:r}){let o=[{value:"light",label:c(n,"themeLight")},{value:"dark",label:c(n,"themeDark")},{value:"system",label:c(n,"settingsAppearanceSystem")}];return<Je spacing={0}padding={3}frame={{width:162,height:34}}background={t.bg}clipShape={{type:"capsule",style:"continuous"}}overlay={<Pa cornerRadius={17}style="continuous"fill="clear"stroke={{shapeStyle:t.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
      {o.map(i=>{let a=i.value===e;return<Dn key={i.value}action={()=>{HapticFeedback.selection(),r(i.value)}}buttonStyle="plain"frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
            <Je frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={a?t.elevated:"clear"}clipShape={{type:"capsule",style:"continuous"}}overlay={a?<Pa cornerRadius={14}style="continuous"fill="clear"stroke={{shapeStyle:t.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>:void 0}>
              <Lt/>
              <Z font={12.5}fontWeight={a?"heavy":"semibold"}foregroundStyle={a?t.fg:t.muted}lineLimit={1}>
                {i.label}
              </Z>
              <Lt/>
            </Je>
          </Dn>})}
    </Je>}function $d({onExit:e,summary:n,volumeRange:t,onChangeVolumeRange:r,themeMode:o,onChangeThemeMode:i,localeSetting:a,locale:d,onChangeLocale:g,reduceMotion:s,dataActions:u,palette:l,onOpenSheet:f}){let[p,h]=et("main"),m=d??Ji(a);if(p==="data")return<Qm dataActions={u}locale={m}palette={l}reduceMotion={s}onOpenSheet={f}onBack={()=>h("main")}/>;if(p==="skills")return<Um dataActions={u}locale={m}palette={l}onBack={()=>h("main")}/>;if(p==="language"){let A=[{value:"system",label:c(m,"languageSystem")},{value:"zh",label:"简体中文"},{value:"en",label:"English"},{value:"ja",label:"日本語"}];return<Ae spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={l.bg}>
        <Ys title={c(m,"language")}palette={l}onBack={()=>h("settings")}/>
        <Pt palette={l}>
          <Ae alignment="leading"spacing={0}padding={{leading:_.pageInset,trailing:_.pageInset,top:8,bottom:28}}>
            <Mr padding={0}palette={l}>
              {A.map((v,P)=>{let D=a===v.value;return<Ae key={v.value}spacing={0}frame={{maxWidth:"infinity"}}>
                    <Dn action={()=>{HapticFeedback.selection(),g(v.value)}}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
                      <Je spacing={12}padding={{horizontal:16,vertical:14}}frame={{maxWidth:"infinity",minHeight:54}}background="rgba(0, 0, 0, 0.001)">
                        <Z font={15}foregroundStyle={l.fg}>
                          {v.label}
                        </Z>
                        <Lt/>
                        <An systemName={D?"largecircle.fill.circle":"circle"}font={19}foregroundStyle={D?l.accent:l.subtle}/>
                      </Je>
                    </Dn>
                    {P<A.length-1?<Je padding={{horizontal:16}}frame={{maxWidth:"infinity"}}>
                        <Et fill={l.border}frame={{maxWidth:"infinity",height:1}}/>
                      </Je>:null}
                  </Ae>})}
            </Mr>
          </Ae>
        </Pt>
      </Ae>}if(p==="settings"){let A=a==="system"?c(m,"languageSystem"):a==="zh"?"简体中文":a==="en"?"English":"日本語",v=Da(l);return<Ae spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={l.bg}>
        <Ys title={c(m,"settingsTitle")}palette={l}onBack={()=>h("main")}/>
        <Pt palette={l}>
          <Ae alignment="leading"spacing={0}padding={{leading:_.pageInset,trailing:_.pageInset,top:8,bottom:28}}>
            <Mr padding={0}palette={l}>
              <Ro icon="moon"title={c(m,"appearanceTitle")}showChevron={!1}trailing={<Ym mode={o}locale={m}palette={l}onChanged={i}/>}palette={l}/>
              <Et fill={v}frame={{maxWidth:"infinity",height:1}}/>
              <Ro icon="globe"title={c(m,"language")}trailingValue={A}palette={l}onTap={()=>h("language")}/>
            </Mr>
          </Ae>
        </Pt>
      </Ae>}let y=Gd(n.firstWorkoutDayKey,n.totalWorkoutDays,m),b=qd(u.lastBackupAt,new Date,m),x=Da(l);return<Pt palette={l}>
      <Ae alignment="leading"spacing={0}padding={{leading:_.pageInset,trailing:_.pageInset,top:12,bottom:28}}>
        {}
        <Je padding={{bottom:14}}>
          <Z font={28}fontWeight="bold"foregroundStyle={l.fg}>
            {c(m,"profileTitle")}
          </Z>
          <Lt/>
        </Je>

        {}
        <Mr padding={18}palette={l}>
          <Je alignment="bottom"spacing={12}frame={{maxWidth:"infinity"}}>
            <Z font={14}fontWeight="bold"foregroundStyle={l.muted}padding={{bottom:4}}>
              {c(m,"profileCompanionPrefix")}
            </Z>
            <Lt/>
            <Je alignment="bottom"spacing={4}>
              <Ta value={n.totalWorkoutDays}fontSize={34}lineHeight={34}color={l.fg}reduceMotion={s}/>
              <Z font={13}fontWeight="heavy"foregroundStyle={l.muted}padding={{bottom:3}}>
                {c(m,"profileDaysUnit")}
              </Z>
            </Je>
          </Je>
          {y?<Z font={12}fontWeight="bold"foregroundStyle={l.subtle}padding={{top:6}}>
              {y}
            </Z>:null}
        </Mr>

        <Ae frame={{height:14}}/>

        {}
        <Ae alignment="center"spacing={0}padding={{leading:16,trailing:16,top:16,bottom:18}}frame={{maxWidth:"infinity"}}background={Ce(l)}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Ba radius={24}color={l.border}/>}>
          <Z font={12}fontWeight="heavy"kerning={.48}foregroundStyle={l.muted}>
            {c(m,"profileVolumeTitle")}
          </Z>
          <Ae frame={{height:12}}/>
          <Je alignment="bottom"spacing={6}>
            <Ta value={n.volumeByRange[t]}fontSize={58}lineHeight={58}letterSpacing={-.58}color={l.fg}reduceMotion={s}/>
            <Z font={20}fontWeight="heavy"fontWidth="condensed"foregroundStyle={l.muted}padding={{bottom:6}}>
              {c(m,"workoutUnitKg")}
            </Z>
          </Je>
          <Ae frame={{height:18}}/>
          <Ae frame={{width:238}}>
            <Ur options={[{value:"day",label:c(m,"profileRangeDay")},{value:"week",label:c(m,"profileRangeWeek")},{value:"month",label:c(m,"profileRangeMonth")},{value:"year",label:c(m,"profileRangeYear")}]}selected={t}onSelect={r}/>
          </Ae>
        </Ae>

        <Ae frame={{height:14}}/>

        {}
        <Mr padding={0}palette={l}>
          <Ro icon="externaldrive"title={c(m,"dataManagement")}trailingValue={b}palette={l}onTap={()=>h("data")}/>
          <Et fill={x}frame={{maxWidth:"infinity",height:1}}/>
          <Ro icon="folder.badge.plus"title={c(m,"profileSkillsTitle")}palette={l}onTap={()=>h("skills")}/>
          <Et fill={x}frame={{maxWidth:"infinity",height:1}}/>
          <Ro icon="info.circle"title={c(m,"aboutYours")}trailingValue={wa}trailingNumeric={!0}palette={l}onTap={()=>f("about")}/>
        </Mr>

        <Ae frame={{height:14}}/>

        {}
        <Mr padding={0}palette={l}>
          <Ro icon="gearshape"title={c(m,"settingsTitle")}palette={l}onTap={()=>h("settings")}/>
        </Mr>

        <Dn action={e}buttonStyle="plain"padding={{top:20}}>
          <Z font={16}fontWeight="semibold"foregroundStyle={l.fg}frame={{maxWidth:"infinity",minHeight:48}}background={<Wt palette={l}radius={24}/>}>
            {te(m,"退出有思","Exit Yours","Yoursを終了")}
          </Z>
        </Dn>
      </Ae>
    </Pt>}import{Button as Vr,DragGesture as Xm,FlowLayout as Jm,HStack as Ln,Image as Kr,Rectangle as Ia,RoundedRectangle as Tc,SecureField as Gm,Spacer as Bn,Text as Ye,TextField as Ac,VStack as Ue,ZStack as Ec,useEffect as Cc,useRef as Pc,useState as Ht}from"scripting";function Vm(e){return e.brightness==="light"?"rgba(63, 143, 91, 0.16)":"rgba(95, 170, 115, 0.18)"}function Km(e){return e.brightness==="light"?"rgba(230, 230, 233, 0.70)":"rgba(56, 55, 71, 0.70)"}function Lr({radius:e,color:n,lineWidth:t=1}){return<Tc cornerRadius={e}style="continuous"fill="clear"stroke={{shapeStyle:n,strokeStyle:{lineWidth:t}}}allowsHitTesting={!1}/>}function Dc({label:e,onPressed:n,primary:t=!1,enabled:r=!0,palette:o}){let i=t?"#FFFFFF":o.fg,a=t?o.accent:o.surface;return<Vr action={()=>{r&&n()}}buttonStyle="plain"disabled={!r}frame={{maxWidth:"infinity"}}opacity={r?1:.4}>
      <Ln padding={{horizontal:16}}frame={{maxWidth:"infinity",height:50}}background={a}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={t?void 0:<Lr radius={16}color={o.border}/>}>
        <Bn/>
        <Ye font={15}fontWeight="heavy"foregroundStyle={i}lineLimit={1}>
          {e}
        </Ye>
        <Bn/>
      </Ln>
    </Vr>}function Gs({locked:e=!1,isLandscapeTablet:n=!1,palette:t,onDismiss:r,children:o}){return<Ec alignment="bottom"frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
      <Ia fill="rgba(0, 0, 0, 0.34)"frame={{maxWidth:"infinity",maxHeight:"infinity"}}onTapGesture={()=>{e||r()}}/>
      <Ue alignment="center"spacing={0}padding={{leading:8,trailing:8,bottom:8}}frame={{maxWidth:n?520:"infinity"}}>
        <Ue alignment="leading"spacing={0}padding={{leading:20,trailing:20,top:10,bottom:22}}frame={{maxWidth:"infinity"}}background={t.elevated}clipShape={{type:"rect",cornerRadius:28,style:"continuous"}}overlay={<Lr radius={28}color={t.border}/>}shadow={{color:"rgba(0, 0, 0, 0.22)",radius:24,y:12}}>
          <Ln frame={{maxWidth:"infinity"}}padding={{bottom:14}}background="rgba(0, 0, 0, 0.001)"gesture={Xm({minDistance:8}).onEnded(i=>{!e&&i.translation.height>44&&r()})}>
            <Bn/>
            <Tc cornerRadius={3}fill={t.border}frame={{width:38,height:5}}/>
            <Bn/>
          </Ln>
          {o}
        </Ue>
      </Ue>
    </Ec>}function Js({icon:e,title:n,value:t,failed:r,palette:o,onTap:i}){let a=r?o.danger:o.muted;return<Vr action={i}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
      <Ln spacing={12}padding={{horizontal:16,vertical:8}}frame={{maxWidth:"infinity",minHeight:56}}background="rgba(0, 0, 0, 0.001)">
        <Kr systemName={e}font={17}foregroundStyle={o.muted}frame={{width:20}}/>
        <Ye font={15}fontWeight="bold"foregroundStyle={o.fg}lineLimit={1}>
          {n}
        </Ye>
        <Bn/>
        {t?<Ye font={13}foregroundStyle={a}lineLimit={1}>
            {t}
          </Ye>:null}
        <Kr systemName="arrow.up.right.square"font={15}foregroundStyle={o.subtle}/>
      </Ln>
    </Vr>}function Bc({locale:e,palette:n,isLandscapeTablet:t=!1,onDismiss:r}){let[o,i]=Ht(null),a=Pc(null);Cc(()=>()=>{a.current&&clearTimeout(a.current)},[]);async function d(s,u){let l=!1;try{l=await Safari.openURL(u)}catch{l=!1}l||(a.current&&clearTimeout(a.current),i(s),a.current=setTimeout(()=>i(null),2e3))}let g=Km(n);return<Gs isLandscapeTablet={t}palette={n}onDismiss={r}>
      <Ue alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
        <Ln spacing={14}padding={{top:4,bottom:18}}frame={{maxWidth:"infinity"}}>
          <Qr size={58}palette={n}/>
          <Ue alignment="leading"spacing={3}>
            <Ye font={22}fontWeight="heavy"foregroundStyle={n.fg}>
              {c(e,"aboutBrandTitle")}
            </Ye>
            <Ye font={13}foregroundStyle={n.muted}>
              {c(e,"aboutVersionLine",{version:wa})}
            </Ye>
          </Ue>
          <Bn/>
        </Ln>

        <Ue alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}background={n.panel}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Lr radius={24}color={n.border}/>}>
          <Js icon="globe"title={c(e,"aboutWebsiteTitle")}value={o==="web"?c(e,"aboutLinkOpenFailed"):Qs(Fs)}failed={o==="web"}palette={n}onTap={()=>{d("web",Fs)}}/>
          <Ia fill={g}frame={{maxWidth:"infinity",height:1}}/>
          <Js icon="checkmark.shield"title={c(e,"privacyPolicy")}value={o==="privacy"?c(e,"aboutLinkOpenFailed"):null}failed={o==="privacy"}palette={n}onTap={()=>{d("privacy",jd)}}/>
          <Ia fill={g}frame={{maxWidth:"infinity",height:1}}/>
          <Js icon="chevron.left.forwardslash.chevron.right"title={c(e,"aboutGithubTitle")}value={o==="github"?c(e,"aboutLinkOpenFailed"):Qs(zs)}failed={o==="github"}palette={n}onTap={()=>{d("github",zs)}}/>
        </Ue>
      </Ue>
    </Gs>}function Sc({icon:e,title:n,subtitle:t,enabled:r,palette:o,onTap:i}){return<Vr action={()=>{r&&i()}}buttonStyle="plain"disabled={!r}frame={{maxWidth:"infinity"}}opacity={r?1:.45}>
      <Ln spacing={12}padding={{horizontal:16,vertical:10}}frame={{maxWidth:"infinity",minHeight:66}}background={Ce(o)}clipShape={{type:"rect",cornerRadius:18,style:"continuous"}}overlay={<Lr radius={18}color={o.border}/>}>
        <Kr systemName={e}font={20}foregroundStyle={o.accent}frame={{width:24}}/>
        <Ue alignment="leading"spacing={2}>
          <Ye font={15}fontWeight="heavy"foregroundStyle={o.fg}lineLimit={1}>
            {n}
          </Ye>
          <Ye font={12}foregroundStyle={o.muted}lineLimit={2}>
            {t}
          </Ye>
        </Ue>
        <Bn/>
        <Kr systemName="chevron.right"font={14}fontWeight="semibold"foregroundStyle={o.subtle}/>
      </Ln>
    </Vr>}function Ic({iCloudStatus:e,latestICloudExportedAt:n,locale:t,palette:r,isLandscapeTablet:o=!1,onPickFile:i,onPickICloud:a,onRestoreFile:d,onDismiss:g}){let[s,u]=Ht("source"),[l,f]=Ht(null),[p,h]=Ht(!1),[m,y]=Ht(!1),[b,x]=Ht(null),[A,v]=Ht("");async function P(k){if(!(p||m)){h(!0),x(null);try{let E=k?await a():await i();if(!E){h(!1);return}f(E),u("confirm")}catch(E){x(E instanceof Error?E.message:String(E))}finally{h(!1)}}}async function D(){if(!(!l||m)){y(!0),x(null);try{let k=await d(l);v(k.safetyBackupName),u("done")}catch(k){x(k instanceof Error?k.message:String(k))}finally{y(!1)}}}let T=e.available,S=T?n?c(t,"restoreSourceICloudRecent",{time:Gr(n)}):c(t,"restoreSourceICloudPick"):e.state==="signedOut"?c(t,"dataICloudSignedOut"):c(t,"dataICloudUnavailable"),w=[];return l?.name&&w.push(l.name),l?.modifiedAtMs&&w.push(Gr(l.modifiedAtMs)),l?.fromICloud&&w.push(c(t,"restoreSourceICloud")),<Gs locked={m}isLandscapeTablet={o}palette={r}onDismiss={g}>
      {s==="source"?<Ue alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
          <Ye font={24}fontWeight="heavy"foregroundStyle={r.fg}>
            {c(t,"restoreSourceTitle")}
          </Ye>
          <Ue frame={{height:14}}/>
          <Sc icon="doc"title={c(t,"restoreSourceFile")}subtitle={c(t,"restoreSourceFileSub")}enabled={!p}palette={r}onTap={()=>{P(!1)}}/>
          <Ue frame={{height:10}}/>
          <Sc icon="icloud"title={c(t,"restoreSourceICloud")}subtitle={S}enabled={!p&&T}palette={r}onTap={()=>{P(!0)}}/>
          {b?<Ye font={13}fontWeight="bold"foregroundStyle={r.danger}padding={{top:10}}>
              {b}
            </Ye>:null}
        </Ue>:s==="confirm"?<Ue alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
          <Ye font={24}fontWeight="heavy"foregroundStyle={r.fg}>
            {c(t,"restoreConfirmTitle")}
          </Ye>
          <Ue frame={{height:14}}/>
          <Ln spacing={12}padding={{horizontal:16,vertical:14}}frame={{maxWidth:"infinity"}}background={Ce(r)}clipShape={{type:"rect",cornerRadius:18,style:"continuous"}}overlay={<Lr radius={18}color={r.border}/>}>
            <Kr systemName="archivebox"font={20}foregroundStyle={r.accent}/>
            <Ue alignment="leading"spacing={2}>
              <Ye font={15}fontWeight="heavy"foregroundStyle={r.fg}>
                {c(t,"restoreDefaultLabel")}
              </Ye>
              {w.length>0?<Ye font={13}foregroundStyle={r.muted}lineLimit={2}>
                  {w.join(" · ")}
                </Ye>:null}
            </Ue>
            <Bn/>
          </Ln>
          <Ye font={14}foregroundStyle={r.muted}lineSpacing={4}padding={{top:12}}>
            {c(t,"restoreConfirmWarn")}
          </Ye>
          {b?<Ye font={13}fontWeight="bold"foregroundStyle={r.danger}padding={{top:10}}>
              {b}
            </Ye>:null}
          <Ue frame={{height:18}}/>
          <Ao title={m?c(t,"restoreInProgress"):c(t,"restoreHoldAction")}holdHint={c(t,"restoreHoldAction")}durationMs={1300}danger={!0}expand={!0}locale={t}palette={r}onConfirm={()=>{D()}}/>
        </Ue>:<Ue alignment="center"spacing={0}frame={{maxWidth:"infinity"}}>
          <Ue frame={{height:8}}/>
          <Ec frame={{width:58,height:58}}background={Vm(r)}clipShape="circle">
            <Kr systemName="checkmark"font={26}fontWeight="bold"foregroundStyle={r.success}/>
          </Ec>
          <Ue frame={{height:12}}/>
          <Ye font={20}fontWeight="heavy"foregroundStyle={r.fg}>
            {c(t,"restoreDoneTitle")}
          </Ye>
          {A?<Ye font={13}foregroundStyle={r.muted}multilineTextAlignment="center"padding={{top:6}}>
              {c(t,"restoreDoneSafety",{name:A})}
            </Ye>:null}
          <Ue frame={{height:22}}/>
          <Dc label={c(t,"restoreDoneOk")}primary={!0}palette={r}onPressed={g}/>
        </Ue>}
    </Gs>}function Nc({initialUrl:e,initialToken:n,locale:t,palette:r,isLandscapeTablet:o=!1,onTestConnection:i,onCopyDiagnostics:a,onSave:d,onDismiss:g}){let[s,u]=Ht(e),[l,f]=Ht(n),[p,h]=Ht(!0),[m,y]=Ht(!1),[b,x]=Ht(!1),[A,v]=Ht(!1),[P,D]=Ht(!1),[T,S]=Ht(!1),[w,k]=Ht(null),[E,I]=Ht(!1),B=Pc(null);Cc(()=>()=>{B.current&&clearTimeout(B.current)},[]);let Y=e.trim().length>0,j=s.trim().length>0;function R(){D(!1),S(!1),k(null)}async function L(){if(!(!j||A)){v(!0),R();try{let H=await i({baseUrl:s.trim(),apiToken:l.trim()});D(H.available),S(!H.available),k(H.available?H:null)}catch{D(!1),S(!0),k(null)}finally{v(!1)}}}async function $(){await a({baseUrl:s.trim(),apiToken:l.trim()}),B.current&&clearTimeout(B.current),I(!0),B.current=setTimeout(()=>I(!1),1500)}async function U(){await d({baseUrl:s.trim(),apiToken:l.trim()},w),g()}async function K(){await d({baseUrl:"",apiToken:""},null),g()}let re=A?r.subtle:P?r.success:r.danger;return<Gs isLandscapeTablet={o}palette={r}onDismiss={g}>
      <Ue alignment="leading"spacing={0}frame={{maxWidth:"infinity"}}>
        <Ye font={24}fontWeight="heavy"foregroundStyle={r.fg}>
          {c(t,"serverSync")}
        </Ye>

        <Ue frame={{height:16}}/>
        <Ye font={12}fontWeight="heavy"foregroundStyle={r.muted}>
          {c(t,"serverFieldUrl")}
        </Ye>
        <Ue frame={{height:8}}/>
        <Ln padding={{horizontal:14,vertical:12}}frame={{maxWidth:"infinity"}}background={Ce(r)}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Lr radius={16}color={m?r.accent:r.border}lineWidth={m?1.5:1}/>}>
          <Ac title={c(t,"serverFieldUrl")}prompt="https://backup.example.com"value={s}onChanged={H=>{u(H),R()}}autofocus={!Y}onFocus={()=>y(!0)}onBlur={()=>y(!1)}font={15}foregroundStyle={r.fg}tint={r.accent}/>
        </Ln>

        <Ue frame={{height:18}}/>
        <Ln spacing={5}>
          <Ye font={12}fontWeight="heavy"foregroundStyle={r.muted}>
            {c(t,"serverFieldApiKey")}
          </Ye>
          <Ye font={12}fontWeight="bold"foregroundStyle={r.subtle}>
            {c(t,"serverFieldOptional")}
          </Ye>
          <Bn/>
        </Ln>
        <Ue frame={{height:8}}/>
        <Ln spacing={8}padding={{leading:14,trailing:10,vertical:10}}frame={{maxWidth:"infinity"}}background={Ce(r)}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Lr radius={16}color={b?r.accent:r.border}lineWidth={b?1.5:1}/>}>
          {p?<Gm title={c(t,"serverFieldApiKey")}prompt={c(t,"serverFieldApiKeyHint")}value={l}onChanged={H=>{f(H),R()}}onFocus={()=>x(!0)}onBlur={()=>x(!1)}/>:<Ac title={c(t,"serverFieldApiKey")}prompt={c(t,"serverFieldApiKeyHint")}value={l}onChanged={H=>{f(H),R()}}onFocus={()=>x(!0)}onBlur={()=>x(!1)}font={15}foregroundStyle={r.fg}tint={r.accent}/>}
          <Bn/>
          <Vr action={()=>h(H=>!H)}buttonStyle="plain"accessibilityLabel={p?c(t,"serverShowKeyTooltip"):c(t,"serverHideKeyTooltip")}>
            <Kr systemName={p?"eye":"eye.slash"}font={16}foregroundStyle={p?r.subtle:r.accent}frame={{width:28,height:28}}/>
          </Vr>
        </Ln>

        <Ue frame={{height:16}}/>
        <Ln spacing={12}frame={{maxWidth:"infinity"}}>
          <Vr action={()=>{L()}}buttonStyle="plain"disabled={!j||A}opacity={j&&!A?1:.45}>
            <Ln padding={{horizontal:16}}frame={{height:42}}background={Ce(r)}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}overlay={<Lr radius={14}color={r.border}/>}>
              <Ye font={14}fontWeight="heavy"foregroundStyle={r.fg}lineLimit={1}>
                {c(t,"serverTestBtn")}
              </Ye>
            </Ln>
          </Vr>

          {A||P||T?<Jm spacing={7}horizontalSpacing={7}verticalSpacing={4}>
              <Ia fill={re}frame={{width:8,height:8}}clipShape="circle"/>
              {A?null:<Ye font={13}fontWeight="bold"foregroundStyle={r.muted}lineLimit={1}>
                  {P?c(t,"serverTestAvailable",{count:w?.eventCount??0}):c(t,"serverTestFailed")}
                </Ye>}
              {P||T?<Vr action={()=>{$()}}buttonStyle="plain">
                  <Ye font={13}fontWeight="heavy"foregroundStyle={r.accent}lineLimit={1}>
                    {E?c(t,"serverCopied"):c(t,"serverCopyDiagnostics")}
                  </Ye>
                </Vr>:null}
            </Jm>:null}
          <Bn/>
        </Ln>

        <Ue frame={{height:22}}/>
        <Dc label={c(t,"commonSave")}primary={!0}palette={r}onPressed={()=>{U()}}/>

        {Y?<Ln padding={{top:10}}frame={{maxWidth:"infinity"}}>
            <Bn/>
            <Vr action={()=>{K()}}buttonStyle="plain">
              <Ye font={15}fontWeight="heavy"foregroundStyle={r.danger}>
                {c(t,"serverClearBtn")}
              </Ye>
            </Vr>
            <Bn/>
          </Ln>:null}
      </Ue>
    </Gs>}import{Button as In,DragGesture as Tp,GeometryReader as Ep,HStack as Tn,Image as Ho,RoundedRectangle as Qn,Spacer as Ut,Text as Ne,TextField as Pr,VStack as Ct,ZStack as Ar,useEffect as su,useRef as Cp,useState as Un}from"scripting";function Rc(e,n,t){if(!e.active||e.targetFlat!==n||e.highlightUntilMs==null)return null;let r=e.highlightUntilMs-1100;return t>=r&&t<r+1e3?r:null}function Fn(){return{active:!1,startedAtMs:0,plannedSeconds:0,deadlineMs:0,targetFlat:null,sourceLogId:null,overtimeTriggered:!1,highlightUntilMs:null}}function Mc(e,n,t,r){let o=Math.max(0,Math.min(3600,Math.round(n)));return o<=0||t==null?Fn():{active:!0,startedAtMs:e,plannedSeconds:o,deadlineMs:e+o*1e3,targetFlat:t,sourceLogId:r,overtimeTriggered:!1,highlightUntilMs:null}}function Lc(e,n,t){if(!e.active)return e;let r=Math.max(0,(t-e.startedAtMs)/1e3),o=e.plannedSeconds+n,i=Math.ceil(r)+5;if(n<0){if(e.plannedSeconds<=i)return e;o=Math.max(i,o)}else o=Math.min(3600,Math.max(5,o));let a=e.startedAtMs+o*1e3,d=t>=a;return{...e,plannedSeconds:o,deadlineMs:a,adjusted:e.adjusted||o!==e.plannedSeconds,highlightUntilMs:d?e.highlightUntilMs:null}}function Ni(e,n){if(!e.active||e.plannedSeconds<=0)return{nextState:e,snapshot:{active:!1,targetFlat:null,remainingSeconds:0,overtimeSeconds:0,isOvertime:!1,progress:0,elapsedSeconds:0,plannedSeconds:0,shouldFireOvertimeHaptic:!1,isHighlighted:!1}};let t=Math.max(0,n-e.startedAtMs),r=e.deadlineMs-n,o=r<=0,i=!1,a=e;o&&!e.overtimeTriggered&&(i=!0,a={...e,overtimeTriggered:!0,highlightUntilMs:n+1100});let d=o?-Math.floor(-r/1e3):Math.ceil(r/1e3),g=o?Math.floor(-r/1e3):0,s=Math.max(0,Math.min(1,r/(e.plannedSeconds*1e3))),u=a.highlightUntilMs!=null&&n<a.highlightUntilMs;return{nextState:a,snapshot:{active:!0,targetFlat:e.targetFlat,remainingSeconds:d,overtimeSeconds:g,isOvertime:o,progress:s,elapsedSeconds:Math.floor(t/1e3),plannedSeconds:e.plannedSeconds,shouldFireOvertimeHaptic:i,isHighlighted:u}}}function Na(e){let n=e<0,t=Math.abs(Math.floor(e)),r=Math.floor(t/60),o=t%60,i=`${r}:${String(o).padStart(2,"0")}`;return n?`+${i}`:i}import{Button as Zr,Canvas as Ri,Circle as Zm,DragGesture as _m,HStack as Cr,Image as Ks,Rectangle as Vs,RoundedRectangle as Hr,Spacer as _r,Text as Ot,TextField as $m,TimelineCanvas as Zs,VStack as Ap,ZStack as Sn,useEffect as _s,useRef as Sp,useState as Mi}from"scripting";function Hc(e,n,t){let r=t?.padX??6,o=t?.gapIn??2,i=t?.gapOut??5,a=[],d=[];if(n.length>0&&e>r*2){let h=n.reduce((m,y)=>m+Math.max(1,y),0);if(h>0){let m=Math.max(1,e-r*2-i*Math.max(0,n.length-1)),y=r;for(let b of n){let x=Math.max(1,b),A=m*x/h,v=Math.max(2,(A-o*Math.max(0,x-1))/x);for(let P=0;P<x;P++)a.push({x:y,y:5,width:v,height:16}),d.push(y+v/2),y+=v+o;y+=i-o}}}let g=d.length===0,s=g?0:d[0],u=g?0:d[d.length-1];return{width:e,segs:a,centers:d,isEmpty:g,minX:s,maxX:u,clampX:h=>g?0:Math.max(s,Math.min(u,h)),xFor:h=>{if(g)return 0;if(d.length===1)return d[0];let m=Math.max(0,Math.min(d.length-1,h)),y=Math.min(d.length-2,Math.floor(m));return d[y]+(d[y+1]-d[y])*(m-y)},posFor:h=>{if(d.length<=1||h<=d[0])return 0;for(let m=0;m<d.length-1;m++){let y=d[m],b=d[m+1];if(h<=b){let x=b-y;return x<=1e-4?m:m+(h-y)/x}}return d.length-1}}}function bp(e){let n=e.replace("#",""),t=parseInt(n.slice(0,2),16)||0,r=parseInt(n.slice(2,4),16)||0,o=parseInt(n.slice(4,6),16)||0;return[t,r,o]}function Bt(e,n){let[t,r,o]=bp(e);return`rgba(${t}, ${r}, ${o}, ${n})`}function vp(e,n){return e==="done"?n.success:e==="expected"?n.accent:n.subtle}function qr(e,n,t,r,o,i){let a=Math.min(i,r/2,o/2);e.beginPath(),e.moveTo(n+a,t),e.lineTo(n+r-a,t),e.quadraticCurveTo(n+r,t,n+r,t+a),e.lineTo(n+r,t+o-a),e.quadraticCurveTo(n+r,t+o,n+r-a,t+o),e.lineTo(n+a,t+o),e.quadraticCurveTo(n,t+o,n,t+o-a),e.lineTo(n,t+a),e.quadraticCurveTo(n,t,n+a,t),e.closePath()}function Qc({setNumber:e,status:n,statusColor:t,cardCenterY:r,parallaxDx:o,palette:i}){let a=i.brightness==="light",d=a?.5:.62,g=Math.max(88,r-220);return<Sn alignment="topLeading"frame={{maxWidth:"infinity",maxHeight:"infinity",alignment:"topLeading"}}allowsHitTesting={!1}clipped={!0}>
      {}
      <Ri opaque={!1}allowsHitTesting={!1}frame={{maxWidth:"infinity",maxHeight:"infinity"}}draw={(s,u)=>{let l=u.width/2,f=r,h=s.createRadialGradient(l,f,0,l,f,270);a?n==="pending"?(h.addColorStop(0,Bt(t,.22)),h.addColorStop(.55,Bt(t,.09)),h.addColorStop(1,Bt(t,0))):(h.addColorStop(0,Bt(t,.36)),h.addColorStop(.55,Bt(t,.15)),h.addColorStop(1,Bt(t,0))):(h.addColorStop(0,Bt(t,.54)),h.addColorStop(.52,Bt(t,.26)),h.addColorStop(1,Bt(t,0))),s.fillStyle=h,s.fillRect(0,0,u.width,u.height)}}/>

      {}
      <Cr frame={{maxWidth:"infinity"}}padding={{top:g,trailing:e===1?8:-16}}>
        <_r/>
        <Ot font={480}fontWeight="heavy"fontWidth="condensed"kerning={e>=10?-24:0}fixedSize={!0}lineLimit={1}foregroundStyle={t}opacity={d}offset={{x:o,y:0}}>
          {String(e)}
        </Ot>
      </Cr>
    </Sn>}function Uc({width:e,height:n,radius:t=30,status:r,dimAlpha:o=0,palette:i,children:a}){let d=i.brightness==="light",g=vp(r,i);return<Sn frame={{width:e,height:n}}clipShape={{type:"rect",cornerRadius:t,style:"continuous"}}shadow={{color:d?"rgba(30, 30, 36, 0.14)":"rgba(0, 0, 0, 0.50)",radius:28,y:14}}>
      {}
      <Ri opaque={!1}allowsHitTesting={!1}frame={{width:e,height:n}}draw={(s,u)=>{let l=u.width,f=u.height,p=s.createLinearGradient(0,0,l*.55,f);if(d?r==="expected"?(p.addColorStop(0,"rgba(255, 255, 255, 0.90)"),p.addColorStop(.52,"rgba(255, 248, 242, 0.78)"),p.addColorStop(1,"rgba(255, 244, 234, 0.86)")):r==="done"?(p.addColorStop(0,"rgba(255, 255, 255, 0.90)"),p.addColorStop(.52,"rgba(243, 252, 246, 0.78)"),p.addColorStop(1,"rgba(235, 249, 240, 0.86)")):(p.addColorStop(0,"rgba(255, 255, 255, 0.92)"),p.addColorStop(.52,"rgba(248, 248, 251, 0.80)"),p.addColorStop(1,"rgba(244, 244, 248, 0.88)")):(p.addColorStop(0,"rgba(44, 44, 58, 0.78)"),p.addColorStop(.52,"rgba(32, 32, 44, 0.68)"),p.addColorStop(1,"rgba(38, 38, 52, 0.74)")),s.fillStyle=p,s.fillRect(0,0,l,f),!d){let m=s.createRadialGradient(l*.82,f*.86,0,l*.82,f*.86,l*.85);m.addColorStop(0,Bt(g,r==="pending"?.08:.16)),m.addColorStop(1,Bt(g,0)),s.fillStyle=m,s.fillRect(0,0,l,f)}let h=s.createRadialGradient(l*.3,-f*.06,0,l*.3,-f*.06,l*.75);h.addColorStop(0,d?"rgba(255, 255, 255, 0.30)":"rgba(255, 255, 255, 0.12)"),h.addColorStop(.65,"rgba(255, 255, 255, 0)"),s.fillStyle=h,s.fillRect(0,0,l,f)}}/>

      {a??null}

      {}
      <Ri opaque={!1}allowsHitTesting={!1}frame={{width:e,height:n}}draw={(s,u)=>{let l=u.width,f=u.height,p=r==="done"?i.success:i.accent,h=s.createLinearGradient(0,0,6,0);h.addColorStop(0,Bt(p,d?.18:.22)),h.addColorStop(1,Bt(p,0)),s.fillStyle=h,s.fillRect(0,0,6,f);let m=r==="done"?i.success:"#5A96FF",y=s.createLinearGradient(l,0,l-6,0);y.addColorStop(0,Bt(m,d?.15:.2)),y.addColorStop(1,Bt(m,0)),s.fillStyle=y,s.fillRect(l-6,0,6,f);let b=s.createLinearGradient(0,0,l*.75,f);b.addColorStop(0,d?"rgba(255, 255, 255, 0.95)":"rgba(255, 255, 255, 0.38)"),b.addColorStop(.35,d?"rgba(0, 0, 0, 0.06)":"rgba(255, 255, 255, 0.12)"),b.addColorStop(.6,"rgba(255, 255, 255, 0.02)"),b.addColorStop(1,r==="pending"?d?"rgba(0, 0, 0, 0.12)":"rgba(255, 255, 255, 0.16)":Bt(g,.82)),s.strokeStyle=b,s.lineWidth=1.5,qr(s,.75,.75,l-1.5,f-1.5,t-.75),s.stroke(),o>.005&&(s.fillStyle=Bt(i.bg,Math.min(.45,o)),qr(s,0,0,l,f,t),s.fill())}}/>
    </Sn>}function Yc(e){let[,n]=Mi(0),t=Math.max(0,e-Date.now()),r=Math.ceil(t/1e3);return _s(()=>{if(!r)return;let o=setTimeout(()=>n(i=>i+1),t-(r-1)*1e3);return()=>clearTimeout(o)},[e,r,t]),Na(r)}function Xc({deadlineMs:e,palette:n,onTap:t}){let r=n.brightness==="light";return<Zr action={t}buttonStyle="plain">
      <Cr spacing={4}padding={{horizontal:11}}frame={{height:30}}background={r?"rgba(216, 111, 50, 0.14)":"rgba(232, 121, 58, 0.18)"}clipShape={{type:"capsule",style:"continuous"}}>
        <Ks systemName="timer"font={13}fontWeight="semibold"foregroundStyle={n.accent}/>
        <Ot font={14}fontWeight="heavy"foregroundStyle={n.accent}monospacedDigit={!0}lineLimit={1}>
          {Yc(e)}
        </Ot>
      </Cr>
    </Zr>}function Fc(e,n,t,r,o,i){let a=r.brightness==="light",d=n.segs.length;for(let g=0;g<d;g++){let s=n.segs[g],u=t[g];if(!u)continue;let l=Math.min(4,s.height/2);if(u.status==="done")e.fillStyle=r.success,qr(e,s.x,s.y,s.width,s.height,l),e.fill();else if(u.isRestingHere){e.fillStyle=a?"rgba(216, 111, 50, 0.24)":"rgba(232, 121, 58, 0.26)",qr(e,s.x,s.y,s.width,s.height,l),e.fill();let f=Math.max(2,s.width*Math.max(0,Math.min(1,o)));e.fillStyle=r.accent,qr(e,s.x,s.y,f,s.height,l),e.fill()}else u.status==="expected"?(e.fillStyle=Bt(r.accent,i),qr(e,s.x,s.y,s.width,s.height,l),e.fill()):(e.fillStyle=a?"rgba(0, 0, 0, 0.09)":"rgba(255, 255, 255, 0.12)",qr(e,s.x,s.y,s.width,s.height,l),e.fill())}}function $r(e,n=1e3){let[,t]=Mi(0);_s(()=>{if(!e)return;let r=setInterval(()=>t(o=>o+1),n);return()=>clearInterval(r)},[e,n])}var jc=100;function Ra({deadlineMs:e,plannedSeconds:n}){return Math.max(0,Math.min(1,(e-Date.now())/(n*1e3)))}function Jc({items:e,setsPerExercise:n,exerciseLabels:t,activeExerciseIndex:r,viewedFlatIndex:o,restTimer:i,trackWidth:a,locale:d,palette:g,reduceMotion:s,onScrubPreview:u,onScrubEnd:l}){let[f,p]=Mi(!1),[h,m]=Mi(o),y=Sp(o);$r(!!i&&s,jc);let b=e.length;if(b===0)return null;f||(y.current=o);let x=Math.max(120,a),A=Hc(x,n),v=f?h:Math.max(0,Math.min(b-1,o)),P=Math.max(0,Math.min(b-1,Math.round(v))),D=A.xFor(v),T=f?76:34,S=f?44:22,w=e[P],k=w?.status==="done"?g.success:w?.status==="expected"||w?.isRestingHere?g.accent:g.subtle,E=g.brightness==="light",I=168,B=Math.max(I/2,Math.min(x-I/2,D));return<Ap spacing={0}padding={{horizontal:18,top:4}}frame={{maxWidth:"infinity"}}>
      {}
      <Cr spacing={4}padding={{horizontal:6,bottom:4}}frame={{maxWidth:"infinity",height:18}}opacity={f?.15:1}>
        {n.length>3?<Cr spacing={8}frame={{maxWidth:"infinity"}}>
            <Ot font={11}fontWeight="bold"foregroundStyle={g.fg}lineLimit={1}>
              {t[r]??""}
            </Ot>
            <_r/>
            <Ot font={11}fontWeight="bold"foregroundStyle={g.subtle}monospacedDigit={!0}>
              {`${r+1} / ${n.length}`}
            </Ot>
          </Cr>:n.map((Y,j)=><Ot key={`lbl-${j}`}font={10}fontWeight="bold"foregroundStyle={j===r?g.fg:g.subtle}lineLimit={1}frame={{maxWidth:"infinity",alignment:"leading"}}>
              {t[j]??""}
            </Ot>)}
      </Cr>

      {}
      <Sn alignment="topLeading"frame={{width:x,height:48,alignment:"topLeading"}}background="rgba(0, 0, 0, 0.001)"contentShape={{type:"rect",cornerRadius:16}}highPriorityGesture={_m({minDistance:0,coordinateSpace:"local"}).onChanged(Y=>{let j=A.clampX(Y.location.x),R=A.posFor(j),L=Math.max(0,Math.min(b-1,Math.round(R)));f||p(!0),m(R),u(R),L!==y.current&&(y.current=L,HapticFeedback.selection())}).onEnded(Y=>{let j=A.clampX(Y.location.x),R=Math.max(0,Math.min(b-1,Math.round(A.posFor(j))));p(!1),m(R),y.current=R,l?.(R)})}>
        {}
        <Sn frame={{width:x,height:26}}background={g.controlOverlay}clipShape={{type:"rect",cornerRadius:13,style:"continuous"}}overlay={<Hr cornerRadius={13}style="continuous"fill="clear"stroke={{shapeStyle:g.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}offset={{x:0,y:10}}allowsHitTesting={!1}>
          {i&&!s?<Zs opaque={!1}allowsHitTesting={!1}frame={{width:x,height:26}}draw={(Y,j,R)=>{let L=.45+.55*(.5+.5*Math.sin(R*4.188));Fc(Y,A,e,g,1-Ra(i),L)}}/>:<Ri opaque={!1}allowsHitTesting={!1}frame={{width:x,height:26}}draw={Y=>{Fc(Y,A,e,g,i?1-Ra(i):0,1)}}/>}
        </Sn>

        {}
        <Sn frame={{width:T,height:S}}background={f?E?"rgba(255, 255, 255, 0.56)":"rgba(43, 43, 57, 0.56)":E?"rgba(255, 255, 255, 0.96)":"rgba(43, 43, 57, 0.92)"}clipShape={{type:"capsule",style:"continuous"}}overlay={<Hr cornerRadius={999}fill="clear"stroke={{shapeStyle:f?E?"rgba(255, 255, 255, 0.92)":"rgba(255, 255, 255, 0.36)":E?"rgba(0, 0, 0, 0.10)":"rgba(255, 255, 255, 0.24)",strokeStyle:{lineWidth:f?1.5:1}}}allowsHitTesting={!1}/>}shadow={{color:"rgba(0, 0, 0, 0.18)",radius:f?12:6,y:f?6:2}}offset={{x:D-T/2,y:23-S/2}}allowsHitTesting={!1}>
          <Zm fill={k}frame={{width:f?8:6,height:f?8:6}}opacity={f?.55:1}/>
        </Sn>

        {}
        {f&&w?<Cr frame={{width:I}}offset={{x:B-I/2,y:-22}}allowsHitTesting={!1}>
            <_r/>
            <Ot font={12}fontWeight="heavy"foregroundStyle={g.bg}padding={{horizontal:10,vertical:5}}background={g.fg}clipShape={{type:"rect",cornerRadius:10,style:"continuous"}}shadow={{color:"rgba(0, 0, 0, 0.20)",radius:10,y:4}}lineLimit={1}fixedSize={!0}>
              {c(d,"workoutScrubberTip",{exercise:w.exerciseName,set:w.setIndex})}
            </Ot>
            <_r/>
          </Cr>:null}
      </Sn>
    </Ap>}function zc(e,n,t,r,o,i){let{width:a,height:d}=n;if(a<=0||d<=0)return;let g=Math.max(0,Math.min(1,t));if(g<=.001||g>=.999)return;let s=4.5,u=d*(1-g)-2*s,l=r/2.6%1*2*Math.PI,f=p=>i?u:u+s*Math.sin(p*(2*Math.PI/90)+l);if(e.beginPath(),e.moveTo(0,f(0)),!i)for(let p=3;p<a;p+=3)e.lineTo(p,f(p));e.lineTo(a,f(a)),e.strokeStyle=o?"rgba(255, 255, 255, 0.92)":"rgba(255, 255, 255, 0.45)",e.lineWidth=2,e.stroke(),e.lineTo(a,u+4*s),e.lineTo(0,u+4*s),e.closePath(),e.fillStyle=o?"rgba(255, 250, 242, 0.72)":"rgba(36, 36, 49, 0.68)",e.fill()}function Gc({restTimer:e,cardWidth:n,cardHeight:t,palette:r,reduceMotion:o,blurredCardContent:i}){$r(!0,jc);let a=r.brightness==="light",d=Ra(e);return<Sn frame={{width:n,height:t}}allowsHitTesting={!1}>
      {}
      <Sn frame={{width:n,height:t}}allowsHitTesting={!1}mask={{alignment:"bottom",content:<Vs frame={{width:n,height:Math.max(0,Math.min(t,t*d))}}/>}}>
        <Vs fill={a?"#FFFDF9":"#242431"}frame={{width:n,height:t}}/>
        <Sn frame={{width:n,height:t}}blur={{radius:11,opaque:!1}}>
          {i}
        </Sn>
        <Vs fill={a?"rgba(255, 250, 242, 0.42)":"rgba(36, 36, 49, 0.42)"}frame={{width:n,height:t}}/>
      </Sn>

      {}
      {o?<Ri opaque={!1}allowsHitTesting={!1}frame={{width:n,height:t}}draw={(g,s)=>zc(g,s,d,0,a,!0)}/>:<Zs opaque={!1}allowsHitTesting={!1}frame={{width:n,height:t}}draw={(g,s,u)=>zc(g,s,Ra(e),u,a,!1)}/>}
    </Sn>}function Vc({deadlineMs:e,locale:n,palette:t,onAdjust:r,onSkip:o}){let i=t.brightness==="light",a=i?"rgba(255, 255, 255, 0.72)":"rgba(255, 255, 255, 0.10)",d=i?t.border:"rgba(255, 255, 255, 0.22)";return<Cr spacing={6}padding={{leading:16,trailing:10,top:10,bottom:10}}frame={{maxWidth:"infinity"}}background={<Wt palette={t}radius={22}/>}>
      <Ot font={34}fontWeight="heavy"fontWidth="condensed"foregroundStyle={t.fg}monospacedDigit={!0}lineLimit={1}fixedSize={!0}>
        {Yc(e)}
      </Ot>
      <_r/>

      <Zr action={()=>{HapticFeedback.selection(),r(-15)}}buttonStyle="plain">
        <Sn frame={{width:44,height:38}}background={a}clipShape={{type:"rect",cornerRadius:13,style:"continuous"}}overlay={<Hr cornerRadius={13}style="continuous"fill="clear"stroke={{shapeStyle:d,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
          <Ot font={13}fontWeight="heavy"foregroundStyle={t.fg}monospacedDigit={!0}>
            −15
          </Ot>
        </Sn>
      </Zr>

      <Zr action={()=>{HapticFeedback.selection(),r(15)}}buttonStyle="plain">
        <Sn frame={{width:44,height:38}}background={a}clipShape={{type:"rect",cornerRadius:13,style:"continuous"}}overlay={<Hr cornerRadius={13}style="continuous"fill="clear"stroke={{shapeStyle:d,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
          <Ot font={13}fontWeight="heavy"foregroundStyle={t.fg}monospacedDigit={!0}>
            +15
          </Ot>
        </Sn>
      </Zr>

      <Zr action={()=>{HapticFeedback.lightImpact(),o()}}buttonStyle="plain">
        <Sn frame={{width:54,height:38}}background={t.fg}clipShape={{type:"rect",cornerRadius:13,style:"continuous"}}>
          <Ot font={13}fontWeight="heavy"foregroundStyle={t.bg}lineLimit={1}>
            {c(n,"workoutRestSkipShort")}
          </Ot>
        </Sn>
      </Zr>
    </Cr>}function Kc({startMs:e}){let[n,t]=Mi(null);return _s(()=>{let r=setTimeout(()=>t(e),Math.max(0,e+1e3-Date.now()));return()=>clearTimeout(r)},[e]),n===e?null:<Zs opaque={!1}allowsHitTesting={!1}frame={{maxWidth:"infinity",maxHeight:"infinity"}}draw={(r,o)=>{let i=Date.now()-e,a=Math.max(0,Math.min(1,i/1e3));if(a>=1)return;let d=1-Math.pow(1-a,2),g=-o.width*.7+o.width*2*d,s=o.width*.45;r.save(),r.translate(g+s*.5,o.height*.5),r.rotate(Math.atan(.3249));let u=r.createLinearGradient(-s*.5,0,s*.5,0);u.addColorStop(0,"rgba(255, 255, 255, 0)"),u.addColorStop(.5,"rgba(255, 255, 255, 0.65)"),u.addColorStop(1,"rgba(255, 255, 255, 0)"),r.fillStyle=u,r.fillRect(-s*.5,-o.height*.7,s,o.height*1.4),r.restore()}}/>}function Ma({label:e,unit:n,value:t,editable:r=!0,decimal:o=!1,palette:i,onChange:a,onStep:d}){let g=i.brightness==="light",s=g?"rgba(255, 255, 255, 0.92)":"rgba(255, 255, 255, 0.10)",u=g?i.border:"rgba(255, 255, 255, 0.22)";return<Cr spacing={8}frame={{maxWidth:"infinity"}}>
      <Ot font={12}fontWeight="heavy"foregroundStyle={i.muted}lineLimit={1}frame={{width:34,alignment:"leading"}}>
        {e}
      </Ot>

      <Zr action={()=>{r&&(HapticFeedback.selection(),d(-1))}}disabled={!r}buttonStyle="plain">
        <Sn frame={{width:46,height:46}}background={s}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Hr cornerRadius={16}style="continuous"fill="clear"stroke={{shapeStyle:u,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}shadow={{color:"rgba(0, 0, 0, 0.08)",radius:6,y:3}}>
          <Ot font={22}fontWeight="bold"foregroundStyle={i.fg}>
            −
          </Ot>
        </Sn>
      </Zr>

      <Sn frame={{minWidth:96,maxWidth:"infinity",height:48}}>
        {r?<$m title={e}prompt="—"value={t}onChanged={a}keyboardType={o?"decimalPad":"numberPad"}font={36}fontWeight="heavy"fontWidth="condensed"minScaleFactor={.65}lineLimit={1}multilineTextAlignment="center"foregroundStyle={i.fg}monospacedDigit={!0}frame={{minWidth:96,maxWidth:"infinity",height:48}}/>:<Ot font={36}fontWeight="heavy"fontWidth="condensed"minScaleFactor={.65}lineLimit={1}foregroundStyle={t?i.fg:i.subtle}monospacedDigit={!0}>
            {t||"—"}
          </Ot>}
      </Sn>

      <Zr action={()=>{r&&(HapticFeedback.selection(),d(1))}}disabled={!r}buttonStyle="plain">
        <Sn frame={{width:46,height:46}}background={s}clipShape={{type:"rect",cornerRadius:16,style:"continuous"}}overlay={<Hr cornerRadius={16}style="continuous"fill="clear"stroke={{shapeStyle:u,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}shadow={{color:"rgba(0, 0, 0, 0.08)",radius:6,y:3}}>
          <Ot font={22}fontWeight="bold"foregroundStyle={i.fg}>
            +
          </Ot>
        </Sn>
      </Zr>

      <Ot font={13}fontWeight="semibold"foregroundStyle={i.muted}lineLimit={1}frame={{width:28,alignment:"leading"}}>
        {n}
      </Ot>
    </Cr>}function Zc({noteText:e,emptyLabel:n,palette:t,onTap:r}){let o=t.brightness==="light",i=e.trim().length>0,a=o?i?"rgba(255, 255, 255, 0.62)":"rgba(255, 255, 255, 0.42)":i?"rgba(255, 255, 255, 0.09)":"rgba(255, 255, 255, 0.05)",d=o?"rgba(0, 0, 0, 0.06)":"rgba(255, 255, 255, 0.14)";return<Cr spacing={7}padding={{horizontal:11,vertical:9}}frame={{maxWidth:"infinity",alignment:"leading"}}background={a}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}overlay={<Hr cornerRadius={14}style="continuous"fill="clear"stroke={{shapeStyle:d,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}onTapGesture={r}>
      <Ks systemName={i?"note.text":"square.and.pencil"}font={14}foregroundStyle={i?t.accent:t.muted}/>
      <Ot font={12.5}fontWeight={i?"semibold":"medium"}lineLimit={1}foregroundStyle={i?t.fg:t.muted}frame={{maxWidth:"infinity",alignment:"leading"}}>
        {i?e.trim():n}
      </Ot>
      <Ks systemName="chevron.right"font={12}foregroundStyle={t.subtle}/>
    </Cr>}function Mo({label:e,tone:n,enabled:t,palette:r,onPressed:o}){let i=n==="accent",a=i?r.accent:r.surface,d=i?"#FFFFFF":r.fg,g=i?r.accentPressed:r.border;return<Zr action={o}disabled={!t}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
      <Cr frame={{maxWidth:"infinity",height:58}}background={a}clipShape={{type:"rect",cornerRadius:18,style:"continuous"}}overlay={i?void 0:<Hr cornerRadius={18}style="continuous"fill="clear"stroke={{shapeStyle:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}shadow={{color:g,radius:0,y:5}}opacity={t?1:.65}>
        <_r/>
        <Ot font={17}fontWeight="heavy"foregroundStyle={d}lineLimit={1}>
          {e}
        </Ot>
        <_r/>
      </Cr>
    </Zr>}function $s(e){let n=[];for(let t=0;t<e.length;t++){let r=Gt(e[t].recordMode,e[t].targetSets);for(let o=1;o<=r;o++)n.push({exerciseIndex:t,setIndex:o})}return n}function Li(e,n,t){let r=e.findIndex(o=>o.exerciseIndex===n&&o.setIndex===t);return r===-1?0:r}function Hi(e,n,t){let r=e[t];return r?n.some(o=>o.actionIndex===r.exerciseIndex&&o.setIndex===r.setIndex):!1}function Lo(e,n,t){let r=e.length;if(r===0)return null;for(let o=1;o<=r;o++){let i=(t+o+r)%r;if(!Hi(e,n,i))return i}return null}function $c(e,n,t,r){return e.length===0?null:r!=null&&r>=0&&r<e.length?r:t!=null&&t>=0&&t<e.length&&!Hi(e,n,t)?t:Lo(e,n,-1)}function eu(e,n,t,r){return Hi(e,n,t)?"done":t===r?"expected":"pending"}var kp=.85,_c=400,tu=260;function nu(e,n){let t=Math.max(1,n*kp);return-e/t}function ru(e,n,t,r,o){if(o<=1)return 0;let i=o-1,a=e+nu(n,r),d=Math.round(a);return t<-_c&&d<=e?d=e+1:t>_c&&d>=e&&(d=e-1),Math.max(0,Math.min(i,d))}function ou(e,n,t,r){let o=e+nu(n,t),i=Math.max(0,Math.min(r-1,o));return i+(o-i)*.3}function iu(e,n,t=!1){let r=Math.max(0,Math.min(n-1,Math.floor(e))),o=t?Math.max(0,Math.floor(e-1.35)+1):r,i=[];for(let a=Math.min(n-1,r+4);a>=o;a--){let d=a-e;if(d>=3.8)continue;let g=Math.max(0,Math.min(1,1-(d-.12)/.75));i.push({index:a,d,contentOpacity:g})}return i}function au(e,n=360,t=410){if(Math.abs(e)<5e-4)return{offsetX:0,offsetY:0,scale:1,rotateZDeg:0,rotateYDeg:0,opacity:1,dim:0};if(e<0){let s=-e;return{offsetX:-s*n*1.15,offsetY:s*28,scale:1,rotateZDeg:-s*15,rotateYDeg:s*24,opacity:s>1?Math.max(0,Math.min(1,1-(s-1)*1.2)):1,dim:0}}let r=Math.max(.76,1-e*.06),o=1200/(1200+e*30),i=r*o,a=-(e*15)-(1-i)*t/2,d=e>2.8?Math.max(0,Math.min(1,3.8-e)):1,g=Math.min(e*.14,.42);return{offsetX:0,offsetY:a,scale:i,rotateZDeg:0,rotateYDeg:0,opacity:d,dim:g}}var el=30,Pp=[0,60,90,120,180];function lu(e){return e.brightness==="light"?"rgba(0, 0, 0, 0.28)":"rgba(0, 0, 0, 0.56)"}function La({title:e,palette:n,onClose:t,children:r}){return<Ar alignment="bottom"frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={lu(n)}onTapGesture={t}>
      <Ct alignment="leading"spacing={14}padding={{horizontal:20,top:16,bottom:26}}frame={{maxWidth:460,alignment:"leading"}}background={n.elevated}clipShape={{type:"rect",cornerRadius:28,style:"continuous"}}overlay={<Qn cornerRadius={28}style="continuous"fill="clear"stroke={{shapeStyle:n.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}shadow={{color:"rgba(0, 0, 0, 0.25)",radius:24,y:-4}}onTapGesture={()=>{}}>
        <Tn frame={{maxWidth:"infinity"}}>
          <Ut/>
          <Qn cornerRadius={999}fill={n.border}frame={{width:38,height:4}}/>
          <Ut/>
        </Tn>
        <Ne font={18}fontWeight="heavy"foregroundStyle={n.fg}>
          {e}
        </Ne>
        {r}
      </Ct>
    </Ar>}function Dp({controller:e,action:n,set:t,locale:r}){let o=e.freeSeconds(n,t);return $r(o!=null),o==null?<In title={te(r,"开始计时","Start timer","計測開始")}buttonStyle="borderless"action={()=>e.startFreeClock(n,t)}/>:<In title={`${Uo(o)} · ${te(r,"停止并填入","Stop and fill","停止して入力")}`}buttonStyle="borderless"action={()=>{e.stopFreeClock(n,t)}}/>}function Bp({controller:e,palette:n}){return $r(!e.finished),<Ne font={15}fontWeight="semibold"foregroundStyle={n.muted}monospacedDigit={!0}padding={{leading:6,trailing:e.finished?8:2}}>
      {Uo(e.elapsedSeconds)}
    </Ne>}function Au({controller:e,exercises:n,locale:t,palette:r,reduceMotion:o,onMinimize:i,onFinished:a}){let[,d]=Un(0),[g,s]=Un(null),[u,l]=Un(null),[f,p]=Un(null),[h,m]=Un(e.session?.mood??null),[y,b]=Un(e.session?.note??""),[x,A]=Un(!1),[v,P]=Un(null),[D,T]=Un(!1),S=Cp(null),w=da(o);su(()=>()=>{S.current&&(clearTimeout(S.current),S.current=null)},[]);let k=e.restTimer.active&&!e.finished?e.restTimer.deadlineMs:null;if(su(()=>{if(k==null)return;let M;function oe(He){if(!e.restTimer.active||e.restTimer.deadlineMs!==He)return;let ie=He-Date.now();if(ie>0){M=setTimeout(()=>oe(He),ie);return}e.tickRest(),d(ke=>ke+1)}return oe(k),()=>clearTimeout(M)},[e,k]),!e.session)return<Ct spacing={12}padding={24}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={r.bg}>
        <Ne foregroundStyle={r.muted}>{c(t,"workoutNoActions")}</Ne>
        <In title={c(t,"commonCancel")}action={i}buttonStyle="bordered"/>
      </Ct>;if(g!=null){let M=e.actions[g];return<Eo title={c(t,"workoutReplaceExercise")}exercises={n}locale={t}palette={r}onCancel={()=>s(null)}onPick={oe=>{let He=$e(M?.recordMode);l({actionIndex:g,exercise:oe,recordMode:He,setsText:String(Gt(He,M?.targetSets)),repsText:M?.targetReps!=null?String(M.targetReps):"10",weightText:M?.targetWeight!=null?String(M.targetWeight):"",durationText:M?.targetDurationSeconds!=null?String(M.targetDurationSeconds):"",restText:M?.restSeconds!=null?String(M.restSeconds):"",noteText:M?.note??""}),s(null)}}/>}let E=e.getCardViewModels(),I=e.flatIndex,B=E[I]??null,Y=e.getSummaryCounts(),j=k!=null&&k>Date.now(),R=e.restTimer.targetFlat,L=e.actions.map(M=>Gt(M.recordMode,M.targetSets)),$=e.actions.map(M=>On(M.exerciseName,t)),U=E.map(M=>({flatIndex:M.flatIndex,exerciseIndex:M.exerciseIndex,setIndex:M.setIndex,exerciseName:$[M.exerciseIndex],status:M.status,isRestingHere:!!(j&&R===M.flatIndex)})),K=e.finished?"done":B?.status??"pending",re=K==="done"?r.success:K==="expected"?r.accent:r.subtle,H=e.finished?Math.max(1,E.length):B?.setIndex??1,G=e.session.dayNameSnapshot||c(t,"homeInProgress"),O=e.logs.length>0;async function J(){B&&await e.saveNote(B.exerciseIndex,B.setIndex)&&p(null),d(M=>M+1)}async function W(){if(!B||D)return;let M=await e.submitSet(B.exerciseIndex,B.setIndex);if(!M.ok){d(oe=>oe+1);return}if(HapticFeedback.lightImpact(),!M.isUpdate&&!M.finishedNow&&M.targetFlat!=null)if(o)e.advanceToFlat(M.targetFlat);else{T(!0),S.current&&clearTimeout(S.current);let oe=M.targetFlat;S.current=setTimeout(()=>{S.current=null,T(!1),e.advanceToFlat(oe),d(He=>He+1)},tu)}d(oe=>oe+1)}async function Pe(M=!1){if(!x){A(!0),P(null);try{await e.finishWorkout({note:y.trim(),mood:h})&&await a({openPoster:M})}catch(oe){P(oe instanceof Error?oe.message:String(oe))}finally{A(!1)}}}function Fe(M,oe,He){let ie=parseFloat(M),ke=Number.isFinite(ie)?Math.max(0,ie+oe):Math.max(0,oe);return String(He?Math.round(ke):Math.round(ke*10)/10)}function It(M,oe,He,ie){return<Ct alignment="leading"spacing={0}padding={{top:22,horizontal:22,bottom:18}}frame={{width:oe,height:He,alignment:"topLeading"}}>
        {}
        <Tn spacing={8}frame={{maxWidth:"infinity"}}>
          <In action={()=>{ie&&s(M.exerciseIndex)}}disabled={!ie}buttonStyle="plain"frame={{maxWidth:"infinity",alignment:"leading"}}>
            <Ne font={28}fontWeight="heavy"foregroundStyle={r.fg}lineLimit={1}minScaleFactor={.7}>
              {On(M.action.exerciseName,t)}
            </Ne>
          </In>

          <In action={()=>{ie&&(HapticFeedback.selection(),p({kind:"menu"}))}}disabled={!ie}buttonStyle="plain">
            <Ar frame={{width:32,height:32}}>
              <Ho systemName="ellipsis"font={20}foregroundStyle={r.muted}/>
            </Ar>
          </In>
        </Tn>

        {}
        <Tn alignment="bottom"spacing={8}padding={{top:10,bottom:22}}>
          <Ne font={62}fontWeight="heavy"fontWidth="condensed"fixedSize={!0}lineLimit={1}foregroundStyle={r.fg}monospacedDigit={!0}>
            {String(M.setIndex)}
          </Ne>
          <Ne font={18}fontWeight="bold"foregroundStyle={r.muted}padding={{bottom:8}}monospacedDigit={!0}>
            {c(t,"workoutSetOfTotal",{total:M.targetSets})}
          </Ne>
        </Tn>

        {}
        <Ct spacing={16}frame={{maxWidth:"infinity"}}>
          <Ma label={c(t,"workoutWeight")}unit={c(t,"workoutUnitKg")}value={M.inputs.weightText}editable={ie}decimal={!0}palette={r}onChange={ke=>{e.updateDraft(M.exerciseIndex,M.setIndex,{weightText:ke}),d(Ve=>Ve+1)}}onStep={ke=>{e.updateDraft(M.exerciseIndex,M.setIndex,{weightText:Fe(M.inputs.weightText,ke*2.5,!1)}),d(Ve=>Ve+1)}}/>

          {ie&&M.isFreeRecord&&!M.isDone?<Dp controller={e}action={M.exerciseIndex}set={M.setIndex}locale={t}/>:null}
          {M.isFreeRecord?<Ma label={c(t,"workoutElapsed")}unit={c(t,"workoutUnitSeconds")}value={M.inputs.durationText}editable={ie}decimal={!1}palette={r}onChange={ke=>{e.updateDraft(M.exerciseIndex,M.setIndex,{durationText:ke}),d(Ve=>Ve+1)}}onStep={ke=>{e.updateDraft(M.exerciseIndex,M.setIndex,{durationText:Fe(M.inputs.durationText,ke*15,!0)}),d(Ve=>Ve+1)}}/>:<Ma label={c(t,"homeReps")}unit={c(t,"workoutUnitReps")}value={M.inputs.repsText}editable={ie}decimal={!1}palette={r}onChange={ke=>{e.updateDraft(M.exerciseIndex,M.setIndex,{repsText:ke}),d(Ve=>Ve+1)}}onStep={ke=>{e.updateDraft(M.exerciseIndex,M.setIndex,{repsText:Fe(M.inputs.repsText,ke*1,!0)}),d(Ve=>Ve+1)}}/>}
        </Ct>

        <Ut/>

        {}
        <Zc noteText={M.inputs.noteText}emptyLabel={c(t,"workoutAddNote")}palette={r}onTap={ie?()=>{HapticFeedback.selection(),p({kind:"note"})}:void 0}/>

        {ie&&e.lastError?<Ne font={12}foregroundStyle={r.danger}padding={{top:6}}>
            {e.lastError}
          </Ne>:null}
      </Ct>}let Xt=B?.isDone&&!D?"edit":"accent",wn=e.saving?c(t,"homeSaving"):B?.isDone?c(t,"workoutUpdateSetAction",{set:B.setIndex}):B?.isFreeRecord?c(t,"workoutCompleteFreeRecord"):B?c(t,"workoutCompleteSetAction",{set:B.setIndex}):"",br=!!(j&&R!=null&&R!==I);return<Ep frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
      {M=>{let oe=M.size.width,He=M.size.height,ie=Math.max(1,Math.min(oe,440)-44),ke=Math.max(360,Math.min(420,He-220)),Ve=Math.max(1,oe-36),Oo=118+(He-48-70-82)/2,Fr=Math.max(0,Math.min(oe-40,_.workoutMaxWidth)),be=(oe-Fr)/2,eo=Math.max(0,Fr-44),Be=new Map;function jt(Jt){let Hn=Be.get(Jt);if(Hn)return Hn;let ne=It(E[Jt],ie,ke,!1);return Be.set(Jt,ne),ne}return<Ip render={to}/>;function to({dragX:Jt,setDragX:Hn,scrubPos:ne,setScrubPos:ee}){let De=ne??ou(I,Jt,ie,E.length),Nt=(I-De)*70,Dr=Math.max(0,Math.min(E.length-1,Math.round(De))),Ke=Jt===0&&ne==null,xn=!D&&!e.saving;return<Ar alignment="topLeading"frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={r.bg}>
            {}
            <Ar frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={r.bg}ignoresSafeArea={{regions:"container",edges:"vertical"}}allowsHitTesting={!1}>
              <Qc setNumber={H}status={K}statusColor={re}cardCenterY={Oo+M.safeAreaInsets.top}parallaxDx={Nt}palette={r}/>
            </Ar>

            {}
            <Ct alignment="leading"spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
              {}
              <Tn spacing={6}padding={{horizontal:14}}frame={{maxWidth:"infinity",height:48}}>
                <In action={()=>{HapticFeedback.selection(),i()}}buttonStyle="plain">
                  <Ar frame={{width:38,height:38}}>
                    <Ho systemName="chevron.left"font={19}fontWeight="semibold"foregroundStyle={r.fg}/>
                  </Ar>
                </In>

                <Ne font={_.workoutTitleFontSize}fontWeight="semibold"foregroundStyle={r.fg}lineLimit={1}frame={{maxWidth:"infinity",alignment:"leading"}}>
                  {e.finished?c(t,"workoutSummary"):G}
                </Ne>

                {br&&R!=null?<Xc deadlineMs={e.restTimer.deadlineMs}palette={r}onTap={()=>{HapticFeedback.selection(),e.jumpToFlat(R),d(N=>N+1)}}/>:null}

                <Bp controller={e}palette={r}/>

                {e.finished?null:<In action={()=>{HapticFeedback.selection(),p({kind:"earlyFinish"})}}buttonStyle="plain">
                    <Ar frame={{width:38,height:38}}>
                      <Ho systemName="xmark"font={19}fontWeight="semibold"foregroundStyle={r.fg}/>
                    </Ar>
                  </In>}
              </Tn>

              {}
              {e.finished?<Pt palette={r}>
                  <Tn frame={{maxWidth:"infinity"}}padding={{top:20,bottom:32}}>
                    <Ut/>
                    <Ct alignment="leading"spacing={0}padding={22}frame={{width:Fr,alignment:"leading"}}background={<Wt palette={r}radius={el}/>}overlay={<Qn cornerRadius={el}style="continuous"fill="clear"stroke={{shapeStyle:r.success,strokeStyle:{lineWidth:1.5}}}allowsHitTesting={!1}/>}>
                      <Ne font={26}fontWeight="heavy"foregroundStyle={r.fg}>
                        {c(t,"workoutComplete")}
                      </Ne>
                      <Ne font={14}foregroundStyle={r.muted}padding={{top:8,bottom:16}}>
                        {c(t,"workoutCompletedMixedSummary",{exercises:e.actions.length,sets:Y.doneStandardSets,freeRecords:Y.doneFreeRecords})}
                      </Ne>

                      <Si value={h}onChanged={m}onBurst={(N,ve)=>w.trigger(N,ve,240)}barWidth={eo}horizontalOffset={be+22}palette={r}locale={t}reduceMotion={o}/>

                      <Ct padding={{top:12}}frame={{maxWidth:"infinity"}}>
                        <Pr title={c(t,"workoutTrainingNote")}prompt={c(t,"workoutPostNoteHint")}value={y}onChanged={b}font={14}foregroundStyle={r.fg}padding={{horizontal:14,vertical:12}}background={r.panel}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}overlay={<Qn cornerRadius={14}style="continuous"fill="clear"stroke={{shapeStyle:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}/>
                      </Ct>

                      {v||e.lastError?<Ne font={13}foregroundStyle={r.danger}padding={{top:8}}>
                          {v||e.lastError}
                        </Ne>:null}

                      <Ct spacing={10}padding={{top:18}}frame={{maxWidth:"infinity"}}>
                        {O?<In action={async()=>{P(null),await e.undoLastFromCompletion(),d(N=>N+1)}}disabled={e.saving}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
                            <Tn frame={{maxWidth:"infinity",height:48}}clipShape={{type:"rect",cornerRadius:18,style:"continuous"}}overlay={<Qn cornerRadius={18}style="continuous"fill="clear"stroke={{shapeStyle:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
                              <Ut/>
                              <Ne font={15}fontWeight="bold"foregroundStyle={r.danger}>
                                {c(t,"workoutUndoLastReturnLog")}
                              </Ne>
                              <Ut/>
                            </Tn>
                          </In>:null}

                        <Mo label={x?c(t,"homeSaving"):c(t,"workoutFinishSave")}tone="accent"enabled={!x}palette={r}onPressed={()=>{Pe(!1)}}/>

                        <In action={()=>{Pe(!0)}}disabled={x}buttonStyle="plain"frame={{maxWidth:"infinity"}}>
                          <Tn spacing={6}frame={{height:40}}>
                            <Ut/>
                            <Ho systemName="square.and.arrow.up"font={15}foregroundStyle={r.accent}/>
                            <Ne font={15}fontWeight="bold"foregroundStyle={r.accent}>
                              {c(t,"sharePosterCreate")}
                            </Ne>
                            <Ut/>
                          </Tn>
                        </In>
                      </Ct>
                    </Ct>
                    <Ut/>
                  </Tn>
                </Pt>:<Ct spacing={0}frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
                  {}
                  <Ct spacing={0}allowsHitTesting={xn}>
                  <Jc items={U}setsPerExercise={L}exerciseLabels={$}activeExerciseIndex={E[Dr]?.exerciseIndex??0}viewedFlatIndex={De}restTimer={j?e.restTimer:null}trackWidth={Ve}locale={t}palette={r}reduceMotion={o}onScrubPreview={N=>ee(N)}onScrubEnd={N=>{ee(null),N!==I&&(e.jumpToFlat(N),d(ve=>ve+1))}}/>
                  </Ct>

                  {}
                  <Ut/>
                  {B?<Ar alignment="top"padding={{top:52}}frame={{maxWidth:"infinity",height:ke+76}}background="rgba(0, 0, 0, 0.001)"contentShape={{type:"rect",cornerRadius:0}}allowsHitTesting={xn}simultaneousGesture={Tp({minDistance:10,coordinateSpace:"global"}).onChanged(N=>{let ve=Math.round(N.translation.width),Xe=N.translation.height;Jt===0&&Math.abs(Xe)>Math.abs(ve)||ve!==Jt&&Hn(ve)}).onEnded(N=>{if(Jt===0&&Math.abs(N.translation.height)>Math.abs(N.translation.width))return;let ve=ru(I,N.translation.width,N.velocity?.width??0,ie,E.length);Hn(0),ve!==I&&(HapticFeedback.selection(),e.jumpToFlat(ve),d(Xe=>Xe+1))})}>
                      {iu(De,E.length,!Ke).map(({index:N,d:ve,contentOpacity:Xe})=>{let Nn=E[N],Rt=au(ve,ie,ke),Br=xn&&Ke&&N===I,Wo=o?null:Rc(e.restTimer,N,Date.now()),C=j&&R===N;return<Ar key={`set-${Nn.exerciseIndex}-${Nn.setIndex}`}offset={{x:Rt.offsetX,y:Rt.offsetY}}scaleEffect={Rt.scale}rotationEffect={o?0:Rt.rotateZDeg}opacity={Rt.opacity}allowsHitTesting={Br}animation={Ke&&!o?{animation:Animation.spring({response:.32,dampingFraction:.78}),value:De}:void 0}>
                            <Uc width={ie}height={ke}radius={el}status={Nn.status}dimAlpha={Rt.dim}palette={r}>
                              {Xe>0?<Ar frame={{width:ie,height:ke}}opacity={Xe}>
                                {}
                                {Br?It(Nn,ie,ke,!0):jt(N)}

                                {}
                                {C?<Gc restTimer={e.restTimer}cardWidth={ie}cardHeight={ke}palette={r}reduceMotion={o}blurredCardContent={It(Nn,ie,ke,!1)}/>:null}

                                {}
                                {C?<Ct padding={{horizontal:14,bottom:14}}frame={{width:ie,height:ke}}>
                                    <Ut/>
                                    <Vc deadlineMs={e.restTimer.deadlineMs}locale={t}palette={r}onAdjust={F=>{e.adjustRest(F),d(Te=>Te+1)}}onSkip={async()=>{await e.skipRest(),d(F=>F+1)}}/>
                                  </Ct>:null}

                                {}
                                {Wo!=null?<Kc startMs={Wo}/>:null}
                              </Ar>:void 0}
                            </Uc>
                          </Ar>})}
                    </Ar>:null}
                  <Ut/>

                  {}
                  {B?<Ct padding={{horizontal:16,top:8,bottom:16}}frame={{maxWidth:"infinity"}}>
                      <Mo label={wn}tone={Xt}enabled={!e.saving&&!D}palette={r}onPressed={()=>{W()}}/>
                    </Ct>:null}
                </Ct>}
            </Ct>

            {}
            {f?.kind==="menu"&&B?<La title={On(B.action.exerciseName,t)}palette={r}onClose={()=>p(null)}>
                <Ct spacing={4}frame={{maxWidth:"infinity"}}>
                  <Tn spacing={12}padding={{vertical:12}}frame={{maxWidth:"infinity",alignment:"leading"}}onTapGesture={()=>{p(null),s(B.exerciseIndex)}}>
                    <Ho systemName="arrow.left.arrow.right"font={18}foregroundStyle={r.fg}/>
                    <Ne font={16}fontWeight="semibold"foregroundStyle={r.fg}>
                      {c(t,"workoutReplaceExercise")}
                    </Ne>
                  </Tn>

                  <Tn spacing={12}padding={{vertical:12}}frame={{maxWidth:"infinity",alignment:"leading"}}onTapGesture={()=>p({kind:"rest"})}>
                    <Ho systemName="timer"font={18}foregroundStyle={r.fg}/>
                    <Ne font={16}fontWeight="semibold"foregroundStyle={r.fg}>
                      {c(t,"workoutEditRest")}
                    </Ne>
                  </Tn>

                  {B.isDone?<In action={async()=>{await e.undoSet(B.exerciseIndex,B.setIndex),p(null),d(N=>N+1)}}buttonStyle="plain"frame={{maxWidth:"infinity"}}padding={{top:8}}>
                      <Tn frame={{maxWidth:"infinity",height:48}}clipShape={{type:"rect",cornerRadius:18,style:"continuous"}}overlay={<Qn cornerRadius={18}style="continuous"fill="clear"stroke={{shapeStyle:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
                        <Ut/>
                        <Ne font={15}fontWeight="bold"foregroundStyle={r.danger}>
                          {B.isFreeRecord?c(t,"workoutUndoFreeRecord"):c(t,"workoutUndoSet")}
                        </Ne>
                        <Ut/>
                      </Tn>
                    </In>:null}
                </Ct>
              </La>:null}

            {f?.kind==="note"&&B?<La title={c(t,"workoutEditNote")}palette={r}onClose={J}>
                {e.lastError?<Ne font={13}foregroundStyle={r.danger}>{e.lastError}</Ne>:null}
                <Pr title={c(t,"workoutNote")}prompt={c(t,"planNoteHint")}value={B.inputs.noteText}onChanged={N=>{e.updateDraft(B.exerciseIndex,B.setIndex,{noteText:N,noteEdited:!0}),d(ve=>ve+1)}}font={15}foregroundStyle={r.fg}padding={{horizontal:14,vertical:12}}background={r.panel}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}overlay={<Qn cornerRadius={14}style="continuous"fill="clear"stroke={{shapeStyle:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}/>
                <Mo label={c(t,"commonDone")}tone="accent"enabled={!e.saving}palette={r}onPressed={J}/>
              </La>:null}

            {f?.kind==="rest"&&B?<La title={c(t,"workoutEditRest")}palette={r}onClose={()=>p(null)}>
                <Pr title={c(t,"workoutRestSeconds")}prompt="90"value={B.inputs.restText}onChanged={N=>{e.updateDraft(B.exerciseIndex,B.setIndex,{restText:N}),d(ve=>ve+1)}}keyboardType="numberPad"font={16}fontWeight="bold"monospacedDigit={!0}padding={{horizontal:14,vertical:12}}background={r.panel}clipShape={{type:"rect",cornerRadius:14,style:"continuous"}}overlay={<Qn cornerRadius={14}style="continuous"fill="clear"stroke={{shapeStyle:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}/>
                <Tn spacing={8}frame={{maxWidth:"infinity"}}>
                  {Pp.map(N=>{let ve=B.inputs.restText.trim()===String(N);return<In key={N}action={()=>{HapticFeedback.selection(),e.updateDraft(B.exerciseIndex,B.setIndex,{restText:String(N)}),d(Xe=>Xe+1)}}buttonStyle="plain">
                        <Ne font={13}fontWeight="bold"foregroundStyle={ve?r.accent:r.fg}padding={{horizontal:12,vertical:7}}background={ve?r.brightness==="light"?"rgba(216, 111, 50, 0.14)":"rgba(232, 121, 58, 0.18)":r.panel}clipShape={{type:"capsule",style:"continuous"}}overlay={<Qn cornerRadius={999}fill="clear"stroke={{shapeStyle:ve?r.accent:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}>
                          {`${N}${c(t,"workoutUnitSeconds")}`}
                        </Ne>
                      </In>})}
                  <Ut/>
                </Tn>
                <Mo label={c(t,"commonDone")}tone="accent"enabled={!0}palette={r}onPressed={()=>p(null)}/>
              </La>:null}

            {u?<La title={c(t,"workoutReplaceExercise")}palette={r}onClose={()=>{e.saving||l(null)}}>
                <Ne font={17}fontWeight="heavy"foregroundStyle={r.fg}>
                  {On(u.exercise.chineseName||u.exercise.englishName,t)}
                </Ne>

                <Ur options={[{value:"standard",label:c(t,"planRecordModeStandard")},{value:"free",label:c(t,"planRecordModeFree")}]}selected={u.recordMode}onSelect={N=>l({...u,recordMode:N,setsText:String(Gt(N,void 0))})}/>

                <Tn spacing={10}frame={{maxWidth:"infinity"}}>
                  <Ct alignment="leading"spacing={4}frame={{maxWidth:"infinity"}}>
                    <Ne font={12}fontWeight="bold"foregroundStyle={r.muted}>
                      {c(t,"homeSets")}
                    </Ne>
                    <Pr title={c(t,"homeSets")}prompt="3"value={u.setsText}onChanged={N=>l({...u,setsText:N})}keyboardType="numberPad"padding={10}background={r.panel}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}/>
                  </Ct>
                  <Ct alignment="leading"spacing={4}frame={{maxWidth:"infinity"}}>
                    <Ne font={12}fontWeight="bold"foregroundStyle={r.muted}>
                      {c(t,"homeWeightKg")}
                    </Ne>
                    <Pr title={c(t,"homeWeightKg")}prompt="0"value={u.weightText}onChanged={N=>l({...u,weightText:N})}keyboardType="decimalPad"padding={10}background={r.panel}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}/>
                  </Ct>
                </Tn>

                <Tn spacing={10}frame={{maxWidth:"infinity"}}>
                  <Ct alignment="leading"spacing={4}frame={{maxWidth:"infinity"}}>
                    <Ne font={12}fontWeight="bold"foregroundStyle={r.muted}>
                      {u.recordMode==="free"?c(t,"planDuration"):c(t,"homeReps")}
                    </Ne>
                    <Pr title={u.recordMode==="free"?c(t,"planDuration"):c(t,"homeReps")}prompt={u.recordMode==="free"?"0":"10"}value={u.recordMode==="free"?u.durationText:u.repsText}onChanged={N=>u.recordMode==="free"?l({...u,durationText:N}):l({...u,repsText:N})}keyboardType="numberPad"padding={10}background={r.panel}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}/>
                  </Ct>
                  <Ct alignment="leading"spacing={4}frame={{maxWidth:"infinity"}}>
                    <Ne font={12}fontWeight="bold"foregroundStyle={r.muted}>
                      {c(t,"workoutRestSeconds")}
                    </Ne>
                    <Pr title={c(t,"workoutRestSeconds")}prompt="90"value={u.restText}onChanged={N=>l({...u,restText:N})}keyboardType="numberPad"padding={10}background={r.panel}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}/>
                  </Ct>
                </Tn>

                <Pr title={c(t,"workoutNote")}prompt={c(t,"planNoteHint")}value={u.noteText}onChanged={N=>l({...u,noteText:N})}padding={10}background={r.panel}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}/>

                {e.lastError?<Ne font={13}foregroundStyle={r.danger}>
                    {c(t,"planLocalSaveFailed",{error:e.lastError})}
                  </Ne>:null}
                <Mo label={c(t,"commonDone")}tone="accent"enabled={!e.saving}palette={r}onPressed={async()=>{let N=u,ve=Math.max(1,Math.min(20,parseInt(N.setsText.trim(),10)||Gt(N.recordMode,void 0))),Xe=N.repsText.trim()?Math.max(1,Math.min(50,parseInt(N.repsText.trim(),10)||1)):null,Nn=N.weightText.trim()?Math.max(0,Math.min(9999,parseFloat(N.weightText.trim())||0)):null,Rt=N.durationText.trim()?Math.max(0,Math.min(86400,parseInt(N.durationText.trim(),10)||0)):null,Br=N.restText.trim()?Math.max(0,Math.min(3600,parseInt(N.restText.trim(),10)||0)):null;await e.replaceAction(N.actionIndex,{name:N.exercise.chineseName||N.exercise.englishName,id:N.exercise.id,syncId:N.exercise.syncId,recordMode:N.recordMode,targetSets:ve,targetReps:N.recordMode==="free"?null:Xe,targetWeight:Nn,targetDurationSeconds:N.recordMode==="free"?Rt:null,restSeconds:Br,note:N.noteText})&&l(null),d(C=>C+1)}}/>
              </La>:null}

            {f?.kind==="earlyFinish"?<Ar frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={lu(r)}onTapGesture={()=>p(null)}>
                <Ct alignment="leading"spacing={14}padding={22}frame={{maxWidth:380,alignment:"leading"}}background={r.elevated}clipShape={{type:"rect",cornerRadius:24,style:"continuous"}}overlay={<Qn cornerRadius={24}style="continuous"fill="clear"stroke={{shapeStyle:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}shadow={{color:"rgba(0,0,0,0.24)",radius:24,y:12}}onTapGesture={()=>{}}>
                  <Ne font={19}fontWeight="heavy"foregroundStyle={r.fg}>
                    {c(t,"workoutEndTitle")}
                  </Ne>
                  <Ne font={14}foregroundStyle={r.muted}>
                    {O?c(t,"workoutEndIncomplete"):c(t,"workoutEndEmpty")}
                  </Ne>

                  {O?<Ct alignment="leading"spacing={12}frame={{maxWidth:"infinity"}}>
                      <Si value={h}onChanged={m}onBurst={(N,ve)=>w.trigger(N,ve,He*.45)}barWidth={Math.min(336,oe-84)}horizontalOffset={Math.max(20,(oe-Math.min(380,oe-32))/2+22)}palette={r}locale={t}reduceMotion={o}/>
                      <Pr title={c(t,"workoutPostNote")}prompt={c(t,"workoutPostNoteHint")}value={y}onChanged={b}font={14}foregroundStyle={r.fg}padding={{horizontal:12,vertical:10}}background={r.panel}clipShape={{type:"rect",cornerRadius:12,style:"continuous"}}overlay={<Qn cornerRadius={12}style="continuous"fill="clear"stroke={{shapeStyle:r.border,strokeStyle:{lineWidth:1}}}allowsHitTesting={!1}/>}/>
                    </Ct>:null}

                  <Tn spacing={12}frame={{maxWidth:"infinity"}}padding={{top:4}}>
                    <Ut/>
                    <In action={()=>p(null)}buttonStyle="plain">
                      <Ne font={15}fontWeight="semibold"foregroundStyle={r.muted}padding={{horizontal:12,vertical:8}}>
                        {c(t,"commonCancel")}
                      </Ne>
                    </In>
                    <In action={()=>{p(null),Pe(!1)}}buttonStyle="plain">
                      <Ne font={15}fontWeight="heavy"foregroundStyle={r.danger}padding={{horizontal:12,vertical:8}}>
                        {c(t,"workoutEnd")}
                      </Ne>
                    </In>
                  </Tn>
                </Ct>
              </Ar>:null}

            {}
            <Aa controller={w}/>
          </Ar>}}}
    </Ep>}function Ip({render:e}){let[n,t]=Un(0),[r,o]=Un(null);return e({dragX:n,setDragX:t,scrubPos:r,setScrubPos:o})}var Np=[`CREATE TABLE IF NOT EXISTS local_routines (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    name TEXT NOT NULL,
    total_weeks INTEGER NOT NULL DEFAULT 4,
    days_per_week INTEGER NOT NULL DEFAULT 4,
    archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
    completed_weeks_json TEXT NOT NULL DEFAULT '[]',
    sync_status TEXT NOT NULL DEFAULT 'pending',
    deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,`CREATE TABLE IF NOT EXISTS local_training_days (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    routine_id INTEGER NOT NULL REFERENCES local_routines (id),
    week INTEGER NOT NULL,
    day INTEGER NOT NULL,
    name TEXT NOT NULL,
    actions_json TEXT NOT NULL DEFAULT '[]',
    sync_status TEXT NOT NULL DEFAULT 'pending',
    updated_at INTEGER NOT NULL
  )`,`CREATE TABLE IF NOT EXISTS local_slots (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    day_id INTEGER NOT NULL REFERENCES local_training_days (id),
    "order" INTEGER NOT NULL,
    sync_status TEXT NOT NULL DEFAULT 'pending'
  )`,`CREATE TABLE IF NOT EXISTS local_slot_entries (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    slot_id INTEGER NOT NULL REFERENCES local_slots (id),
    exercise_name TEXT NOT NULL,
    exercise_id INTEGER NULL,
    target_sets INTEGER NOT NULL DEFAULT 3,
    target_reps INTEGER NULL,
    target_weight REAL NULL,
    record_mode TEXT NOT NULL DEFAULT 'standard',
    sync_status TEXT NOT NULL DEFAULT 'pending'
  )`,`CREATE TABLE IF NOT EXISTS local_workout_sessions (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    routine_id INTEGER NOT NULL REFERENCES local_routines (id),
    day_id INTEGER NULL REFERENCES local_training_days (id),
    routine_name_snapshot TEXT NOT NULL DEFAULT '',
    routine_sync_id_snapshot TEXT NOT NULL DEFAULT '',
    day_name_snapshot TEXT NOT NULL DEFAULT '',
    day_week_snapshot INTEGER NULL,
    day_index_snapshot INTEGER NULL,
    day_sync_id_snapshot TEXT NOT NULL DEFAULT '',
    actions_snapshot_json TEXT NOT NULL DEFAULT '[]',
    actions_customized INTEGER NOT NULL DEFAULT 0 CHECK (actions_customized IN (0, 1)),
    started_at INTEGER NOT NULL,
    ended_at INTEGER NULL,
    note TEXT NOT NULL DEFAULT '',
    mood TEXT NOT NULL DEFAULT '',
    sync_status TEXT NOT NULL DEFAULT 'pending',
    updated_at INTEGER NOT NULL
  )`,`CREATE TABLE IF NOT EXISTS local_workout_logs (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    session_id INTEGER NOT NULL REFERENCES local_workout_sessions (id),
    routine_id INTEGER NOT NULL REFERENCES local_routines (id),
    day_id INTEGER NULL REFERENCES local_training_days (id),
    exercise_name TEXT NOT NULL,
    action_index INTEGER NOT NULL DEFAULT -1,
    set_index INTEGER NOT NULL,
    weight REAL NOT NULL DEFAULT 0,
    reps INTEGER NOT NULL DEFAULT 0,
    rir REAL NULL,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    actual_weight REAL NULL,
    actual_reps INTEGER NULL,
    actual_duration_seconds INTEGER NULL,
    rest_seconds INTEGER NULL,
    has_actual_values INTEGER NOT NULL DEFAULT 0 CHECK (has_actual_values IN (0, 1)),
    record_mode TEXT NOT NULL DEFAULT 'standard',
    note TEXT NOT NULL DEFAULT '',
    note_edited INTEGER NOT NULL DEFAULT 0 CHECK (note_edited IN (0, 1)),
    sync_status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL
  )`,`CREATE TABLE IF NOT EXISTS local_workout_set_drafts (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES local_workout_sessions (id),
    action_index INTEGER NOT NULL,
    set_index INTEGER NOT NULL,
    weight_text TEXT NOT NULL DEFAULT '',
    reps_text TEXT NOT NULL DEFAULT '',
    duration_text TEXT NOT NULL DEFAULT '',
    rest_text TEXT NOT NULL DEFAULT '',
    note_text TEXT NOT NULL DEFAULT '',
    note_edited INTEGER NOT NULL DEFAULT 0 CHECK (note_edited IN (0, 1)),
    updated_at INTEGER NOT NULL,
    UNIQUE (session_id, action_index, set_index)
  )`,`CREATE TABLE IF NOT EXISTS local_sync_queue (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    event_id TEXT NOT NULL DEFAULT '',
    device_id TEXT NOT NULL DEFAULT '',
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    entity_sync_id TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    payload TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    server_seq INTEGER NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`],Rp=["CREATE INDEX IF NOT EXISTS idx_training_days_routine ON local_training_days (routine_id, week, day)","CREATE INDEX IF NOT EXISTS idx_workout_sessions_started ON local_workout_sessions (started_at)","CREATE INDEX IF NOT EXISTS idx_workout_logs_session ON local_workout_logs (session_id, action_index, set_index)","CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON local_sync_queue (status, id)"],Mp=[`CREATE TABLE IF NOT EXISTS custom_exercises (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    chinese_name TEXT NOT NULL,
    english_name TEXT NOT NULL DEFAULT '',
    body_part TEXT NOT NULL,
    equipment TEXT NOT NULL,
    primary_muscles TEXT NOT NULL,
    description TEXT NOT NULL,
    image_paths_json TEXT NOT NULL DEFAULT '[]',
    is_custom INTEGER NOT NULL DEFAULT 1 CHECK (is_custom IN (0, 1)),
    sync_status TEXT NOT NULL DEFAULT 'pending',
    deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,`CREATE TABLE IF NOT EXISTS custom_exercise_images (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    exercise_id INTEGER NOT NULL REFERENCES custom_exercises (id),
    path TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    caption TEXT NULL,
    created_at INTEGER NOT NULL
  )`],Lp=["CREATE INDEX IF NOT EXISTS idx_custom_exercises_sync_id ON custom_exercises (sync_id)","CREATE INDEX IF NOT EXISTS idx_custom_exercise_images_ex ON custom_exercise_images (exercise_id, sort_order)"],tl="lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))";async function Hp(e,n){return(await e.fetchAll("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",[n])).length>0}async function nl(e,n,t){return(await e.fetchAll(`PRAGMA table_info(${n})`)).some(o=>o.name===t)}async function Re(e,n,t,r){await nl(e,n,t)||await e.execute(`ALTER TABLE ${n} ADD COLUMN ${t} ${r}`)}async function Su(e){let n=await e.schemaVersion();for(let t of Np)await e.execute(t);n>0&&await Op(e);for(let t of Rp)await e.execute(t);n<11&&await e.execute("PRAGMA user_version = 11")}async function Op(e){await Re(e,"local_slot_entries","target_weight","REAL NULL"),await Re(e,"local_slot_entries","record_mode","TEXT NOT NULL DEFAULT 'standard'"),await Re(e,"local_workout_logs","record_mode","TEXT NOT NULL DEFAULT 'standard'"),await Re(e,"local_workout_logs","actual_weight","REAL NULL"),await Re(e,"local_workout_logs","actual_reps","INTEGER NULL"),await Re(e,"local_workout_logs","actual_duration_seconds","INTEGER NULL"),await Re(e,"local_workout_logs","rest_seconds","INTEGER NULL"),await Re(e,"local_workout_logs","has_actual_values","INTEGER NOT NULL DEFAULT 0 CHECK (has_actual_values IN (0, 1))"),await Re(e,"local_workout_sessions","note","TEXT NOT NULL DEFAULT ''"),await Re(e,"local_workout_logs","note","TEXT NOT NULL DEFAULT ''"),await nl(e,"local_workout_logs","note_edited")||(await e.execute("ALTER TABLE local_workout_logs ADD COLUMN note_edited INTEGER NOT NULL DEFAULT 0 CHECK (note_edited IN (0, 1))"),await e.execute("UPDATE local_workout_logs SET note_edited = 1 WHERE TRIM(note) <> ''")),await Re(e,"local_workout_sessions","actions_snapshot_json","TEXT NOT NULL DEFAULT '[]'"),await Re(e,"local_workout_sessions","actions_customized","INTEGER NOT NULL DEFAULT 0 CHECK (actions_customized IN (0, 1))"),await Re(e,"local_workout_logs","action_index","INTEGER NOT NULL DEFAULT -1"),await Hp(e,"local_workout_set_drafts")&&(await nl(e,"local_workout_set_drafts","note_edited")||(await e.execute("ALTER TABLE local_workout_set_drafts ADD COLUMN note_edited INTEGER NOT NULL DEFAULT 0 CHECK (note_edited IN (0, 1))"),await e.execute("UPDATE local_workout_set_drafts SET note_edited = 1 WHERE TRIM(note_text) <> ''"))),await Re(e,"local_workout_sessions","routine_name_snapshot","TEXT NOT NULL DEFAULT ''"),await Re(e,"local_workout_sessions","routine_sync_id_snapshot","TEXT NOT NULL DEFAULT ''"),await Re(e,"local_workout_sessions","day_name_snapshot","TEXT NOT NULL DEFAULT ''"),await Re(e,"local_workout_sessions","day_week_snapshot","INTEGER NULL"),await Re(e,"local_workout_sessions","day_index_snapshot","INTEGER NULL"),await Re(e,"local_workout_sessions","day_sync_id_snapshot","TEXT NOT NULL DEFAULT ''"),await Re(e,"local_routines","archived","INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1))"),await Re(e,"local_routines","completed_weeks_json","TEXT NOT NULL DEFAULT '[]'"),await Re(e,"local_workout_sessions","mood","TEXT NOT NULL DEFAULT ''");for(let n of["local_routines","local_training_days","local_slots","local_slot_entries","local_workout_sessions","local_workout_logs"])await Re(e,n,"sync_id","TEXT NOT NULL DEFAULT ''"),await e.execute(`UPDATE ${n} SET sync_id = ${tl} WHERE sync_id IS NULL OR sync_id = ''`);await Re(e,"local_sync_queue","event_id","TEXT NOT NULL DEFAULT ''"),await Re(e,"local_sync_queue","device_id","TEXT NOT NULL DEFAULT ''"),await Re(e,"local_sync_queue","entity_sync_id","TEXT NOT NULL DEFAULT ''"),await Re(e,"local_sync_queue","server_seq","INTEGER NULL"),await e.execute(`UPDATE local_sync_queue SET event_id = ${tl} WHERE event_id IS NULL OR event_id = ''`),await e.execute("UPDATE local_sync_queue SET device_id = 'legacy-' || lower(hex(randomblob(16))) WHERE device_id IS NULL OR device_id = ''"),await e.execute(`UPDATE local_sync_queue SET entity_sync_id = entity_type || ':' || (SELECT sync_id FROM local_routines WHERE local_routines.id = local_sync_queue.entity_id)
     WHERE (entity_sync_id IS NULL OR entity_sync_id = '') AND entity_type = 'routine'
     AND EXISTS (SELECT 1 FROM local_routines WHERE local_routines.id = local_sync_queue.entity_id)`),await e.execute(`UPDATE local_sync_queue SET entity_sync_id = entity_type || ':' || (SELECT sync_id FROM local_workout_sessions WHERE local_workout_sessions.id = local_sync_queue.entity_id)
     WHERE (entity_sync_id IS NULL OR entity_sync_id = '') AND entity_type = 'workout_session'
     AND EXISTS (SELECT 1 FROM local_workout_sessions WHERE local_workout_sessions.id = local_sync_queue.entity_id)`),await e.execute(`UPDATE local_sync_queue SET entity_sync_id = entity_type || ':' || (SELECT sync_id FROM local_workout_logs WHERE local_workout_logs.id = local_sync_queue.entity_id)
     WHERE (entity_sync_id IS NULL OR entity_sync_id = '') AND entity_type = 'workout_log'
     AND EXISTS (SELECT 1 FROM local_workout_logs WHERE local_workout_logs.id = local_sync_queue.entity_id)`),await e.execute("UPDATE local_sync_queue SET status = 'synced' WHERE entity_sync_id IS NULL OR entity_sync_id = ''")}async function bu(e){let n=await e.schemaVersion();for(let t of Mp)await e.execute(t);await Re(e,"custom_exercises","sync_id","TEXT NOT NULL DEFAULT ''"),await e.execute(`UPDATE custom_exercises SET sync_id = ${tl} WHERE sync_id IS NULL OR sync_id = ''`);for(let t of Lp)await e.execute(t);n<2&&await e.execute("PRAGMA user_version = 2")}var vu="yours-backup",ku=1,Sr="local_training.sqlite",Or="custom_exercises.sqlite",Tu="pending-restore.json";function Q(e,...n){let t=e.replace(/\/+$/,"");for(let r of n){let o=r.replace(/^\/+|\/+$/g,"");o&&(t=`${t}/${o}`)}return t}async function Wp(e,n,t=2){return{format:vu,formatVersion:ku,createdAt:n,app:"Yours-Scripting",protocolVersion:t,files:e}}async function wu(e,n){let t=[],r=Q(n,"manifest.json");if(!await e.exists(r))return{valid:!1,errors:["缺少 manifest.json"],manifest:null,dbFiles:[],imageFiles:[]};let o=null;try{o=JSON.parse(await e.readText(r))}catch{return{valid:!1,errors:["manifest.json 无法解析"],manifest:null,dbFiles:[],imageFiles:[]}}(o.format!==vu||o.formatVersion!==ku)&&t.push(`不支持的备份格式或版本: ${o.format} v${o.formatVersion}`);let i=Q(n,"databases"),a=await e.exists(i)?await e.listDir(i):[];a.includes(Sr)||t.push(`缺少 ${Sr}`),a.includes(Or)||t.push(`缺少 ${Or}`);for(let s of o.files??[]){let u=Q(n,s.path);if(!await e.exists(u)){t.push(`清单文件缺失: ${s.path}`);continue}let l=await e.readBytes(u),f=s.bytes??s.length;if(f!=null&&l.length!==f){t.push(`文件大小不匹配: ${s.path}`);continue}s.sha256&&(await e.sha256(l)).toLowerCase()!==s.sha256.toLowerCase()&&t.push(`SHA-256 校验失败: ${s.path}`)}let d=Q(n,"images/exercises"),g=await e.exists(d)?await e.listDir(d):[];return{valid:t.length===0,errors:t,manifest:o,dbFiles:a,imageFiles:g}}async function Oi(e){let{fs:n,dataDir:t,tempDir:r,outputZipPath:o,store:i,vacuumSnapshot:a}=e,d=e.protocolVersion??2,g=new Date().toISOString(),s=Q(r,`yours-backup-${Date.now()}`),u=Q(s,"databases"),l=Q(s,"images/exercises"),f=Q(s,"settings");await n.mkdir(u),await n.mkdir(l),await n.mkdir(f);let p=[],h=async(D,T)=>{let S=await n.readBytes(T),w=await n.sha256(S);p.push({path:D,bytes:S.length,length:S.length,sha256:w})};for(let D of[Sr,Or]){let T=Q(u,D);if(a)await a(D,T);else{let S=Q(t,D);await n.exists(S)&&await n.writeBytes(T,await n.readBytes(S))}await n.exists(T)&&await h(`databases/${D}`,T)}let m=Q(t,"images/exercises");if(await n.exists(m))for(let D of await n.listDir(m)){let T=Q(m,D),S=Q(l,D);await n.writeBytes(S,await n.readBytes(T)),await h(`images/exercises/${D}`,S)}let y=JSON.stringify(zd(i),null,2),b=Q(f,"app_settings.json");await n.writeText(b,y),await h("settings/app_settings.json",b);let x=JSON.stringify(Qd(i,g,d),null,2),A=Q(f,"sync_settings.json");await n.writeText(A,x),await h("settings/sync_settings.json",A);let v=await Wp(p,g,d);await n.writeText(Q(s,"manifest.json"),JSON.stringify(v,null,2)),await n.exists(o)&&await n.remove(o),await n.zip(s,o),await n.remove(s),i.set(z.lastBackupAt,g);let P=g.slice(0,10);return i.set(z.lastBackupDateKey,P),{zipPath:o,fileCount:p.length+1,createdAt:g,manifest:v}}var xu="local.yours.activeFolder";function Ha(e,n){let t=n.get(xu);return t&&/^restore-\d+$/.test(t)?Q(e,t):e}async function Eu(e,n,t,r,o,i){let a=Date.now();for(;await e.exists(Q(n,`restore-${a}`));)a++;let d=`restore-${a}`,g=Q(n,d);await e.mkdir(g);let s=await Fp(e,g,g,r);if(!s.staged)throw new Error(s.errors.join("; "));let u=new Map,l=await rl(e,g,t,{...o,set:(f,p)=>{u.set(f,p)}});if(!l.applied)throw new Error(l.error||"Restore failed");if(await i(g),o.set(xu,d),Ha(n,o)!==g)throw new Error("Unable to activate backup");for(let[f,p]of u)o.set(f,p)}async function Fp(e,n,t,r){let o=Q(t,`yours-restore-verify-${Date.now()}`);await e.mkdir(o);try{await e.unzip(r,o);let i=await wu(e,o);if(!i.valid)return{staged:!1,errors:i.errors};let a=Q(n,"staged-restore.zip");return await e.writeBytes(a,await e.readBytes(r)),await e.writeText(Q(n,Tu),JSON.stringify({stagedZip:a,stagedAt:new Date().toISOString(),backupCreatedAt:i.manifest?.createdAt??null})),{staged:!0,errors:[]}}finally{await e.exists(o)&&await e.remove(o)}}async function rl(e,n,t,r){let o=Q(n,Tu);if(!await e.exists(o))return{applied:!1,restoredFiles:0};let i=Q(n,"staged-restore.zip");try{let g=JSON.parse(await e.readText(o));g.stagedZip&&(i=g.stagedZip)}catch{}if(!await e.exists(i))return await e.remove(o),{applied:!1,restoredFiles:0,error:"暂存恢复包不存在"};let a=Q(t,`yours-restore-apply-${Date.now()}`),d=Q(t,`yours-restore-safety-${Date.now()}`);await e.mkdir(a),await e.mkdir(d);try{await e.unzip(i,a);let g=await wu(e,a);if(!g.valid)return await e.remove(o),{applied:!1,restoredFiles:0,error:g.errors.join("; ")};for(let f of[Sr,Or])for(let p of["","-wal","-shm"]){let h=Q(n,f+p);await e.exists(h)&&await e.writeBytes(Q(d,f+p),await e.readBytes(h))}for(let f of[Sr,Or])for(let p of["","-wal","-shm"]){let h=Q(n,f+p);await e.exists(h)&&await e.remove(h)}let s=0;for(let f of g.dbFiles){let p=Q(a,"databases",f),h=Q(n,f);await e.writeBytes(h,await e.readBytes(p)),s+=1}let u=Q(n,"images/exercises");await e.mkdir(u);for(let f of g.imageFiles)await e.writeBytes(Q(u,f),await e.readBytes(Q(a,"images/exercises",f))),s+=1;let l=Q(a,"settings/app_settings.json");if(await e.exists(l)){let f=JSON.parse(await e.readText(l)),p=f.sharedPreferences,h=f.themeMode??p?.yours_theme_mode,m=f.locale??p?.yours_locale,y=f.volumeRange??p?.["profile.volumeRange"]??p?.["flutter.profile.volumeRange"],b=p?.["home.widgets.calendar"]??p?.["flutter.home.widgets.calendar"];if(h&&r.set(z.themeMode,h),m&&r.set(z.locale,m),y&&r.set(z.volumeRange,y),typeof b=="boolean"&&r.set(z.homeShowCalendar,b),f.extra)for(let[x,A]of Object.entries(f.extra))Ws(x)&&r.set(x,A)}return await e.remove(o),await e.remove(i),{applied:!0,restoredFiles:s}}catch(g){for(let s of[Sr,Or])for(let u of["","-wal","-shm"]){let l=Q(d,s+u);await e.exists(l)&&await e.writeBytes(Q(n,s+u),await e.readBytes(l))}return{applied:!1,restoredFiles:0,error:g instanceof Error?g.message:String(g)}}finally{await e.exists(a)&&await e.remove(a),await e.exists(d)&&await e.remove(d)}}function Oa(){let e=FileManager.appGroupDocumentsDirectory||FileManager.documentsDirectory,n=Q(e,"Yours");return FileManager.existsSync(n)||FileManager.createDirectorySync(n,!0),n}function Pu(){let e=Q(FileManager.temporaryDirectory,"Yours");return FileManager.existsSync(e)||FileManager.createDirectorySync(e,!0),e}function ol(){return{get(e){return Storage.get(e)},set:(e,n)=>Storage.set(e,n),remove:e=>Storage.remove(e),keys:()=>Storage.keys()}}async function Wa(){return await Keychain.get(z.keychainToken)??""}async function Du(e){let n=e.trim();n&&await Keychain.set(z.keychainToken,n)}async function Bu(){try{Keychain.remove(z.keychainToken)}catch{}}function Fa(){try{if(!FileManager.isiCloudEnabled)return{available:!1,state:"signedOut",dirPath:null};let e=FileManager.iCloudDocumentsDirectory;return e?{available:!0,state:"available",dirPath:Q(e,"Yours/backups")}:{available:!1,state:"unavailable",dirPath:null}}catch{return{available:!1,state:"unavailable",dirPath:null}}}function Cu(e){let n=Data.fromArrayBuffer(e.buffer.slice(e.byteOffset,e.byteOffset+e.byteLength));if(!n)throw new Error("Failed to convert Uint8Array to Data");return n}function zp(e){return e.toUint8Array()??new Uint8Array}function Iu(){return{exists:e=>FileManager.exists(e),readText:e=>FileManager.readAsString(e),writeText:(e,n)=>FileManager.writeAsString(e,n),async readBytes(e){let n=await FileManager.readAsData(e);return zp(n)},async writeBytes(e,n){await FileManager.writeAsData(e,Cu(n))},listDir:e=>FileManager.readDirectory(e),mkdir:e=>FileManager.createDirectory(e,!0),remove:e=>FileManager.remove(e),zip:(e,n)=>FileManager.zip(e,n,!1),unzip:(e,n)=>FileManager.unzip(e,n),async sha256(e){return Crypto.sha256(Cu(e)).toHexString()}}}function Nu(){return{exists:e=>FileManager.exists(e),readText:e=>FileManager.readAsString(e),writeText:(e,n)=>FileManager.writeAsString(e,n),listDir:e=>FileManager.readDirectory(e),mkdir:e=>FileManager.createDirectory(e,!0),move:(e,n)=>FileManager.rename(e,n)}}async function il(e){let n=Q(e,Sr),t=Q(e,Or),r=SQLite.open(n),o=SQLite.open(t),i=Ga(r),a=Ga(o);return await Su(i),await bu(a),{trainingDb:i,exerciseDb:a}}var Qp=2,Up=300*1e3,Yp="/api/yours-sync/status",Ru="/api/yours-sync/events";function Qa(){let e=t=>t.trim().replace(/\/+$/,""),n=t=>t.trim()?{Authorization:`Bearer ${t.trim()}`}:{};return{async getStatus(t,r){let o=await fetch(`${e(t)}${Yp}`,{method:"GET",headers:{...n(r),Accept:"application/json"}});if(!o.ok)throw new Error(`Status HTTP ${o.status}`);let i=await o.json();return{protocolVersion:Number(i.protocolVersion??2),latestSeq:Number(i.latestSeq??i.cursor??0),hasBackup:!!(i.hasBackup??i.latestBackup??!1)}},async postEvents(t,r,o){let i=await fetch(`${e(t)}${Ru}`,{method:"POST",headers:{...n(r),"Content-Type":"application/json; charset=utf-8",Accept:"application/json"},body:JSON.stringify({schemaVersion:Qp,client:"yours",createdAt:new Date().toISOString(),events:o})});if(!i.ok)throw new Error(`Push events HTTP ${i.status}`);try{let a=await i.json();return{acceptedSeq:a.latestSeq??a.serverSeq}}catch{return{}}},async getEvents(t,r,o,i){let a=`${e(t)}${Ru}?after=${o}&limit=${i}`,d=await fetch(a,{method:"GET",headers:{...n(r),Accept:"application/json"}});if(!d.ok)throw new Error(`Pull events HTTP ${d.status}`);let g=await d.json(),s=Array.isArray(g.events)?g.events:[];return{events:s,hasMore:!!(g.hasMore??s.length>=i)}}}}var za=!1;function Mu(e,n=Date.now()){if(za)return!1;let t=!!e.get(z.serverEnabled),r=String(e.get(z.serverUrl)??"").trim();if(!t||!r)return!1;let o=e.get(z.serverLastSyncAt);if(!o)return!0;let i=Date.parse(o);return Number.isFinite(i)?n-i>=Up:!0}async function al(e){if(za)return{status:"skipped",pushedCount:0,appliedCount:0,cursor:Number(e.store.get(z.serverLastCursor)??0),message:"同步正在进行中"};let n=String(e.store.get(z.serverUrl)??"").trim();if(!n)return{status:"skipped",pushedCount:0,appliedCount:0,cursor:Number(e.store.get(z.serverLastCursor)??0),message:"未配置同步服务器地址"};za=!0;let t=e.nowMs??(()=>Date.now()),r=Jr(e.store),o=Number(e.store.get(z.serverLastCursor)??0),i=0,a=0;try{let d=await e.getToken(),g=await e.transport.getStatus(n,d);if(!await e.trainingRepo.hasAnyVisibleData()&&g.hasBackup)return{status:"needs_initial_restore",pushedCount:0,appliedCount:0,cursor:o,message:"远端已有快照，请先执行初始恢复"};let u=await e.trainingRepo.listPendingSyncEvents(100),l=new Set;if(u.length>0){let h=u.map(y=>{let b=String(y.entity_sync_id??"");b&&l.add(b);let x={};try{x=JSON.parse(String(y.payload??"{}"))}catch{x={}}return{eventId:String(y.event_id??""),deviceId:String(y.device_id??r),entityType:String(y.entity_type??""),entitySyncId:b,action:String(y.action??"upsert"),payload:x}}),m=await e.transport.postEvents(n,d,h);await e.trainingRepo.markSyncEventsSynced(h.map(y=>y.eventId),m.acceptedSeq??null),i=h.length}e.createSafetyBackup&&await e.createSafetyBackup();let f=!0,p=50;for(;f;){let h=await e.transport.getEvents(n,d,o,p);if(h.events.length===0)break;for(let m of h.events){let y=m.deviceId===r,b=l.has(m.entitySyncId);!y&&!b&&(await Xp(m,e.trainingRepo,e.exerciseRepo),a+=1),m.serverSeq>o&&(o=m.serverSeq,e.store.set(z.serverLastCursor,o))}f=h.hasMore}return e.uploadSnapshot&&(i>0||a>0)&&(await e.uploadSnapshot(n,d),e.store.set(z.serverLastBackupAt,new Date(t()).toISOString())),e.store.set(z.serverLastSyncAt,new Date(t()).toISOString()),{status:"synced",pushedCount:i,appliedCount:a,cursor:o,message:`同步完成：上传 ${i}，应用 ${a}`}}catch(d){return{status:"error",pushedCount:i,appliedCount:a,cursor:o,message:d instanceof Error?d.message:String(d)}}finally{za=!1}}async function Xp(e,n,t){let r=e.payload??{},o=String(r.syncId??e.entitySyncId.split(":")[1]??"").trim();if(o){if(e.entityType==="routine"){let i=await n.getRoutineBySyncId(o);if(e.action==="delete"||r.deleted===!0){i&&await n.deleteRoutine(i.id);return}if(i?.deleted)return;await n.saveRoutine({id:i?.id,syncId:o,name:String(r.name??i?.name??"未命名计划"),totalWeeks:Number(r.totalWeeks??i?.totalWeeks??4),daysPerWeek:Number(r.daysPerWeek??i?.daysPerWeek??4),archived:!!(r.archived??i?.archived??!1),completedWeeks:Array.isArray(r.completedWeeks)?r.completedWeeks:i?.completedWeeks??[]});return}if(e.entityType==="custom_exercise"){let i=await t.getBySyncId(o);if(e.action==="delete"||r.deleted===!0){i&&await t.deleteExercise(i.id);return}if(i?.deleted)return;await t.saveExercise({id:i?.id,syncId:o,chineseName:String(r.chineseName??i?.chineseName??""),englishName:String(r.englishName??i?.englishName??""),bodyPart:String(r.bodyPart??i?.bodyPart??"未分类"),equipment:String(r.equipment??i?.equipment??""),primaryMuscles:String(r.primaryMuscles??i?.primaryMuscles??""),description:String(r.description??i?.description??""),isCustom:!0});return}e.entityType==="workout_session"||e.entityType}}var Ua="yours-vault",Ya=1;function jp(e){return e.trim().replace(/[\/\\:*?"<>|]+/g,"-").replace(/\s+/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"")||"item"}async function Lu(e,n,t,r){let o=new Date().toISOString(),i=Q(n,"plans"),a=Q(n,"logs"),d=Q(n,"exercises"),g=Q(n,"inbox"),s=Q(n,"inbox/imported"),u=Q(n,"reports");for(let m of[n,i,a,d,g,s,u])await e.mkdir(m);let l=await t.listRoutines({includeArchived:!0,includeDeleted:!1});for(let m of l){let y=await t.listDaysForRoutine(m.id),b={format:Ua,kind:"plan",schemaVersion:Ya,syncId:m.syncId,name:m.name,totalWeeks:m.totalWeeks,daysPerWeek:m.daysPerWeek,archived:m.archived,completedWeeks:m.completedWeeks,days:y.map(A=>({syncId:A.syncId,week:A.week,day:A.day,name:A.name,actions:A.actions}))},x=`${jp(m.name)}-${m.id}.plan.json`;await e.writeText(Q(i,x),JSON.stringify(b,null,2))}let f=await t.listAllSessionsWithLogs();for(let m of f){let{session:y,logs:b}=m,x=En(y.startedAt),[A,v]=x.split("-"),P=Q(a,A,v);await e.mkdir(P);let D={format:Ua,kind:"workout",schemaVersion:Ya,syncId:y.syncId,routineName:y.routineNameSnapshot,dayName:y.dayNameSnapshot,startedAt:new Date(y.startedAt*1e3).toISOString(),endedAt:y.endedAt?new Date(y.endedAt*1e3).toISOString():null,mood:y.mood,note:y.note,actionsSnapshot:y.actionsSnapshot,logs:b.map(S=>({syncId:S.syncId,exerciseName:S.exerciseName,actionIndex:S.actionIndex,setIndex:S.setIndex,recordMode:S.recordMode,weight:S.weight,reps:S.reps,durationSeconds:S.durationSeconds,restSeconds:S.restSeconds,note:S.note}))},T=`${x}-session-${y.id}.workout.json`;await e.writeText(Q(P,T),JSON.stringify(D,null,2))}let p=await r.listExercises({includeDeleted:!1});await e.writeText(Q(d,"custom-exercises.json"),JSON.stringify({format:Ua,kind:"exercises",schemaVersion:Ya,exportedAt:o,exercises:p},null,2));let h=Q(g,"README.txt");return await e.exists(h)||await e.writeText(h,`将 *.exercise.json 和 *.plan.json 放入此目录，然后在「有思 Yours」中点击导入。
导入顺序：先动作，后计划。成功导入的文件会自动移入 imported/。
`),await e.writeText(Q(n,"manifest.json"),JSON.stringify({format:Ua,version:Ya,exportedAt:o,counts:{plans:l.length,workouts:f.length,exercises:p.length},directories:{plans:"plans",logs:"logs",exercises:"exercises",inbox:"inbox",reports:"reports"}},null,2)),{vaultDir:n,planCount:l.length,workoutCount:f.length,exerciseCount:p.length,exportedAt:o}}async function Hu(e,n,t,r){let o=Q(n,"inbox"),i=Q(n,"inbox/imported");await e.mkdir(i);let a={importedPlans:0,importedExercises:0,importedFiles:[],fileResults:[]};if(!await e.exists(o))return a;let d=(await e.listDir(o)).sort(),g=d.filter(f=>f.endsWith(".exercise.json")),s=d.filter(f=>f.endsWith(".plan.json"));for(let f of g){let p=Q(o,f);try{let h=JSON.parse(await e.readText(p)),m=Array.isArray(h.exercises)?h.exercises:[h];for(let y of m){let b=String(y.chineseName??y.name??"").trim();if(!b)throw new Error("缺少动作名称 chineseName/name");await r.saveExercise({syncId:typeof y.syncId=="string"?y.syncId:void 0,chineseName:b,englishName:typeof y.englishName=="string"?y.englishName:"",bodyPart:typeof y.bodyPart=="string"?y.bodyPart:"未分类",equipment:typeof y.equipment=="string"?y.equipment:"",primaryMuscles:typeof y.primaryMuscles=="string"?y.primaryMuscles:"",description:typeof y.description=="string"?y.description:"",isCustom:!0}),a.importedExercises+=1}await e.move(p,Q(i,f)),a.importedFiles.push(f),a.fileResults.push({fileName:f,type:"exercise",status:"imported",message:"动作已导入",missingExercises:[]})}catch(h){a.fileResults.push({fileName:f,type:"exercise",status:"failed",message:h instanceof Error?h.message:String(h),missingExercises:[]})}}let u=await r.listExercises(),l=new Set;for(let f of u)f.chineseName&&l.add(f.chineseName.trim().toLowerCase()),f.englishName&&l.add(f.englishName.trim().toLowerCase());for(let f of s){let p=Q(o,f);try{let h=JSON.parse(await e.readText(p)),m=String(h.name??"").trim();if(!m)throw new Error("缺少计划名称 name");let y=[];for(let x of h.days??[])for(let A of x.actions??[]){let v=String(A.exerciseName??"").trim();v&&u.length>0&&!l.has(v.toLowerCase())&&(y.includes(v)||y.push(v))}if(y.length>0){a.fileResults.push({fileName:f,type:"plan",status:"failed",message:`缺少动作: ${y.join("、")}`,missingExercises:y});continue}let b;if(h.syncId){let x=await t.getRoutineBySyncId(h.syncId);x&&(b=x.id)}if(b==null){let A=(await t.listRoutines({includeArchived:!0})).filter(v=>v.name.trim().toLowerCase()===m.toLowerCase());if(A.length>1)throw new Error(`存在多个同名计划「${m}」，请提供 syncId 以避免歧义`);A.length===1&&(b=A[0].id)}await t.saveRoutine({id:b,syncId:h.syncId,name:m,totalWeeks:h.totalWeeks??4,daysPerWeek:h.daysPerWeek??4,archived:h.archived??!1,completedWeeks:h.completedWeeks??[],days:h.days??[]}),a.importedPlans+=1,await e.move(p,Q(i,f)),a.importedFiles.push(f),a.fileResults.push({fileName:f,type:"plan",status:"imported",message:"计划已导入",missingExercises:[]})}catch(h){a.fileResults.push({fileName:f,type:"plan",status:"failed",message:h instanceof Error?h.message:String(h),missingExercises:[]})}}return a}function Yn(e,n){return`${e}:${n}`}function Wr(e){return e==null||!Number.isFinite(e)?"":(Number.isInteger(e),String(e))}function Ou(e){let n=e.trim();if(!n)return null;let t=Number(n);return Number.isFinite(t)?t:null}function sl(e){let n=Ou(e);return n==null?null:Math.round(n)}var Xa=class{repo;nowMs;onRestOvertimeHaptic;onChange;session=null;actions=[];logs=[];drafts=new Map;flatSets=[];exerciseIndex=0;setIndex=1;finished=!1;saving=!1;lastError=null;freeStarts=new Map;expectedFlatState=null;restTimer=Fn();constructor(n){this.repo=n.repo,this.nowMs=n.nowMs??(()=>Date.now()),this.onRestOvertimeHaptic=n.onRestOvertimeHaptic,this.onChange=n.onChange}emit(){this.onChange?.()}load(n,t,r){this.freeStarts.clear(),this.session=n,this.actions=n.actionsSnapshot.map(i=>({...i})),this.logs=[...t],this.drafts=new Map;for(let i of r)this.drafts.set(Yn(i.actionIndex,i.setIndex),{...i});this.flatSets=$s(this.actions),this.restTimer=Fn(),this.lastError=null;let o=Lo(this.flatSets,this.logs,-1);if(this.flatSets.length===0)this.finished=!0,this.expectedFlatState=null,this.exerciseIndex=0,this.setIndex=1;else if(o==null){this.finished=!0,this.expectedFlatState=null;let i=this.flatSets[this.flatSets.length-1];this.exerciseIndex=i.exerciseIndex,this.setIndex=i.setIndex}else{this.finished=!1,this.expectedFlatState=o;let i=this.flatSets[o];this.exerciseIndex=i.exerciseIndex,this.setIndex=i.setIndex}this.emit()}clear(){this.session=null,this.actions=[],this.logs=[],this.drafts.clear(),this.flatSets=[],this.exerciseIndex=0,this.setIndex=1,this.finished=!1,this.expectedFlatState=null,this.restTimer=Fn(),this.lastError=null,this.emit()}get flatIndex(){return Li(this.flatSets,this.exerciseIndex,this.setIndex)}get expectedFlat(){return $c(this.flatSets,this.logs,this.expectedFlatState,this.restTimer.active?this.restTimer.targetFlat:null)}get isActive(){return this.session!=null&&this.session.endedAt==null}get currentAction(){return this.actions[this.exerciseIndex]??null}get savedLogForCurrent(){return this.getSavedLog(this.exerciseIndex,this.setIndex)}getSavedLog(n,t){for(let r=this.logs.length-1;r>=0;r--){let o=this.logs[r];if(o.actionIndex===n&&o.setIndex===t)return o}return null}resolveInputs(n,t){let r=this.actions[n],o=this.drafts.get(Yn(n,t)),i=this.getSavedLog(n,t),a=$e(r?.recordMode)==="free",d=o!=null?o.weightText:i!=null?Wr(i.hasActualValues?i.actualWeight:i.weight):Wr(r?.targetWeight),g=o!=null?o.repsText:i!=null?Wr(i.hasActualValues?i.actualReps:i.reps):a?"":Wr(r?.targetReps),s=o!=null?o.durationText:i!=null?Wr(i.hasActualValues?i.actualDurationSeconds:i.durationSeconds):a?Wr(r?.targetDurationSeconds??0):"",u=o!=null?o.restText:i?.restSeconds!=null?Wr(i.restSeconds):Wr(r?.restSeconds),l=o!=null?o.noteText:i!=null?i.note:"",f=o!=null?o.noteEdited:i!=null?i.noteEdited:!1;return{weightText:d,repsText:g,durationText:s,restText:u,noteText:l,noteEdited:f}}getCardViewModels(){let n=this.expectedFlat;return this.flatSets.map((t,r)=>{let o=this.actions[t.exerciseIndex],i=eu(this.flatSets,this.logs,r,n),a=$e(o.recordMode)==="free";return{flatIndex:r,exerciseIndex:t.exerciseIndex,setIndex:t.setIndex,targetSets:Gt(o.recordMode,o.targetSets),action:o,status:i,isDone:i==="done",isFreeRecord:a,inputs:this.resolveInputs(t.exerciseIndex,t.setIndex),savedLog:this.getSavedLog(t.exerciseIndex,t.setIndex)}})}jumpToFlat(n){if(this.flatSets.length===0||n<0||n>=this.flatSets.length)return!1;let t=this.flatSets[n];return this.finished=!1,this.exerciseIndex=t.exerciseIndex,this.setIndex=t.setIndex,this.emit(),!0}freeSeconds(n,t){let r=this.freeStarts.get(Yn(n,t));return r==null?null:Math.max(0,Math.floor((this.nowMs()-r)/1e3))}startFreeClock(n,t){!this.isActive||this.saving||this.exerciseIndex!==n||this.setIndex!==t||this.actions[n]?.recordMode!=="free"||this.getSavedLog(n,t)||this.freeSeconds(n,t)!=null||(this.freeStarts.set(Yn(n,t),this.nowMs()),this.emit())}async stopFreeClock(n,t){let r=this.freeSeconds(n,t);if(!(r==null||this.saving))try{await this.updateDraft(n,t,{durationText:String(r)})}catch(o){this.lastError=String(o),this.emit()}}noteWrites=Promise.resolve();async saveNote(n,t){if(!this.isActive||this.saving)return!1;this.saving=!0,this.lastError=null,this.emit();try{await this.noteWrites;let r=this.drafts.get(Yn(n,t));if(!r)return!0;let o=this.getSavedLog(n,t);return o&&(r.noteText!==o.note||r.noteEdited!==o.noteEdited)?await this.repo.saveCompletedNote(o,r):await this.repo.upsertSetDraft(r),!0}catch(r){return this.lastError=r instanceof Error?r.message:String(r),!1}finally{this.saving=!1,this.emit()}}async updateDraft(n,t,r){if(!this.session)return;let o=this.resolveInputs(n,t),i={sessionId:this.session.id,actionIndex:n,setIndex:t,weightText:r.weightText!==void 0?r.weightText:o.weightText,repsText:r.repsText!==void 0?r.repsText:o.repsText,durationText:r.durationText!==void 0?r.durationText:o.durationText,restText:r.restText!==void 0?r.restText:o.restText,noteText:r.noteText!==void 0?r.noteText:o.noteText,noteEdited:r.noteEdited!==void 0?r.noteEdited:o.noteEdited,updatedAt:Math.floor(this.nowMs()/1e3)};if(r.durationText!==void 0&&this.freeStarts.delete(Yn(n,t)),this.drafts.set(Yn(n,t),i),this.emit(),r.noteText===void 0){await this.repo.upsertSetDraft(i);return}this.noteWrites=this.noteWrites.then(async()=>{this.drafts.get(Yn(n,t))===i&&await this.repo.upsertSetDraft(i)}).catch(a=>{this.lastError=a instanceof Error?a.message:String(a),this.emit()}),await this.noteWrites}async submitSet(n,t,r){if(!this.session||this.saving)return{ok:!1,isUpdate:!1,targetFlat:null,finishedNow:!1};let o=this.actions[n];if(!o)return{ok:!1,isUpdate:!1,targetFlat:null,finishedNow:!1};let a=this.getSavedLog(n,t)!=null,g={...this.resolveInputs(n,t),...r},s=$e(o.recordMode),u=this.freeSeconds(n,t);u!=null&&r?.durationText===void 0&&(g.durationText=String(u));let l=Ou(g.weightText),f=s==="free"?null:sl(g.repsText),p=s==="free"?sl(g.durationText):null,h=sl(g.restText)??o.restSeconds??null,m=l??0,y=s==="free"?0:f??0,b=s==="free"?p??0:0,x=Li(this.flatSets,n,t);this.saving=!0,this.lastError=null,this.emit();try{let A=this.restTimer,v=!a&&A.active&&A.adjusted?this.logs.find(S=>S.id===A.sourceLogId):void 0,P=await this.repo.saveSetLog({sessionId:this.session.id,routineId:this.session.routineId,dayId:this.session.dayId,exerciseName:o.exerciseName,actionIndex:n,setIndex:t,recordMode:s,weight:m,reps:y,durationSeconds:b,actualWeight:l,actualReps:f,actualDurationSeconds:p,restSeconds:h,note:g.noteText,noteEdited:g.noteEdited||g.noteText.trim().length>0},v?{logId:v.id,seconds:A.plannedSeconds}:void 0);v&&(v.restSeconds=A.plannedSeconds);let D=this.logs.findIndex(S=>S.actionIndex===n&&S.setIndex===t);if(D>=0?this.logs[D]=P:this.logs.push(P),this.freeStarts.delete(Yn(n,t)),this.drafts.delete(Yn(n,t)),a)return{ok:!0,isUpdate:!0,targetFlat:null,finishedNow:this.finished};let T=Lo(this.flatSets,this.logs,x);return T==null?(this.finished=!0,this.expectedFlatState=null,this.restTimer=Fn(),{ok:!0,isUpdate:!1,targetFlat:null,finishedNow:!0}):(this.finished=!1,this.expectedFlatState=T,h!=null&&h>0?this.restTimer=Mc(this.nowMs(),h,T,P.id):this.restTimer=Fn(),{ok:!0,isUpdate:!1,targetFlat:T,finishedNow:!1})}catch(A){return this.lastError=A instanceof Error?A.message:String(A),{ok:!1,isUpdate:a,targetFlat:null,finishedNow:!1}}finally{this.saving=!1,this.emit()}}advanceToFlat(n){let t=this.flatSets[n];t&&(this.finished=!1,this.exerciseIndex=t.exerciseIndex,this.setIndex=t.setIndex,this.emit())}async undoSet(n,t){if(!this.isActive||!this.session||this.saving)return;let r=this.getSavedLog(n,t);if(!r)return;let o={sessionId:this.session.id,actionIndex:n,setIndex:t,...this.resolveInputs(n,t),updatedAt:Math.floor(this.nowMs()/1e3)};this.saving=!0,this.lastError=null,this.emit();try{await this.repo.undoSetLog(o),this.drafts.set(Yn(n,t),o),this.logs=this.logs.filter(i=>i.id!==r.id),this.finished=!1,this.expectedFlatState=Li(this.flatSets,n,t),this.exerciseIndex=n,this.setIndex=t,this.restTimer=Fn()}catch(i){this.lastError=i instanceof Error?i.message:String(i)}finally{this.saving=!1,this.emit()}}async undoLastFromCompletion(){if(!this.finished||!this.logs.length)return;let n=this.logs[this.logs.length-1];await this.undoSet(n.actionIndex,n.setIndex)}adjustRest(n){!this.restTimer.active||this.saving||(this.restTimer=Lc(this.restTimer,n,this.nowMs()),this.emit())}async skipRest(){if(!this.restTimer.active||this.saving)return;let{snapshot:n}=Ni(this.restTimer,this.nowMs()),t=this.restTimer.sourceLogId;this.saving=!0,this.lastError=null,this.emit();try{if(t!=null){await this.repo.updateLogRestSeconds(t,n.elapsedSeconds);let r=this.logs.find(o=>o.id===t);r&&(r.restSeconds=n.elapsedSeconds)}this.restTimer=Fn()}catch(r){this.lastError=r instanceof Error?r.message:String(r)}finally{this.saving=!1,this.emit()}}tickRest(n){if(!this.restTimer.active)return;let t=n??this.nowMs(),{nextState:r,snapshot:o}=Ni(this.restTimer,t);this.restTimer=r,o.shouldFireOvertimeHaptic&&this.onRestOvertimeHaptic?.()}async replaceAction(n,t){if(!this.session||!this.isActive||this.finished||this.saving||!t.name.trim())return!1;let r=this.actions[n];if(!r)return!1;let o=t.recordMode!==void 0?$e(t.recordMode):$e(r.recordMode),i=t.targetSets!==void 0?Math.max(1,Math.min(20,Math.round(t.targetSets))):Gt(o,r.targetSets),a=this.actions.map((u,l)=>l===n?{...u,exerciseName:t.name.trim(),exerciseId:t.id??null,exerciseSyncId:t.syncId??null,recordMode:o,targetSets:i,targetReps:o==="free"?null:t.targetReps!==void 0?t.targetReps:u.targetReps,targetWeight:t.targetWeight!==void 0?t.targetWeight:u.targetWeight,targetDurationSeconds:o==="free"?t.targetDurationSeconds!==void 0?t.targetDurationSeconds:u.targetDurationSeconds??0:null,restSeconds:t.restSeconds!==void 0?t.restSeconds:u.restSeconds,note:t.note!==void 0?t.note:u.note}:u),d=this.session;this.saving=!0,this.lastError=null,this.emit();try{await this.repo.updateSessionActionsSnapshot(d.id,a,n)}catch(u){return this.lastError=u instanceof Error?u.message:String(u),this.saving=!1,this.emit(),!1}if(this.saving=!1,this.session!==d)return!1;let g=this.restTimer,s=g.active&&g.targetFlat!=null?this.flatSets[g.targetFlat]:null;this.actions=a,this.session={...this.session,actionsSnapshot:a,actionsCustomized:!0};for(let u of[this.drafts,this.freeStarts])for(let l of u.keys())l.startsWith(`${n}:`)&&u.delete(l);if(this.flatSets=$s(this.actions),this.exerciseIndex===n&&this.setIndex>i&&(this.setIndex=i),this.expectedFlatState=Lo(this.flatSets,this.logs,this.flatIndex-1),s){let u=s.exerciseIndex===n?Math.min(s.setIndex,i):s.setIndex,l=Li(this.flatSets,s.exerciseIndex,u),f=Lo(this.flatSets,this.logs,l-1);this.restTimer=f==null?Fn():{...g,targetFlat:f}}return this.emit(),!0}async finishWorkout(n={}){let t=this.session;if(!t||!this.isActive||this.saving)return!1;this.saving=!0,this.emit();try{await this.noteWrites;let r=[];for(let i of this.drafts.values()){if(!i.noteEdited||i.sessionId!==t.id)continue;let a=this.getSavedLog(i.actionIndex,i.setIndex);a&&(!a.noteEdited||i.noteText!==a.note)&&r.push({log:a,draft:i})}let o=Math.floor(this.nowMs()/1e3);return await this.repo.finishSession(t.id,{...n,endedAt:o},r),this.session={...t,endedAt:o,note:n.note??t.note,mood:n.mood!==void 0?n.mood:t.mood},this.restTimer=Fn(),this.finished=!0,!0}finally{this.saving=!1,this.emit()}}get elapsedSeconds(){let n=Math.floor(this.nowMs()/1e3),t=this.session?.startedAt??n,r=this.session?.endedAt??n;return Math.max(0,r-t)}getSummaryCounts(){let n=0;for(let i of this.flatSets)$e(this.actions[i.exerciseIndex].recordMode)!=="free"&&(n+=1);let t=0,r=0,o=0;for(let i of this.logs)$e(i.recordMode)==="free"?r+=1:(t+=1,o+=(i.weight||0)*(i.reps||0));return{doneStandardSets:t,totalStandardSets:n,doneFreeRecords:r,totalVolume:o,totalElapsedSeconds:this.elapsedSeconds}}isSetDoneAt(n){return Hi(this.flatSets,this.logs,n)}};function th(){return{firstWorkoutDayKey:null,totalWorkoutDays:0,volumeByRange:{day:0,week:0,month:0,year:0}}}function Ah({controller:e,locale:n,palette:t,isLandscapeTablet:r,onOpen:o}){let i=e.restTimer.active?Ni(e.restTimer,Date.now()).snapshot:null,a=!!(i?.active&&!e.finished),d=!!(a&&i?.isOvertime),g=d?t.success:t.accent,s=d?c(n,"workoutRestBubbleOver"):a&&i?c(n,"workoutRestBubble",{time:Na(i.remainingSeconds)}):Uo(e.elapsedSeconds);return $r(!d),<Sl frame={{maxWidth:"infinity"}}padding={{trailing:18,bottom:r?18:88}}>
      <Zp/>
      <Al action={o}buttonStyle="plain">
        <Sl spacing={7}padding={{horizontal:14,vertical:10}}background={<Wt palette={t}radius={22}tint={g}/>}>
          <Gp systemName={d?"bolt.fill":"timer"}font={16}foregroundStyle="#FFFFFF"/>
          <Fi font={Jn.body}fontWeight="black"foregroundStyle="#FFFFFF"monospacedDigit={!0}>
            {s}
          </Fi>
        </Sl>
      </Al>
    </Sl>}function Sh({wide:e,width:n}){let[t,r]=Le(()=>Ha(Oa(),ol()));return<Th key={t}dataDir={t}isLandscapeTablet={e}width={n}reload={r}/>}function Th({isLandscapeTablet:e,width:n,dataDir:t,reload:r}){let o=ja(()=>ol(),[]),i=ja(()=>Iu(),[]),a=ja(()=>Nu(),[]),d=Qu.useDismiss(),g=ja(()=>Pu(),[]),[s,u]=Le(!1),[l,f]=Le(null),p=eh("home"),[h,m]=Le(!1),[y,b]=Le(()=>o.get(z.themeMode)??"system"),[x,A]=Le(()=>o.get(z.locale)??"system"),[v,P]=Le(()=>!!(o.get(z.reduceMotion)??!1)),[D,T]=Le(()=>o.get(z.homeShowCalendar)??!0),[S,w]=Le(()=>o.get(z.volumeRange)??"week"),[k,E]=Le(()=>En(Ie())),[I,B]=Le(!1),[Y,j]=Le([]),[R,L]=Le([]),[$,U]=Le(0),[K,re]=Le(()=>th()),[H,G]=Le(0),[O,J]=Le(null),[W,Pe]=Le(null),[Fe,It]=Le(null),[Xt,wn]=Le(null),[br,M]=Le(""),[oe,He]=Le(null),[,ie]=Le(0),[,ke]=Le(0),[Ve,Oo]=Le(null),Fr=Wu.systemLanguage,be=Ji(x,Fr),eo=Wu.colorScheme==="dark",Be=Fl(y,eo);async function jt(C,F){let[Te,_e,Yt]=await Promise.all([C.listRoutines({includeArchived:!0}),F.listExercises(),C.countPendingSyncEvents()]);return j(Te),L(_e),U(Xn=>Xn+1),G(Yt),Yt}zu(()=>{let C=!0;return(async()=>{try{let F=await rl(i,t,g,o);if(F.error)throw new Error(F.error);F.applied&&(b(o.get(z.themeMode)??y),A(o.get(z.locale)??x),w(o.get(z.volumeRange)??S),T(o.get(z.homeShowCalendar)??D),P(o.get(z.reduceMotion)??v));let{trainingDb:Te,exerciseDb:_e}=await il(t),Yt=Jr(o),Xn=new Xo(Te,()=>Yt),no=new Qo(_e);await no.seedIfEmpty(Ja);let bl=new Xa({repo:Xn,onRestOvertimeHaptic:()=>{HapticFeedback.heavyImpact(),setTimeout(()=>HapticFeedback.heavyImpact(),120)},onChange:()=>{C&&ke(Fo=>Fo+1)}}),zi=await Xn.findResumableSession();if(zi&&bl.load(zi.session,zi.logs,zi.drafts),!C)return;Oo({trainingRepo:Xn,exerciseRepo:no,controller:bl});let Uu=await jt(Xn,no);u(!0);let Yu=En(Ie());if(Ud(o,Yu,Uu>0)){let Fo=Q(t,"yours-daily-backup.zip");Oi({fs:i,dataDir:t,tempDir:g,outputZipPath:Fo,store:o,vacuumSnapshot:async(Xu,ju)=>{await(Xu===Sr?Te:_e).execute(`VACUUM INTO '${ju.replace(/'/g,"''")}'`)}}).catch(()=>{})}Mu(o)&&al({store:o,trainingRepo:Xn,exerciseRepo:no,transport:Qa(),getToken:Wa}).then(async Fo=>{C&&Fo.appliedCount>0&&await jt(Xn,no)})}catch(F){C&&f(F instanceof Error?F.message:String(F))}})(),()=>{C=!1}},[]);let[to,Jt]=Le(""),[Hn,ne]=Le(-1);if(zu(()=>{if(!Ve||p.value!=="profile"||Hn===$)return;let C=!0;return Jt(""),Ve.trainingRepo.getProfileSummary(Ie()).then(F=>{C&&(re(F),ne($))}).catch(F=>{C&&Jt(String(F))}),()=>{C=!1}},[Ve,p.value,$,Hn]),l)return<Wi spacing={12}padding={24}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={Be.bg}>
        <Fi font="headline"foregroundStyle={Be.danger}>
          {te(be,"启动失败","Failed to launch","起動に失敗しました")}
        </Fi>
        <Fi font="caption"foregroundStyle={Be.muted}>
          {l}
        </Fi>
        <Al title={te(be,"退出","Exit","終了")}action={()=>d()}buttonStyle="bordered"/>
      </Wi>;if(!s||!Ve)return<Wi spacing={12}frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={Be.bg}>
        <Qr size={64}palette={Be}/>
        <Fi font={Jn.cardTitle}fontWeight="heavy"foregroundStyle={Be.fg}>
          {c(be,"appName")}
        </Fi>
        <Fi font={Jn.bodyMuted}foregroundStyle={Be.muted}>
          {te(be,"正在加载本地数据…","Loading local data…","ローカルデータを読み込み中…")}
        </Fi>
      </Wi>;let{trainingRepo:ee,exerciseRepo:De,controller:Nt}=Ve,Dr=Nt.isActive?(()=>{let C=Nt.getSummaryCounts();return{dayName:Nt.session?.dayNameSnapshot||te(be,"训练中","In Progress","トレーニング中"),doneSets:C.doneStandardSets+C.doneFreeRecords,totalSets:Nt.flatSets.length}})():null,Ke=Fa();function xn(C){let F=C.replace(/\\/g,"/"),Te=F.lastIndexOf("/");return Te>=0?F.slice(Te+1):F}function N(C){try{let Te=FileManager.statSync(C).modificationDate;return Te instanceof Date?Te.getTime():typeof Te=="number"?Te:null}catch{return null}}async function ve(){let C=o.get(z.vaultBookmarkId);if(!C){let F=await DocumentPicker.pickDirectoryBookmark();if(!F)return null;o.set(z.vaultBookmarkId,F.bookmarkName),o.set(z.vaultDisplayName,F.bookmarkName||F.path),C=F.bookmarkName,ie(Te=>Te+1)}return FileManager.bookmarkedPath(C)??null}let Xe={lastBackupAt:o.get(z.lastBackupAt)??null,lastICloudExportedAt:o.get(z.lastICloudExportedAt)??null,lastVaultExportedAt:o.get(z.lastVaultExportedAt)??null,iCloudStatus:Ke,pendingSyncCount:H,serverUrl:o.get(z.serverUrl)??"",serverLatestBackupAt:o.get(z.serverLastBackupAt)??null,serverStatusError:oe,async onBackupAndShare(){let C=Q(t,`yours-backup-${Date.now()}.zip`);return await Oi({fs:i,dataDir:t,tempDir:g,outputZipPath:C,store:o}),o.set(z.lastBackupAt,new Date().toISOString()),ie(F=>F+1),await ShareSheet.present([C]),{message:c(be,"profileBackupCreated",{name:xn(C)}),tone:"success"}},async onExportBackupToICloud(){let C=Fa();if(!C.available||!C.dirPath)return{message:C.state==="signedOut"?c(be,"profileICloudSignedOut"):c(be,"profileICloudContainerUnavailable"),tone:"muted"};await FileManager.createDirectory(C.dirPath,!0);let F=`yours-backup-${Date.now()}.zip`,Te=Q(C.dirPath,F);await Oi({fs:i,dataDir:t,tempDir:g,outputZipPath:Te,store:o});let _e=new Date().toISOString();return o.set(z.lastBackupAt,_e),o.set(z.lastICloudExportedAt,_e),ie(Yt=>Yt+1),{message:c(be,"profileBackupExportedICloud",{name:F}),tone:"success"}},async onPickBackupFile(){let C=await DocumentPicker.pickFiles({types:["public.zip-archive"]});if(!C||C.length===0)return null;let F=C[0];return{path:F,name:xn(F),modifiedAtMs:N(F),fromICloud:!1}},async onPickICloudBackup(){let C=Fa();return!C.available||!C.dirPath||!FileManager.existsSync(C.dirPath)?null:(await FileManager.readDirectory(C.dirPath)).filter(_e=>_e.toLowerCase().endsWith(".zip")).map(_e=>{let Yt=Q(C.dirPath,_e);return{path:Yt,name:_e,modifiedAtMs:N(Yt),fromICloud:!0}}).sort((_e,Yt)=>(Yt.modifiedAtMs??0)-(_e.modifiedAtMs??0))[0]??null},async onRestoreBackupFile(C){let F=`yours-safety-${Date.now()}.zip`,Te=Q(t,F);return await Oi({fs:i,dataDir:t,tempDir:g,outputZipPath:Te,store:o}),await Eu(i,Oa(),g,C.path,o,async _e=>{let{trainingDb:Yt,exerciseDb:Xn}=await il(_e);await new Xo(Yt,()=>Jr(o)).getDailyRecords(0,Ie()+86400),await new Qo(Xn).listExercises()}),{safetyBackupName:F}},async onExportVault(){let C=await ve();if(!C)return{message:c(be,"profileVaultExportFailed",{error:te(be,"未选择目录","No folder selected","フォルダ未選択")}),tone:"muted"};let F=await Lu(a,C,ee,De);return o.set(z.lastVaultExportedAt,new Date().toISOString()),ie(Te=>Te+1),{message:c(be,"profileVaultExportSummary",{plans:F.planCount,workouts:F.workoutCount,exercises:F.exerciseCount}),tone:"success"}},async onImportVaultInbox(){let C=await ve();if(!C)return{message:c(be,"profileVaultImportFailed",{error:te(be,"未选择目录","No folder selected","フォルダ未選択")}),tone:"muted"};let F=await Hu(a,C,ee,De);await jt(ee,De);let Te=F.fileResults.filter(Yt=>Yt.status==="failed").length;if(F.importedPlans===0&&F.importedExercises===0&&Te===0)return{message:c(be,"profileVaultImportNoFiles",{sources:"inbox/"}),tone:"muted"};let _e=Te>0?c(be,"profileSkippedFiles",{count:Te}):"";return{message:c(be,"profileVaultImportSummary",{plans:F.importedPlans,exercises:F.importedExercises,skipped:_e}),tone:Te>0&&F.importedPlans===0&&F.importedExercises===0?"danger":"success"}},async onTestServerConnection(C){try{let F=await Qa().getStatus(C.baseUrl,C.apiToken);return He(null),{available:!0,eventCount:F.latestSeq,protocolVersion:F.protocolVersion,latestBackupAt:null}}catch(F){return{available:!1,eventCount:0,errorMessage:F instanceof Error?F.message:String(F)}}},async onCopyServerDiagnostics(C){let F=["Yours server sync diagnostics",`generatedAt: ${new Date().toISOString()}`,`baseUrl: ${C.baseUrl||"(empty)"}`,`hasToken: ${!!C.apiToken.trim()}`,`pendingSyncCount: ${H}`,`lastSyncAt: ${o.get(z.serverLastSyncAt)??"(none)"}`];await Pasteboard.setString(F.join(`
`))},async onSaveServerSettings(C,F){let Te=C.baseUrl.trim();o.set(z.serverUrl,Te),o.set(z.serverEnabled,Te.length>0),Te?(C.apiToken.trim()&&await Du(C.apiToken),F?.available&&He(null)):(await Bu(),o.remove(z.serverLastBackupAt),He(null)),ie(_e=>_e+1)},async onSyncServer(){let C=await al({store:o,trainingRepo:ee,exerciseRepo:De,transport:Qa(),getToken:Wa});return await jt(ee,De),ie(F=>F+1),{message:C.message,tone:C.status==="synced"?"success":C.status==="skipped"?"muted":"danger"}}},Nn=h&&Nt.isActive,Rt=[{key:"home",title:c(be,"tabHome")},{key:"plan",title:c(be,"tabPlan")},{key:"exercises",title:c(be,"tabExercises")},{key:"profile",title:c(be,"tabProfile")}],Br={home:<Nd dataRevision={$}selectedDateKey={k}onSelectDate={E}openPosterRequested={I}onOpenPosterRequestHandled={()=>B(!1)}activeSessionSummary={Dr}showCalendar={D}onToggleShowCalendar={C=>{T(C),o.set(z.homeShowCalendar,C)}}repo={ee}exercises={R}locale={be}palette={Be}weatherPaused={v||p.value!=="home"||!!(O||Xt)}onOpenActiveWorkout={()=>m(!0)}onDataChanged={async()=>{await jt(ee,De)}}/>,plan:<Wd routines={Y}repo={ee}exercises={R}locale={be}palette={Be}onStartDay={async(C,F)=>{let Te=await ee.startSessionFromDay(C,F);Nt.load(Te,[],[]),m(!0)}}onChanged={async()=>{await jt(ee,De)}}/>,exercises:<Zl exercises={R}repo={De}locale={be}palette={Be}dataImagesDir={Q(t,"images/exercises")}lastSavedEvent={W}deletingExerciseId={Fe}onOpenSheet={J}onChanged={async()=>{await jt(ee,De)}}/>,profile:to?<Al title={`${to} ↻`}action={()=>U(C=>C+1)}/>:<$d onExit={()=>d()}summary={K}volumeRange={S}onChangeVolumeRange={C=>{w(C),o.set(z.volumeRange,C)}}themeMode={y}onChangeThemeMode={C=>{b(C),o.set(z.themeMode,C)}}localeSetting={x}locale={be}onChangeLocale={C=>{A(C),o.set(z.locale,C)}}reduceMotion={v}onChangeReduceMotion={C=>{P(C),o.set(z.reduceMotion,C)}}dataActions={Xe}palette={Be}onOpenSheet={C=>{if(C==="serverSettings"){Wa().then(F=>{M(F),wn("serverSettings")});return}wn(C)}}/>},Wo=Nn?<Au controller={Nt}exercises={R}locale={be}palette={Be}reduceMotion={v}onMinimize={()=>m(!1)}onFinished={async C=>{Nt.clear(),m(!1),await jt(ee,De),C?.openPoster&&(E(En(Ie())),B(!0)),p.setValue("home")}}/>:<Sl spacing={0}>
      {e?<Gl tabs={Rt}selected={p.value}onSelect={C=>{p.value!==C&&p.setValue(C)}}palette={Be}reduceMotion={v}/>:null}
      <Wi spacing={0}>
        <$p selection={p}tabViewStyle="tabBarOnly"tabBarMinimizeBehavior="never"tint={Be.accent}>
          {Rt.map(({key:C,title:F})=><_p key={C}value={C}label={<Vp title={F}icon={<$i tabKey={C}/>}/>}>
              <Fu toolbarVisibility={{visibility:"hidden",bars:["tabBar"]}}>
                <Wi frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={Be.bg}ignoresSafeArea={{regions:"container",edges:"all"}}allowsHitTesting={!1}/>
                {Br[C]}
              </Fu>
            </_p>)}
        </$p>
        {e?null:<Jl availableWidth={n}tabs={Rt}selected={p.value}palette={Be}reduceMotion={v}onSelect={C=>{p.value!==C&&p.setValue(C)}}/>}
      </Wi>
    </Sl>;return<Fu alignment="bottom"frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={Be.bg}preferredColorScheme={y==="system"?void 0:y}>
        <Wi frame={{maxWidth:"infinity",maxHeight:"infinity"}}background={Be.bg}ignoresSafeArea={{regions:"container",edges:"all"}}/>
        {Wo}

        {}
        {!Nn&&Nt.isActive?<Ah controller={Nt}locale={be}palette={Be}isLandscapeTablet={e}onOpen={()=>m(!0)}/>:null}

        {}
        {O?<_l exercise={O.exercise}initialName={O.initialName}repo={De}dataImagesDir={Q(t,"images/exercises")}locale={be}palette={Be}isLandscapeTablet={e}onDismiss={()=>J(null)}onSaved={async C=>{J(null),await jt(ee,De),Pe({id:C.id,bodyPart:C.bodyPart.trim(),token:Date.now()})}}onDelete={async C=>{J(null),v||(It(C.id),await new Promise(F=>setTimeout(()=>F(),320))),await De.deleteExercise(C.id),It(null),await jt(ee,De)}}/>:null}

        {}
        {Xt==="about"?<Bc locale={be}palette={Be}isLandscapeTablet={e}onDismiss={()=>wn(null)}/>:Xt==="restore"?<Ic iCloudStatus={Ke}latestICloudExportedAt={Xe.lastICloudExportedAt}locale={be}palette={Be}isLandscapeTablet={e}onPickFile={Xe.onPickBackupFile}onPickICloud={Xe.onPickICloudBackup}onRestoreFile={Xe.onRestoreBackupFile}onDismiss={()=>{let C=Ha(Oa(),o);C!==t?r(C):wn(null)}}/>:Xt==="serverSettings"?<Nc initialUrl={Xe.serverUrl}initialToken={br}locale={be}palette={Be}isLandscapeTablet={e}onTestConnection={Xe.onTestServerConnection}onCopyDiagnostics={Xe.onCopyServerDiagnostics}onSave={Xe.onSaveServerSettings}onDismiss={()=>wn(null)}/>:null}
      </Fu>}(async()=>{try{await Qu.present({element:<Kp>
          {({size:e})=><Sh width={e.width}wide={e.width>e.height&&e.height>=_.tabletShortestSide}/>}
        </Kp>,modalPresentationStyle:"fullScreen"})}finally{qp.exit()}})();
