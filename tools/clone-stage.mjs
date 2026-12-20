// Prepare the CV identity graph on an EMPTY, isolated PostgreSQL preview.
import fs from 'node:fs'
const raw = fs.readFileSync(process.argv[2], 'utf8')
const tables = [
  'User',
  'Role',
  'Permission',
  'RolePermission',
  'UserRole',
  'UserPermissionOverride',
  'Session',
  'Currency',
  'LegalEntity',
  'BusinessUnit',
  'Brand',
  'Location',
]
const sections = raw.split(/-- \w+\n/).filter((x) => x.trim())
const include = sections.filter((x) => {
  if (x.startsWith('CREATE TYPE'))
    return /^(CREATE TYPE "(UserStatus|PermissionEffect|RecordStatus|LocationType)")/.test(x)
  const k = x.match(/(?:TABLE|ON) "(\w+)"/)?.[1]
  return k && tables.includes(k)
})
if (include.filter((x) => x.startsWith('CREATE TABLE')).length !== tables.length)
  throw Error('Check schema')
const guard = tables.map((k) => 'ALTER TABLE public."' + k + '" ENABLE ROW LEVEL SECURITY;').join('\n')
const sql = (k) => fs.readFileSync('sql/' + k + '.sql', 'utf8')
console.log(`DO $$ BEGIN
 IF to_regclass('public."User"') IS NOT NULL OR to_regnamespace('cv021') IS NOT NULL OR current_setting('cv021.isolated',true) IS DISTINCT FROM 'empty-preview' THEN RAISE EXCEPTION 'New private preview required'; END IF;
END $$;
SET LOCAL search_path=public,pg_catalog;
${include.join('\n')}
${guard}
INSERT INTO "Currency"(code,name,"decimalPlaces","updatedAt") values('LYD','Trial',3,now());
INSERT INTO "LegalEntity"(id,"publicId",code,name,"legalName","countryCode","functionalCurrencyCode","updatedAt") values('trial','trial','TRIAL','Trial','Trial','LY','LYD',now());
SET LOCAL cv021.entity='trial';
${sql('attach').replace('BEGIN;', '').replace('COMMIT;', '')}
${sql('up')}
${sql('integrity')}
${sql('guard')}
CREATE TABLE cv021.environment (id text PRIMARY KEY CHECK(id='isolated-preview'));
INSERT INTO cv021.environment VALUES ('isolated-preview');
REVOKE ALL ON ALL TABLES IN SCHEMA cv021 FROM PUBLIC;
`)
