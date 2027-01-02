import {mkdir,copyFile} from 'node:fs/promises';
const files=['index.html','app.js','booking.mjs','management.mjs','features.mjs','premium.mjs','launch.mjs','market.mjs','growth.mjs','business.mjs','i18n.mjs','premium.css','manifest.json','icon.svg','sw.js','_headers','robots.txt'];
await mkdir('dist',{recursive:true});
for(const file of files)await copyFile(file,'dist/'+file);
console.log('Static Pages build:',files.length,'files');
