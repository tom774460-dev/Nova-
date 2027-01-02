import {readFile,writeFile} from 'node:fs/promises';import {decryptBackup} from '../growth.mjs';
const [source,target]=process.argv.slice(2);
if(!source||!target||!process.env.NOVA_BACKUP_PASSWORD)throw Error('Usage: set NOVA_BACKUP_PASSWORD securely; node scripts/decrypt-backup.mjs input.json output.json');
const data=await decryptBackup(JSON.parse(await readFile(source,'utf8')),process.env.NOVA_BACKUP_PASSWORD);
await writeFile(target,JSON.stringify(data,null,2),{mode:0o600,flag:'wx'});
console.log('Decrypted private export. Store securely.');
