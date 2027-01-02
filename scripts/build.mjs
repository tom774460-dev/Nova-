import {mkdir,copyFile,rm,writeFile} from 'node:fs/promises';
const files=['index.html','app.js','booking.mjs','management.mjs','features.mjs','premium.mjs','launch.mjs','market.mjs','growth.mjs','business.mjs','dispatch.mjs','marketplace.mjs','commercial.mjs','auth-help.mjs','regular-cleaning.html','deep-cleaning.html','post-renovation.html','office-cleaning.html','i18n.mjs','premium.css','manifest.json','icon.svg','sw.js','_headers','robots.txt','sitemap.xml'];
await rm('dist',{recursive:true,force:true});
await mkdir('dist',{recursive:true});
for(const file of files)await copyFile(file,'dist/'+file);
await writeFile('dist/version.json',JSON.stringify({app:'Nova Cleaning',version:'12.0.1',hosting:'static',release:'netlify-ready-10'})+'\n');
console.log('Static Pages build:',files.length+1,'files');
