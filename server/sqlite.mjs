import {mkdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'

// Map the D1 operations used by api/wishes.ts to a single local SQLite database.
export function openWall(dir){
  mkdirSync(dir,{recursive:true})
  const db=new DatabaseSync(join(dir,'wishes.sqlite'))
  db.exec('PRAGMA busy_timeout=3000')
  if(db.prepare('PRAGMA user_version').get().user_version===0){
    const schema=readFileSync(new URL('../api/0000_needy_firebrand.sql',import.meta.url),'utf8')
    db.exec('BEGIN IMMEDIATE;\n'+schema+'\nPRAGMA user_version=1; COMMIT;')
  }
  function prepare(sql){
    const statement=db.prepare(sql)
    let args=[]
    return {
      bind(...values){args=values;return this},
      first(){return statement.get(...args)},
      run(){return {meta:statement.run(...args)}},
      execute(){
        return statement.columns().length?{results:statement.all(...args)}:this.run()
      }
    }
  }
  return {
    prepare,
    batch(statements){
      db.exec('BEGIN')
      try{
        const results=statements.map(s=>s.execute())
        db.exec('COMMIT')
        return results
      }catch(error){
        db.exec('ROLLBACK')
        throw error
      }
    },
    close(){db.close()}
  }
}
