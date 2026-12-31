import {build} from 'esbuild'
import {mkdir,copyFile,writeFile,readFile} from 'node:fs/promises'
import QR from 'qrcode'
await mkdir('docs',{recursive:true})
for(const file of ['sky.webp','invitation.jpg','ma.woff','OFL.txt','index.html','style.css','icon.svg'])
  await copyFile('web/'+file,'docs/'+file)
await writeFile('docs/.nojekyll','')
await build({entryPoints:['web/app.js'],bundle:true,outfile:'docs/app.js',format:'esm',minify:true,target:'es2020',legalComments:'eof'})
await QR.toFile('docs/invite.png','https://1070124410.github.io/new-year-wishes/',{errorCorrectionLevel:'Q',scale:16,margin:4,color:{dark:'#14214b'}})

await writeFile('docs/NOTICE.txt','qrcode\n'+await readFile('node_modules/qrcode/license','utf8')+'\ndijkstrajs\n'+await readFile('node_modules/dijkstrajs/LICENSE.md','utf8'))
